package model

import "time"

type AdminDashboardStats struct {
	UsersTotal          int   `json:"usersTotal"`
	UsersActive         int   `json:"usersActive"`
	UsersNewToday       int   `json:"usersNewToday"`
	FamiliesTotal       int   `json:"familiesTotal"`
	FamiliesActive      int   `json:"familiesActive"`
	FamiliesNewToday    int   `json:"familiesNewToday"`
	PersonsTotal        int   `json:"personsTotal"`
	StoriesTotal        int   `json:"storiesTotal"`
	PhotosTotal         int   `json:"photosTotal"`
	StorageBytes        int64 `json:"storageBytes"`
	SessionsActive      int   `json:"sessionsActive"`
	FailedLoginAccounts int   `json:"failedLoginAccounts"`
	LockedAccounts      int   `json:"lockedAccounts"`
	PendingEditRequests int   `json:"pendingEditRequests"`
	PendingBindings     int   `json:"pendingBindings"`
	PendingMerges       int   `json:"pendingMerges"`
	PendingOrders       int   `json:"pendingOrders"`
	OrdersPaid          int   `json:"ordersPaid"`
	OrdersRefunded      int   `json:"ordersRefunded"`
	RevenueCents        int   `json:"revenueCents"`
	MonthlyRevenueCents int   `json:"monthlyRevenueCents"`
}

type AdminTrendPoint struct {
	Date         string `json:"date"`
	Users        int    `json:"users"`
	Families     int    `json:"families"`
	Persons      int    `json:"persons"`
	Stories      int    `json:"stories"`
	Photos       int    `json:"photos"`
	Orders       int    `json:"orders"`
	RevenueCents int    `json:"revenueCents"`
}

type AdminPlanShare struct {
	PlanCode string `json:"planCode"`
	Families int    `json:"families"`
}

type AdminDashboard struct {
	Stats             AdminDashboardStats `json:"stats"`
	Trends            []AdminTrendPoint   `json:"trends"`
	PlanDistribution  []AdminPlanShare    `json:"planDistribution"`
	RecentUsers       []AdminUser         `json:"recentUsers"`
	RecentAuditEvents []AdminAuditEvent   `json:"recentAuditEvents"`
	Alerts            []AdminAlert        `json:"alerts"`
	GeneratedAt       time.Time           `json:"generatedAt"`
}

type AdminUser struct {
	ID                  string     `json:"id"`
	LoginName           string     `json:"loginName"`
	DisplayName         string     `json:"displayName"`
	PhoneMasked         string     `json:"phoneMasked,omitempty"`
	Status              string     `json:"status"`
	FailedLoginAttempts int        `json:"failedLoginAttempts"`
	LockedUntil         *time.Time `json:"lockedUntil,omitempty"`
	LastLoginAt         *time.Time `json:"lastLoginAt,omitempty"`
	CreatedAt           time.Time  `json:"createdAt"`
	FamilyID            string     `json:"familyId,omitempty"`
	FamilyName          string     `json:"familyName,omitempty"`
	FamilyRole          string     `json:"familyRole,omitempty"`
	ActiveSessions      int        `json:"activeSessions"`
}

type AdminAuditEvent struct {
	ID         string    `json:"id"`
	Source     string    `json:"source"`
	Action     string    `json:"action"`
	EntityType string    `json:"entityType"`
	EntityID   string    `json:"entityId,omitempty"`
	ActorName  string    `json:"actorName"`
	FamilyID   string    `json:"familyId,omitempty"`
	FamilyName string    `json:"familyName,omitempty"`
	Detail     string    `json:"detail,omitempty"`
	IP         string    `json:"ip,omitempty"`
	TraceID    string    `json:"traceId,omitempty"`
	CreatedAt  time.Time `json:"createdAt"`
}

