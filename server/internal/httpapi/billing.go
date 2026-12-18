package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/43374166/family-genealogy/server/internal/billing"
	"github.com/43374166/family-genealogy/server/internal/model"
	"github.com/43374166/family-genealogy/server/internal/store"
)

type billingCheckoutPayload struct {
	PlanCode string `json:"planCode"`
}

type billingWebhookPayload struct {
	EventID         string `json:"eventId"`
	EventType       string `json:"eventType"`
	OrderID         string `json:"orderId"`
	ProviderTradeID string `json:"providerTradeId"`
	AmountCents     int    `json:"amountCents"`
}

func (a *API) getBilling(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	overview, err := a.billingOverview(r, principal.Family.ID)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, overview)
}

func (a *API) createBillingCheckout(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if principal.Membership.Role != "owner" {
		writeProblem(w, r, http.StatusForbidden, "OWNER_REQUIRED", "只有族长可以购买或续费家族会员")
		return
	}
	if a.Billing.Provider == "disabled" {
		writeProblem(w, r, http.StatusServiceUnavailable, "PAYMENT_DISABLED", "支付功能暂未开放")
		return
	}

	var payload billingCheckoutPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	plan, found := billing.Plan(payload.PlanCode)
	if !found || plan.Code == billing.PlanFree {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_PLAN", "请选择有效的付费套餐")
		return
	}
	current, err := a.Store.GetBillingSubscription(r.Context(), principal.Family.ID)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	if billing.PlanRank(plan.Code) < billing.PlanRank(current.PlanCode) {
		writeProblem(w, r, http.StatusConflict, "PLAN_DOWNGRADE", "当前套餐更高，降级功能暂未开放")
		return
	}

	order, err := a.Store.CreateBillingOrder(r.Context(), store.NewBillingOrder{
		FamilyID:        principal.Family.ID,
		CreatedByUserID: principal.User.ID,
		PlanCode:        plan.Code,
		BillingMonths:   plan.BillingMonths,
		AmountCents:     plan.PriceCents,
		Currency:        plan.Currency,
		Provider:        a.Billing.Provider,
	})
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}

	result := model.BillingCheckout{Order: order, Status: order.Status}
	switch a.Billing.Provider {
	case "mock":
		paid, err := a.Store.ActivateBillingOrder(
			r.Context(), order.ID, "mock-"+order.ID, time.Now().UTC(),
		)
		if err != nil {
			a.writeAccessError(w, r, err)
			return
		}
		result.Order = paid
		result.Status = "paid"
	case "manual":
		result.Instructions = strings.TrimSpace(a.Billing.ManualInstructions)
		if result.Instructions == "" {
			result.Instructions = "请联系家族平台管理员完成转账，并等待订单确认。"
		}
	case "external":
		returnURL := strings.TrimRight(a.Billing.PublicBaseURL, "/") + "/billing?paid=1"
		checkoutURL, err := billing.CheckoutURL(
			a.Billing.CheckoutURLTemplate, order, plan, returnURL,
		)
		if err != nil {
			a.Logger.ErrorContext(r.Context(), "build billing checkout URL failed", "error", err)
			writeProblem(w, r, http.StatusInternalServerError, "PAYMENT_CONFIG_ERROR", "支付网关配置异常")
			return
		}
		if err := a.Store.SetBillingOrderCheckoutURL(r.Context(), order.ID, checkoutURL); err != nil {
			a.writeAccessError(w, r, err)
			return
		}
		result.Order.CheckoutURL = checkoutURL
		result.CheckoutURL = checkoutURL
	default:
		writeProblem(w, r, http.StatusServiceUnavailable, "PAYMENT_DISABLED", "支付功能暂未开放")
		return
	}
	writeJSON(w, http.StatusCreated, result)
}

