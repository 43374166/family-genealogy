package httpapi

import (
	"context"
	"fmt"
	"net/http"

	"github.com/43374166/family-genealogy/server/internal/billing"
	"github.com/43374166/family-genealogy/server/internal/model"
)

type familyBillingState struct {
	Plan         model.BillingPlan
	Entitlements model.BillingEntitlements
	Usage        model.BillingUsage
}

func (a *API) loadFamilyBillingState(
	ctx context.Context,
	familyID string,
) (familyBillingState, error) {
	subscription, err := a.Store.GetBillingSubscription(ctx, familyID)
	if err != nil {
		return familyBillingState{}, err
	}
	plan, found := billing.Plan(subscription.PlanCode)
	if !found {
		plan = billing.DefaultPlan()
	}
	usage, err := a.Store.GetBillingUsage(ctx, familyID)
	if err != nil {
		return familyBillingState{}, err
	}
	return familyBillingState{
		Plan: plan, Entitlements: billing.Entitlements(plan), Usage: usage,
	}, nil
}

func (a *API) billingAccess(
	ctx context.Context,
	familyID string,
) (model.BillingAccess, error) {
	subscription, err := a.Store.GetBillingSubscription(ctx, familyID)
	if err != nil {
		return model.BillingAccess{}, err
	}
	plan, found := billing.Plan(subscription.PlanCode)
	if !found {
		plan = billing.DefaultPlan()
		subscription.PlanCode = plan.Code
	}
	return model.BillingAccess{
		Plan: plan, Subscription: subscription,
		Entitlements: billing.Entitlements(plan),
	}, nil
}

func (a *API) requireBillingFeature(
	w http.ResponseWriter,
	r *http.Request,
	familyID, feature string,
) bool {
	state, err := a.loadFamilyBillingState(r.Context(), familyID)
	if err != nil {
		a.writeAccessError(w, r, err)
		return false
	}
	allowed := false
	label := feature
	switch feature {
	case "branchAdmin":
		allowed = state.Entitlements.BranchAdmin
		label = "分支管理员"
	case "bookDesign":
		allowed = state.Entitlements.BookDesign
		label = "谱书设计与高清导出"
	case "treeExport":
		allowed = state.Entitlements.TreeExport
		label = "族谱高清导出"
	case "relationNetwork":
		allowed = state.Entitlements.RelationNetwork
		label = "人物关系网"
	case "migrationService":
		allowed = state.Entitlements.MigrationService
		label = "家族数据迁移"
	default:
		writeProblem(w, r, http.StatusInternalServerError, "UNKNOWN_FEATURE", "unknown membership feature")
		return false
	}
	if allowed {
		return true
	}
	writeProblem(
		w, r, http.StatusForbidden, "MEMBERSHIP_REQUIRED",
		fmt.Sprintf("%s仅对家谱会员开放，请让族长升级家族套餐", label),
	)
	return false
}

func (a *API) ensurePeopleCapacity(
	w http.ResponseWriter,
	r *http.Request,
	familyID string,
	additional int,
) bool {
	state, err := a.loadFamilyBillingState(r.Context(), familyID)
	if err != nil {
		a.writeAccessError(w, r, err)
		return false
	}
	if state.Usage.People+additional <= state.Entitlements.PeopleLimit {
		return true
	}
	writeProblem(
		w, r, http.StatusForbidden, "PLAN_PEOPLE_LIMIT",
		fmt.Sprintf(
			"当前套餐最多保存 %d 位人物，请升级家族会员后继续添加",
			state.Entitlements.PeopleLimit,
		),
	)
	return false
}

func (a *API) ensureMemberCapacity(
	w http.ResponseWriter,
	r *http.Request,
	familyID string,
	additional int,
) bool {
	state, err := a.loadFamilyBillingState(r.Context(), familyID)
	if err != nil {
		a.writeAccessError(w, r, err)
		return false
	}
	if state.Usage.Members+additional <= state.Entitlements.MemberLimit {
		return true
	}
	writeProblem(
		w, r, http.StatusForbidden, "PLAN_MEMBER_LIMIT",
		fmt.Sprintf(
			"当前套餐最多加入 %d 个账号，请升级家族会员后邀请更多成员",
			state.Entitlements.MemberLimit,
		),
	)
	return false
}

func (a *API) ensureStorageCapacity(
	w http.ResponseWriter,
	r *http.Request,
	familyID string,
	additionalBytes int64,
) bool {
	state, err := a.loadFamilyBillingState(r.Context(), familyID)
	if err != nil {
		a.writeAccessError(w, r, err)
		return false
	}
	if state.Usage.StorageBytes+additionalBytes <= state.Entitlements.StorageBytes {
		return true
	}
	writeProblem(
		w, r, http.StatusForbidden, "PLAN_STORAGE_LIMIT",
		fmt.Sprintf(
			"当前套餐私密存储上限为 %d GB，请升级家族会员或删除部分照片",
			state.Entitlements.StorageBytes/(1024*1024*1024),
		),
	)
	return false
}