type AdminPendingItem struct {
	ID         string    `json:"id"`
	Kind       string    `json:"kind"`
	Title      string    `json:"title"`
	FamilyID   string    `json:"familyId"`
	FamilyName string    `json:"familyName"`
	Requester  string    `json:"requester"`
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"createdAt"`
}

type AdminAlert struct {
	Level   string `json:"level"`
	Code    string `json:"code"`
	Title   string `json:"title"`
	Detail  string `json:"detail"`
	Metric  string `json:"metric,omitempty"`
	Current any    `json:"current,omitempty"`
	Limit   any    `json:"limit,omitempty"`
}

type AdminRuntimeStats struct {
	GoVersion         string  `json:"goVersion"`
	OS                string  `json:"os"`
	Arch              string  `json:"arch"`
	NumCPU            int     `json:"numCpu"`
	Goroutines        int     `json:"goroutines"`
	HeapAllocBytes    uint64  `json:"heapAllocBytes"`
	HeapSysBytes      uint64  `json:"heapSysBytes"`
	GCSysBytes        uint64  `json:"gcSysBytes"`
	NumGC             uint32  `json:"numGC"`
	LastGCPauseMs     float64 `json:"lastGcPauseMs"`
	ProcessCPUSeconds float64 `json:"processCpuSeconds"`
	ProcessCPUPercent float64 `json:"processCpuPercent"`
	ProcessRSSBytes   uint64  `json:"processRssBytes"`
}

type AdminDatabaseStats struct {
	Ready           bool    `json:"ready"`
	PingMS          float64 `json:"pingMs"`
	SchemaVersion   int64   `json:"schemaVersion"`
	OpenConnections int     `json:"openConnections"`
	InUse           int     `json:"inUse"`
	Idle            int     `json:"idle"`
	WaitCount       int64   `json:"waitCount"`
	WaitDurationMS  int64   `json:"waitDurationMs"`
	MaxOpen         int     `json:"maxOpen"`
}

type AdminEdgeStats struct {
	NginxListening bool `json:"nginxListening"`
}

type AdminHostStats struct {
	Load1                float64 `json:"load1"`
	Load5                float64 `json:"load5"`
	Load15               float64 `json:"load15"`
	MemoryTotalBytes     uint64  `json:"memoryTotalBytes"`
	MemoryAvailableBytes uint64  `json:"memoryAvailableBytes"`
	DiskTotalBytes       uint64  `json:"diskTotalBytes"`
	DiskFreeBytes        uint64  `json:"diskFreeBytes"`
}

type AdminRequestMinute struct {
	Timestamp    time.Time `json:"timestamp"`
	Requests     int       `json:"requests"`
	Errors       int       `json:"errors"`
	AvgLatencyMS float64   `json:"avgLatencyMs"`
}

type AdminRequestStats struct {
	RequestsTotal    uint64               `json:"requestsTotal"`
	Requests2xx      uint64               `json:"requests2xx"`
	Requests4xx      uint64               `json:"requests4xx"`
	Requests5xx      uint64               `json:"requests5xx"`
	CurrentRPM       int                  `json:"currentRpm"`
	AverageLatencyMS float64              `json:"averageLatencyMs"`
	P50LatencyMS     float64              `json:"p50LatencyMs"`
	P95LatencyMS     float64              `json:"p95LatencyMs"`
	P99LatencyMS     float64              `json:"p99LatencyMs"`
	ErrorRatePercent float64              `json:"errorRatePercent"`
	RecentMinutes    []AdminRequestMinute `json:"recentMinutes"`
}

type AdminBackupStats struct {
	Available     bool       `json:"available"`
	Status        string     `json:"status"`
	LastAttemptAt *time.Time `json:"lastAttemptAt,omitempty"`
	LastSuccessAt *time.Time `json:"lastSuccessAt,omitempty"`
	Filename      string     `json:"filename,omitempty"`
	SizeBytes     int64      `json:"sizeBytes"`
	AgeHours      float64    `json:"ageHours"`
	Error         string     `json:"error,omitempty"`
}

type AdminSystemSnapshot struct {
	GeneratedAt   time.Time          `json:"generatedAt"`
	Environment   string             `json:"environment"`
	Version       string             `json:"version"`
	Commit        string             `json:"commit"`
	BuildTime     string             `json:"buildTime"`
	UptimeSeconds int64              `json:"uptimeSeconds"`
	Runtime       AdminRuntimeStats  `json:"runtime"`
	Database      AdminDatabaseStats `json:"database"`
	Edge          AdminEdgeStats     `json:"edge"`
	Host          AdminHostStats     `json:"host"`
	Requests      AdminRequestStats  `json:"requests"`
	Backup        AdminBackupStats   `json:"backup"`
	Alerts        []AdminAlert       `json:"alerts"`
}

type AdminUserPage struct {
	Items []AdminUser `json:"items"`
}

type AdminAuditPage struct {
	Items []AdminAuditEvent `json:"items"`
}

type AdminPendingPage struct {
	Items []AdminPendingItem `json:"items"`
}
