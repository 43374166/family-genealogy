package httpapi

import (
	"crypto/subtle"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/43374166/family-genealogy/server/internal/billing"
	"github.com/43374166/family-genealogy/server/internal/model"
	"github.com/43374166/family-genealogy/server/internal/store"
	"github.com/go-chi/chi/v5"
)

type billingAdminSubscriptionPayload struct {
	PlanCode  string     `json:"planCode"`
	Status    string     `json:"status"`
	ExpiresAt *time.Time `json:"expiresAt"`
	Note      string     `json:"note"`
}

type billingAdminOrderPayload struct {
	ProviderTradeID string `json:"providerTradeId"`
	Note            string `json:"note"`
}

func (a *API) requireBillingAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if a.Billing.AdminToken == "" {
			writeProblem(
				w, r, http.StatusServiceUnavailable, "BILLING_ADMIN_DISABLED",
				"会员运营后台尚未配置管理令牌",
			)
			return
		}
		provided := strings.TrimSpace(r.Header.Get("X-Billing-Admin-Token"))
		if !secureTokenEqual(provided, a.Billing.AdminToken) {
			// Do not use 401 here: the user session is already valid, and the
			// Web client reserves 401 for an expired login session.
			writeProblem(w, r, http.StatusForbidden, "INVALID_BILLING_ADMIN_TOKEN", "运营令牌不正确")
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r)
	})
}

func (a *API) getBillingAdminOverview(w http.ResponseWriter, r *http.Request) {
	overview, err := a.Store.GetBillingAdminOverview(r.Context())
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	overview.Plans = billing.Catalog
	writeJSON(w, http.StatusOK, overview)
}

func (a *API) listBillingAdminFamilies(w http.ResponseWriter, r *http.Request) {
	planCode := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("plan")))
	if planCode != "" {
		if _, found := billing.Plan(planCode); !found {
			writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_PLAN", "套餐筛选条件不正确")
			return
		}
	}
	limit, ok := parseBillingAdminLimit(w, r)
	if !ok {
		return
	}
	items, err := a.Store.ListBillingAdminFamilies(
		r.Context(),
		strings.TrimSpace(r.URL.Query().Get("q")),
		planCode,
		limit,
	)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, model.BillingAdminFamilyPage{Items: items})
}

func (a *API) listBillingAdminOrders(w http.ResponseWriter, r *http.Request) {
	status := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("status")))
	if status != "" && !validBillingOrderStatus(status) {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_STATUS", "订单状态筛选条件不正确")
		return
	}
	limit, ok := parseBillingAdminLimit(w, r)
	if !ok {
		return
	}
	items, err := a.Store.ListBillingAdminOrders(
		r.Context(),
		strings.TrimSpace(r.URL.Query().Get("q")),
		status,
		limit,
	)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, model.BillingAdminOrderPage{Items: items})
}

