package model

import "time"

type BillingPlan struct {
	Code             string   `json:"code"`
	Name             string   `json:"name"`
	Tagline          string   `json:"tagline"`
	PriceCents       int      `json:"priceCents"`
	Currency         string   `json:"currency"`
	BillingMonths    int      `json:"billingMonths"`
	PeopleLimit      int      `json:"peopleLimit"`
	MemberLimit      int      `json:"memberLimit"`
	StorageGB        int      `json:"storageGB"`
	BranchAdmin      bool     `json:"branchAdmin"`
	PrioritySupport  bool     `json:"prioritySupport"`
	CustomDesign     bool     `json:"customDesign"`
	MigrationService bool     `json:"migrationService"`
	BookDesign       bool     `json:"bookDesign"`
	TreeExport       bool     `json:"treeExport"`
	RelationNetwork  bool     `json:"relationNetwork"`
	Features         []string `json:"features"`
	Recommended      bool     `json:"recommended"`
}

type BillingEntitlements struct {
	PeopleLimit      int   `json:"peopleLimit"`
	MemberLimit      int   `json:"memberLimit"`
	StorageBytes     int64 `json:"storageBytes"`
	BranchAdmin      bool  `json:"branchAdmin"`
	BookDesign       bool  `json:"bookDesign"`
	TreeExport       bool  `json:"treeExport"`
	RelationNetwork  bool  `json:"relationNetwork"`
	CustomDesign     bool  `json:"customDesign"`
	MigrationService bool  `json:"migrationService"`
	PrioritySupport  bool  `json:"prioritySupport"`
}

type BillingSubscription struct {
	PlanCode  string     `json:"planCode"`
	Status    string     `json:"status"`
	StartedAt time.Time  `json:"startedAt"`
	ExpiresAt *time.Time `json:"expiresAt,omitempty"`
}

type BillingOrder struct {
	ID              string     `json:"id"`
	FamilyID        string     `json:"familyId"`
	PlanCode        string     `json:"planCode"`
	BillingMonths   int        `json:"billingMonths"`
	AmountCents     int        `json:"amountCents"`
	Currency        string     `json:"currency"`
	Provider        string     `json:"provider"`
	ProviderOrderID string     `json:"providerOrderId,omitempty"`
	Status          string     `json:"status"`
	CheckoutURL     string     `json:"checkoutUrl,omitempty"`
	PaidAt          *time.Time `json:"paidAt,omitempty"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`
}

type BillingUsage struct {
	People       int   `json:"people"`
	Members      int   `json:"members"`
	Branches     int   `json:"branches"`
	StorageBytes int64 `json:"storageBytes"`
}

type BillingOverview struct {
	Plan             BillingPlan         `json:"plan"`
	Subscription     BillingSubscription `json:"subscription"`
	Plans            []BillingPlan       `json:"plans"`
	Usage            BillingUsage        `json:"usage"`
	Orders           []BillingOrder      `json:"orders"`
	Entitlements     BillingEntitlements `json:"entitlements"`
	Provider         string              `json:"provider"`
	MockPayment      bool                `json:"mockPayment"`
	RealPaymentReady bool                `json:"realPaymentReady"`
	ManualPayment    bool                `json:"manualPayment"`
}

type BillingAccess struct {
	Plan         BillingPlan         `json:"plan"`
	Subscription BillingSubscription `json:"subscription"`
	Entitlements BillingEntitlements `json:"entitlements"`
}

type BillingCheckout struct {
	Order        BillingOrder `json:"order"`
	Status       string       `json:"status"`
	CheckoutURL  string       `json:"checkoutUrl,omitempty"`
	Instructions string       `json:"instructions,omitempty"`
}

type BillingAdminStats struct {
	TotalFamilies       int `json:"totalFamilies"`
	PaidFamilies        int `json:"paidFamilies"`
	ExpiringSoon        int `json:"expiringSoon"`
	PendingOrders       int `json:"pendingOrders"`
	RevenueCents        int `json:"revenueCents"`
	MonthlyRevenueCents int `json:"monthlyRevenueCents"`
}

type BillingAdminFamily struct {
	ID                 string     `json:"id"`
	Name               string     `json:"name"`
	Surname            string     `json:"surname"`
	Status             string     `json:"status"`
	PlanCode           string     `json:"planCode"`
	SubscriptionStatus string     `json:"subscriptionStatus"`
	ExpiresAt          *time.Time `json:"expiresAt,omitempty"`
	People             int        `json:"people"`
	Members            int        `json:"members"`
	StorageBytes       int64      `json:"storageBytes"`
	Stories            int        `json:"stories"`
	Photos             int        `json:"photos"`
	OwnerName          string     `json:"ownerName"`
	OwnerLogin         string     `json:"ownerLogin"`
	CreatedAt          time.Time  `json:"createdAt"`
	LastOrderAt        *time.Time `json:"lastOrderAt,omitempty"`
	LastActivityAt     *time.Time `json:"lastActivityAt,omitempty"`
}

type BillingAdminOrder struct {
	BillingOrder
	FamilyName    string `json:"familyName"`
	CreatedByName string `json:"createdByName"`
}

type BillingAdminOverview struct {
	Stats        BillingAdminStats   `json:"stats"`
	Plans        []BillingPlan       `json:"plans"`
	RecentOrders []BillingAdminOrder `json:"recentOrders"`
}

type BillingAdminFamilyPage struct {
	Items []BillingAdminFamily `json:"items"`
}

type BillingAdminOrderPage struct {
	Items []BillingAdminOrder `json:"items"`
}
