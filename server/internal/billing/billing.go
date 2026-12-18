package billing

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/43374166/family-genealogy/server/internal/model"
)

const (
	PlanFree = "free"
	PlanPlus = "plus"
	PlanPro  = "pro"
)

type Settings struct {
	Provider            string
	CheckoutURLTemplate string
	WebhookSecret       string
	PublicBaseURL       string
	ManualInstructions  string
	AdminToken          string
}

var Catalog = []model.BillingPlan{
	{
		Code: PlanFree, Name: "私藏版", Tagline: "先把家谱和照片保存下来",
		Currency: "CNY", BillingMonths: 0,
		PeopleLimit: 100, MemberLimit: 10, StorageGB: 2,
		Features: []string{"族谱树与成员档案", "邀请家人共同补充", "基础故事与相册", "随时导出自己的数据"},
	},
	{
		Code: PlanPlus, Name: "家谱会员", Tagline: "适合大多数家族长期使用",
		PriceCents: 19900, Currency: "CNY", BillingMonths: 12,
		PeopleLimit: 1000, MemberLimit: 100, StorageGB: 20,
		BranchAdmin: true, PrioritySupport: true,
		BookDesign: true, TreeExport: true, RelationNetwork: true,
		Features:    []string{"最多 1,000 位人物", "20 GB 私密影像存储", "分支管理员与多人协作", "关系网、谱书设计与高清导出", "优先人工支持"},
		Recommended: true,
	},
	{
		Code: PlanPro, Name: "宗族版", Tagline: "面向多分支、较大宗族持续修谱",
		PriceCents: 69900, Currency: "CNY", BillingMonths: 12,
		PeopleLimit: 5000, MemberLimit: 500, StorageGB: 100,
		BranchAdmin: true, PrioritySupport: true, CustomDesign: true, MigrationService: true,
		BookDesign: true, TreeExport: true, RelationNetwork: true,
		Features: []string{"最多 5,000 位人物", "100 GB 私密影像存储", "多分支管理员与宗族协作", "定制封面与谱书方案", "旧谱/Excel 迁移协助", "优先人工支持"},
	},
}

func Plan(code string) (model.BillingPlan, bool) {
	for _, plan := range Catalog {
		if plan.Code == strings.ToLower(strings.TrimSpace(code)) {
			return plan, true
		}
	}
	return model.BillingPlan{}, false
}

func DefaultPlan() model.BillingPlan {
	plan, _ := Plan(PlanFree)
	return plan
}

func PlanRank(code string) int {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case PlanPro:
		return 2
	case PlanPlus:
		return 1
	default:
		return 0
	}
}

func Entitlements(plan model.BillingPlan) model.BillingEntitlements {
	return model.BillingEntitlements{
		PeopleLimit: plan.PeopleLimit, MemberLimit: plan.MemberLimit,
		StorageBytes: int64(plan.StorageGB) * 1024 * 1024 * 1024,
		BranchAdmin:  plan.BranchAdmin, BookDesign: plan.BookDesign,
		TreeExport: plan.TreeExport, RelationNetwork: plan.RelationNetwork,
		CustomDesign: plan.CustomDesign, MigrationService: plan.MigrationService,
		PrioritySupport: plan.PrioritySupport,
	}
}

func SignWebhook(secret, timestamp string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(timestamp))
	mac.Write([]byte("."))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

func VerifyWebhook(secret, timestamp, signature string, body []byte) error {
	if secret == "" {
		return errors.New("payment webhook secret is not configured")
	}
	seconds, err := strconv.ParseInt(timestamp, 10, 64)
	if err != nil {
		return errors.New("invalid payment timestamp")
	}
	if time.Since(time.Unix(seconds, 0)).Abs() > 5*time.Minute {
		return errors.New("payment timestamp expired")
	}
	expected := SignWebhook(secret, timestamp, body)
	if !hmac.Equal([]byte(expected), []byte(strings.TrimSpace(signature))) {
		return errors.New("invalid payment signature")
	}
	return nil
}

func CheckoutURL(template string, order model.BillingOrder, plan model.BillingPlan, returnURL string) (string, error) {
	template = strings.TrimSpace(template)
	if template == "" {
		return "", errors.New("checkout URL template is not configured")
	}
	subject := url.QueryEscape(order.FamilyID + " " + plan.Name)
	replacer := strings.NewReplacer(
		"{orderId}", url.QueryEscape(order.ID),
		"{amountCents}", strconv.Itoa(order.AmountCents),
		"{currency}", url.QueryEscape(order.Currency),
		"{planCode}", url.QueryEscape(order.PlanCode),
		"{subject}", subject,
		"{returnUrl}", url.QueryEscape(returnURL),
	)
	result := replacer.Replace(template)
	if _, err := url.ParseRequestURI(result); err != nil {
		return "", fmt.Errorf("invalid checkout URL: %w", err)
	}
	return result, nil
}