func (a *API) adjustBillingAdminSubscription(
	w http.ResponseWriter,
	r *http.Request,
) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	familyID := strings.TrimSpace(chi.URLParam(r, "familyID"))
	var payload billingAdminSubscriptionPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.PlanCode = strings.ToLower(strings.TrimSpace(payload.PlanCode))
	payload.Status = strings.ToLower(strings.TrimSpace(payload.Status))
	payload.Note = strings.TrimSpace(payload.Note)
	if len([]rune(payload.Note)) > 500 {
		writeProblem(w, r, http.StatusUnprocessableEntity, "NOTE_TOO_LONG", "运营备注不能超过 500 个字符")
		return
	}
	plan, found := billing.Plan(payload.PlanCode)
	if !found {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_PLAN", "请选择有效的会员套餐")
		return
	}
	if payload.Status == "" {
		payload.Status = "active"
	}
	if payload.Status != "active" &&
		payload.Status != "expired" &&
		payload.Status != "cancelled" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_STATUS", "会员状态不正确")
		return
	}
	if plan.Code == billing.PlanFree {
		payload.Status = "active"
		payload.ExpiresAt = nil
	} else if payload.Status == "active" {
		if payload.ExpiresAt == nil {
			expiresAt := time.Now().UTC().AddDate(0, plan.BillingMonths, 0)
			payload.ExpiresAt = &expiresAt
		}
		expiresAt := payload.ExpiresAt.UTC()
		if !expiresAt.After(time.Now().UTC()) {
			writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_EXPIRY", "付费会员到期时间必须晚于当前时间")
			return
		}
		payload.ExpiresAt = &expiresAt
	}
	if err := a.Store.AdjustFamilySubscription(
		r.Context(), familyID, principal.User.ID,
		store.BillingSubscriptionAdjustment{
			PlanCode: payload.PlanCode, Status: payload.Status,
			ExpiresAt: payload.ExpiresAt, Note: payload.Note,
		},
		auditMeta(r),
	); err != nil {
		a.writeBillingAdminError(w, r, err)
		return
	}
	a.recordPlatformAdminEvent(r, store.PlatformAdminEventInput{
		ActorUserID: principal.User.ID,
		Action:      "admin.subscription.adjusted",
		TargetType:  "family",
		TargetID:    familyID,
		Detail: map[string]any{
			"planCode":  payload.PlanCode,
			"status":    payload.Status,
			"expiresAt": payload.ExpiresAt,
			"note":      payload.Note,
		},
	})
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) approveBillingAdminOrder(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	orderID := strings.TrimSpace(chi.URLParam(r, "orderID"))
	var payload billingAdminOrderPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.ProviderTradeID = strings.TrimSpace(payload.ProviderTradeID)
	payload.Note = strings.TrimSpace(payload.Note)
	if payload.ProviderTradeID == "" {
		payload.ProviderTradeID = "admin-" + orderID
	}
	order, err := a.Store.AdminActivateBillingOrder(
		r.Context(), orderID, payload.ProviderTradeID,
		principal.User.ID, payload.Note, time.Now().UTC(), auditMeta(r),
	)
	if err != nil {
		a.writeBillingAdminError(w, r, err)
		return
	}
	a.recordPlatformAdminEvent(r, store.PlatformAdminEventInput{
		ActorUserID: principal.User.ID,
		Action:      "admin.order.approved",
		TargetType:  "billing_order",
		TargetID:    orderID,
		Detail: map[string]any{
			"providerTradeId": payload.ProviderTradeID,
			"note":            payload.Note,
		},
	})
	writeJSON(w, http.StatusOK, order)
}

func (a *API) refundBillingAdminOrder(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	orderID := strings.TrimSpace(chi.URLParam(r, "orderID"))
	var payload billingAdminOrderPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.Note = strings.TrimSpace(payload.Note)
	if payload.Note == "" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "NOTE_REQUIRED", "退款时请填写原因")
		return
	}
	order, err := a.Store.AdminRefundBillingOrder(
		r.Context(), orderID, principal.User.ID, payload.Note, auditMeta(r),
	)
	if err != nil {
		a.writeBillingAdminError(w, r, err)
		return
	}
	a.recordPlatformAdminEvent(r, store.PlatformAdminEventInput{
		ActorUserID: principal.User.ID,
		Action:      "admin.order.refunded",
		TargetType:  "billing_order",
		TargetID:    orderID,
		Detail:      map[string]any{"note": payload.Note},
	})
	writeJSON(w, http.StatusOK, order)
}

func (a *API) writeBillingAdminError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeProblem(w, r, http.StatusNotFound, "NOT_FOUND", "家族或订单不存在")
	case errors.Is(err, store.ErrConflict):
		writeProblem(w, r, http.StatusConflict, "INVALID_ORDER_STATUS", "当前订单状态不允许此操作")
	default:
		a.writeAccessError(w, r, err)
	}
}

func parseBillingAdminLimit(w http.ResponseWriter, r *http.Request) (int, bool) {
	raw := strings.TrimSpace(r.URL.Query().Get("limit"))
	if raw == "" {
		return 50, true
	}
	limit, err := strconv.Atoi(raw)
	if err != nil || limit < 1 || limit > 200 {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_LIMIT", "每页数量必须在 1 到 200 之间")
		return 0, false
	}
	return limit, true
}

func validBillingOrderStatus(status string) bool {
	switch status {
	case "pending", "paid", "failed", "cancelled", "refunded":
		return true
	default:
		return false
	}
}

func secureTokenEqual(provided, expected string) bool {
	if provided == "" || expected == "" || len(provided) != len(expected) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(provided), []byte(expected)) == 1
}

func (a *API) recordPlatformAdminEvent(
	r *http.Request,
	input store.PlatformAdminEventInput,
) {
	input.Meta = auditMeta(r)
	if err := a.Store.RecordPlatformAdminEvent(r.Context(), input); err != nil {
		a.Logger.WarnContext(
			r.Context(), "record platform admin event failed",
			"error", err, "action", input.Action, "target", input.TargetID,
		)
	}
}