func (a *API) billingWebhook(w http.ResponseWriter, r *http.Request) {
	if a.Billing.Provider != "external" {
		writeProblem(w, r, http.StatusNotFound, "PAYMENT_WEBHOOK_DISABLED", "payment webhook is not enabled")
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<10))
	if err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_PAYLOAD", "payment payload is too large")
		return
	}
	timestamp := r.Header.Get("X-Payment-Timestamp")
	signature := r.Header.Get("X-Payment-Signature")
	if err := billing.VerifyWebhook(
		a.Billing.WebhookSecret, timestamp, signature, body,
	); err != nil {
		writeProblem(w, r, http.StatusUnauthorized, "INVALID_PAYMENT_SIGNATURE", err.Error())
		return
	}

	var payload billingWebhookPayload
	if err := decodeRawJSON(body, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_PAYLOAD", err.Error())
		return
	}
	payload.EventID = strings.TrimSpace(payload.EventID)
	payload.OrderID = strings.TrimSpace(payload.OrderID)
	if payload.EventID == "" || payload.OrderID == "" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_PAYLOAD", "eventId and orderId are required")
		return
	}
	eventType := normalizeBillingEventType(payload.EventType)
	if eventType == "" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_EVENT_TYPE", "unsupported payment event type")
		return
	}
	duplicate, err := a.Store.ProcessBillingEvent(r.Context(), store.BillingEventInput{
		Provider:        a.Billing.Provider,
		EventID:         payload.EventID,
		EventType:       eventType,
		OrderID:         payload.OrderID,
		ProviderTradeID: strings.TrimSpace(payload.ProviderTradeID),
		AmountCents:     payload.AmountCents,
		Payload:         body,
	})
	if err != nil {
		if errors.Is(err, store.ErrConflict) {
			writeProblem(w, r, http.StatusConflict, "PAYMENT_EVENT_CONFLICT", "payment event does not match the order")
			return
		}
		a.writeAccessError(w, r, err)
		return
	}
	if duplicate {
		w.Header().Set("X-Payment-Duplicate", "true")
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) billingOverview(
	r *http.Request,
	familyID string,
) (model.BillingOverview, error) {
	subscription, err := a.Store.GetBillingSubscription(r.Context(), familyID)
	if err != nil {
		return model.BillingOverview{}, err
	}
	plan, found := billing.Plan(subscription.PlanCode)
	if !found {
		plan = billing.DefaultPlan()
		subscription.PlanCode = plan.Code
	}
	usage, err := a.Store.GetBillingUsage(r.Context(), familyID)
	if err != nil {
		return model.BillingOverview{}, err
	}
	orders, err := a.Store.ListBillingOrders(r.Context(), familyID, 20)
	if err != nil {
		return model.BillingOverview{}, err
	}
	return model.BillingOverview{
		Plan:         plan,
		Subscription: subscription,
		Plans:        billing.Catalog,
		Usage:        usage,
		Orders:       orders,
		Entitlements: billing.Entitlements(plan),
		Provider:     a.Billing.Provider,
		MockPayment:  a.Billing.Provider == "mock",
		RealPaymentReady: a.Billing.Provider == "external" &&
			a.Billing.CheckoutURLTemplate != "" && a.Billing.WebhookSecret != "",
		ManualPayment: a.Billing.Provider == "manual",
	}, nil
}

func normalizeBillingEventType(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "paid", "payment.succeeded", "payment_succeeded", "success":
		return "paid"
	case "failed", "payment.failed", "payment_failed":
		return "failed"
	case "cancelled", "canceled", "payment.cancelled":
		return "cancelled"
	case "refunded", "refund.succeeded", "refund_succeeded":
		return "refunded"
	default:
		return ""
	}
}

func decodeRawJSON(body []byte, destination any) error {
	decoder := json.NewDecoder(bytes.NewReader(body))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(destination); err != nil {
		return chineseJSONError(err)
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return errors.New("请求内容只能包含一个 JSON 对象")
	}
	return nil
}
