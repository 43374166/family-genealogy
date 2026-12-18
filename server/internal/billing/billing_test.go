package billing

import (
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/43374166/family-genealogy/server/internal/model"
)

func TestCatalogHasFamilyPlans(t *testing.T) {
	if DefaultPlan().Code != PlanFree {
		t.Fatalf("default plan = %q", DefaultPlan().Code)
	}
	plus, ok := Plan(PlanPlus)
	if !ok || plus.PriceCents != 19900 || plus.BillingMonths != 12 {
		t.Fatalf("unexpected plus plan: %#v", plus)
	}
	pro, ok := Plan(PlanPro)
	if !ok || pro.PriceCents != 69900 {
		t.Fatalf("unexpected pro plan: %#v", pro)
	}
	if PlanRank(PlanPro) <= PlanRank(PlanPlus) || PlanRank(PlanPlus) <= PlanRank(PlanFree) {
		t.Fatal("plan ranks are not ordered")
	}
}

func TestPlanEntitlements(t *testing.T) {
	free := Entitlements(DefaultPlan())
	if free.BookDesign || free.TreeExport || free.RelationNetwork ||
		free.BranchAdmin || free.MigrationService {
		t.Fatalf("free plan unexpectedly includes premium features: %#v", free)
	}
	plusPlan, _ := Plan(PlanPlus)
	plus := Entitlements(plusPlan)
	if !plus.BookDesign || !plus.TreeExport || !plus.RelationNetwork || !plus.BranchAdmin {
		t.Fatalf("plus plan is missing premium features: %#v", plus)
	}
	if plus.MigrationService || plus.CustomDesign {
		t.Fatalf("plus plan unexpectedly includes pro-only features: %#v", plus)
	}
	proPlan, _ := Plan(PlanPro)
	pro := Entitlements(proPlan)
	if !pro.MigrationService || !pro.CustomDesign {
		t.Fatalf("pro plan is missing pro-only features: %#v", pro)
	}
}

func TestWebhookSignature(t *testing.T) {
	body := []byte(`{"eventId":"evt_1","eventType":"paid"}`)
	timestamp := strconv.FormatInt(time.Now().Unix(), 10)
	signature := SignWebhook("test-secret", timestamp, body)
	if err := VerifyWebhook("test-secret", timestamp, signature, body); err != nil {
		t.Fatalf("verify signature: %v", err)
	}
	if err := VerifyWebhook("test-secret", timestamp, signature+"0", body); err == nil {
		t.Fatal("tampered signature was accepted")
	}
}

func TestCheckoutURL(t *testing.T) {
	order := model.BillingOrder{
		ID: "order-1", PlanCode: PlanPlus, AmountCents: 19900, Currency: "CNY",
	}
	plan, _ := Plan(PlanPlus)
	result, err := CheckoutURL(
		"https://pay.example/checkout?order={orderId}&amount={amountCents}&plan={planCode}&return={returnUrl}",
		order, plan, "https://family.example/billing",
	)
	if err != nil {
		t.Fatal(err)
	}
	for _, expected := range []string{
		"order=order-1", "amount=19900", "plan=plus",
		"return=https%3A%2F%2Ffamily.example%2Fbilling",
	} {
		if !strings.Contains(result, expected) {
			t.Fatalf("checkout URL %q is missing %q", result, expected)
		}
	}
}
