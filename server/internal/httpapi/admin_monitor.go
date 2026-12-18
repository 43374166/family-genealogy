package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net"
	"net/http"
	"os"
	"runtime"
	"strings"
	"time"

	"github.com/43374166/family-genealogy/server/internal/buildinfo"
	"github.com/43374166/family-genealogy/server/internal/model"
	"github.com/43374166/family-genealogy/server/internal/store"
	"github.com/go-chi/chi/v5"
)

const backupStatusPath = "/var/lib/familytree/backup-status.json"

type adminUserStatusPayload struct {
	Status string `json:"status"`
}

type backupStatusFile struct {
	Status        string     `json:"status"`
	LastAttemptAt *time.Time `json:"lastAttemptAt"`
	LastSuccessAt *time.Time `json:"lastSuccessAt"`
	Filename      string     `json:"filename"`
	SizeBytes     int64      `json:"sizeBytes"`
	Error         string     `json:"error"`
}

func (a *API) getAdminDashboard(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	stats, err := a.Store.GetAdminDashboardStats(ctx)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	trends, err := a.Store.GetAdminTrends(ctx)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	plans, err := a.Store.GetAdminPlanDistribution(ctx)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	users, err := a.Store.ListAdminUsers(ctx, store.AdminUserFilter{Limit: 8})
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	audit, err := a.Store.ListAdminAuditEvents(ctx, store.AdminAuditFilter{Limit: 12})
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	system, err := a.adminSystemSnapshot(ctx)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, model.AdminDashboard{
		Stats:             stats,
		Trends:            trends,
		PlanDistribution:  plans,
		RecentUsers:       users,
		RecentAuditEvents: audit,
		Alerts:            system.Alerts,
		GeneratedAt:       time.Now().UTC(),
	})
}

func (a *API) getAdminSystem(w http.ResponseWriter, r *http.Request) {
	snapshot, err := a.adminSystemSnapshot(r.Context())
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, snapshot)
}

func (a *API) adminSystemSnapshot(
	ctx context.Context,
) (model.AdminSystemSnapshot, error) {
	var memory runtime.MemStats
	runtime.ReadMemStats(&memory)
	host := collectHostStats()
	uptime := time.Since(a.StartedAt)
	if a.Monitor != nil {
		uptime = a.Monitor.Uptime()
	}
	info := buildinfo.Current()

	runtimeStats := model.AdminRuntimeStats{
		GoVersion:         runtime.Version(),
		OS:                runtime.GOOS,
		Arch:              runtime.GOARCH,
		NumCPU:            runtime.NumCPU(),
		Goroutines:        runtime.NumGoroutine(),
		HeapAllocBytes:    memory.HeapAlloc,
		HeapSysBytes:      memory.HeapSys,
		GCSysBytes:        memory.GCSys,
		NumGC:             memory.NumGC,
		ProcessRSSBytes:   host.ProcessRSSBytes,
		ProcessCPUSeconds: host.ProcessCPUSeconds,
	}
	if memory.NumGC > 0 {
		runtimeStats.LastGCPauseMs =
			float64(memory.PauseNs[(memory.NumGC-1)%uint32(len(memory.PauseNs))]) / 1_000_000
	}
	if uptime > 0 {
		runtimeStats.ProcessCPUPercent =
			host.ProcessCPUSeconds / uptime.Seconds() * 100
	}

	databaseStats := model.AdminDatabaseStats{Ready: true}
	if a.DB == nil {
		databaseStats.Ready = false
	} else {
		pingStarted := time.Now()
		pingCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
		pingErr := a.DB.Ping(pingCtx)
		cancel()
		databaseStats.PingMS = float64(time.Since(pingStarted).Microseconds()) / 1000
		if pingErr != nil {
			databaseStats.Ready = false
			databaseStats.PingMS = 0
		}
	}
	if a.DBStats != nil {
		stats := a.DBStats.Stats()
		databaseStats.OpenConnections = stats.OpenConnections
		databaseStats.InUse = stats.InUse
		databaseStats.Idle = stats.Idle
		databaseStats.WaitCount = stats.WaitCount
		databaseStats.WaitDurationMS = stats.WaitDuration.Milliseconds()
		databaseStats.MaxOpen = stats.MaxOpenConnections
	}
	schemaVersion, err := a.Store.GetAdminSchemaVersion(ctx)
	if err != nil {
		return model.AdminSystemSnapshot{}, err
	}
	databaseStats.SchemaVersion = schemaVersion

	edgeConnection, edgeErr := net.DialTimeout(
		"tcp", "127.0.0.1:443", 500*time.Millisecond,
	)
	nginxListening := edgeErr == nil
	if edgeConnection != nil {
		_ = edgeConnection.Close()
	}

	requestStats := model.AdminRequestStats{}
	if a.Monitor != nil {
		requestStats = a.Monitor.Snapshot()
	}
	backup := readBackupStatus()
	snapshot := model.AdminSystemSnapshot{
		GeneratedAt:   time.Now().UTC(),
		Environment:   a.Environment,
		Version:       info.Version,
		Commit:        info.Commit,
		BuildTime:     info.BuildTime,
		UptimeSeconds: int64(uptime.Seconds()),
		Runtime:       runtimeStats,
		Database:      databaseStats,
		Edge:          model.AdminEdgeStats{NginxListening: nginxListening},
		Host: model.AdminHostStats{
			Load1:                host.Load1,
			Load5:                host.Load5,
			Load15:               host.Load15,
			MemoryTotalBytes:     host.MemoryTotalBytes,
			MemoryAvailableBytes: host.MemoryAvailableBytes,
			DiskTotalBytes:       host.DiskTotalBytes,
			DiskFreeBytes:        host.DiskFreeBytes,
		},
		Requests: requestStats,
		Backup:   backup,
	}
	snapshot.Alerts = buildAdminAlerts(snapshot)
	return snapshot, nil
}

func (a *API) listAdminUsers(w http.ResponseWriter, r *http.Request) {
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	if status != "" && status != "active" && status != "disabled" && status != "pending" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_STATUS", "用户状态筛选条件不正确")
		return
	}
	limit, ok := parseBillingAdminLimit(w, r)
	if !ok {
		return
	}
	items, err := a.Store.ListAdminUsers(r.Context(), store.AdminUserFilter{
		Query:  strings.TrimSpace(r.URL.Query().Get("q")),
		Status: status,
		Limit:  limit,
	})
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, model.AdminUserPage{Items: items})
}

func (a *API) updateAdminUserStatus(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	userID := strings.TrimSpace(chi.URLParam(r, "userID"))
	var payload adminUserStatusPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.Status = strings.TrimSpace(payload.Status)
	if payload.Status != "active" && payload.Status != "disabled" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_STATUS", "用户状态必须是 active 或 disabled")
		return
	}
	if userID == principal.User.ID {
		writeProblem(w, r, http.StatusConflict, "CANNOT_DISABLE_SELF", "不能停用当前运营登录账号")
		return
	}
	if err := a.Store.SetAdminUserStatus(
		r.Context(), userID, payload.Status, principal.User.ID, auditMeta(r),
	); err != nil {
		a.writeBillingAdminError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) revokeAdminUserSessions(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	userID := strings.TrimSpace(chi.URLParam(r, "userID"))
	if userID == principal.User.ID {
		writeProblem(w, r, http.StatusConflict, "CANNOT_REVOKE_SELF", "不能在运营后台注销自己的当前会话")
		return
	}
	revoked, err := a.Store.RevokeAdminUserSessions(
		r.Context(), userID, principal.User.ID, auditMeta(r),
	)
	if err != nil {
		a.writeBillingAdminError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"revoked": revoked})
}

func (a *API) listAdminAuditEvents(w http.ResponseWriter, r *http.Request) {
	limit, ok := parseBillingAdminLimit(w, r)
	if !ok {
		return
	}
	items, err := a.Store.ListAdminAuditEvents(r.Context(), store.AdminAuditFilter{
		Query: strings.TrimSpace(r.URL.Query().Get("q")),
		Limit: limit,
	})
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, model.AdminAuditPage{Items: items})
}

func (a *API) listAdminPendingItems(w http.ResponseWriter, r *http.Request) {
	limit, ok := parseBillingAdminLimit(w, r)
	if !ok {
		return
	}
	items, err := a.Store.ListAdminPendingItems(r.Context(), limit)
	if err != nil {
		a.writeAccessError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, model.AdminPendingPage{Items: items})
}

func readBackupStatus() model.AdminBackupStats {
	content, err := os.ReadFile(backupStatusPath)
	if err != nil {
		return model.AdminBackupStats{
			Available: false,
			Status:    "unknown",
			Error:     "备份状态文件尚未生成",
		}
	}
	var status backupStatusFile
	if err := json.Unmarshal(content, &status); err != nil {
		return model.AdminBackupStats{
			Available: false,
			Status:    "invalid",
			Error:     "备份状态文件格式不正确",
		}
	}
	result := model.AdminBackupStats{
		Available:     true,
		Status:        status.Status,
		LastAttemptAt: utcTime(status.LastAttemptAt),
		LastSuccessAt: utcTime(status.LastSuccessAt),
		Filename:      status.Filename,
		SizeBytes:     status.SizeBytes,
		Error:         status.Error,
	}
	if result.LastSuccessAt != nil {
		result.AgeHours = time.Since(*result.LastSuccessAt).Hours()
	}
	return result
}

func utcTime(value *time.Time) *time.Time {
	if value == nil {
		return nil
	}
	utc := value.UTC()
	return &utc
}

func buildAdminAlerts(snapshot model.AdminSystemSnapshot) []model.AdminAlert {
	alerts := make([]model.AdminAlert, 0, 8)
	add := func(level, code, title, detail, metric string, current, limit any) {
		alerts = append(alerts, model.AdminAlert{
			Level: level, Code: code, Title: title, Detail: detail,
			Metric: metric, Current: current, Limit: limit,
		})
	}

	if !snapshot.Database.Ready {
		add("critical", "DATABASE_UNAVAILABLE", "数据库不可用",
			"API 暂时无法连接 MySQL。", "database.ready", false, true)
	} else if snapshot.Database.PingMS >= 1000 {
		add("critical", "DATABASE_LATENCY", "数据库响应严重变慢",
			fmt.Sprintf("数据库 Ping 延迟 %.0f ms。", snapshot.Database.PingMS),
			"database.pingMs", math.Round(snapshot.Database.PingMS), 1000)
	} else if snapshot.Database.PingMS >= 250 {
		add("warning", "DATABASE_LATENCY", "数据库响应偏慢",
			fmt.Sprintf("数据库 Ping 延迟 %.0f ms。", snapshot.Database.PingMS),
			"database.pingMs", math.Round(snapshot.Database.PingMS), 250)
	}
	if !snapshot.Edge.NginxListening {
		add("critical", "NGINX_UNAVAILABLE", "Web 入口不可用",
			"运营 API 无法连接本机 443 端口，Nginx 可能未运行。",
			"edge.nginxListening", false, true)
	}
	if snapshot.Database.MaxOpen > 0 {
		utilization := float64(snapshot.Database.OpenConnections) /
			float64(snapshot.Database.MaxOpen) * 100
		if utilization >= 85 {
			add("warning", "DATABASE_POOL", "数据库连接池接近上限",
				fmt.Sprintf("连接池已使用 %.0f%%。", utilization),
				"database.poolPercent", math.Round(utilization), 85)
		}
	}

	diskUsed := percentUsed(snapshot.Host.DiskFreeBytes, snapshot.Host.DiskTotalBytes)
	if diskUsed >= 90 {
		add("critical", "DISK_SPACE", "服务器磁盘空间不足",
			fmt.Sprintf("磁盘已使用 %.1f%%。", diskUsed), "host.diskPercent", diskUsed, 90)
	} else if diskUsed >= 80 {
		add("warning", "DISK_SPACE", "服务器磁盘空间偏高",
			fmt.Sprintf("磁盘已使用 %.1f%%。", diskUsed), "host.diskPercent", diskUsed, 80)
	}
	memoryUsed := 100 - percentUsed(snapshot.Host.MemoryAvailableBytes, snapshot.Host.MemoryTotalBytes)
	if memoryUsed >= 92 {
		add("warning", "HOST_MEMORY", "服务器内存占用较高",
			fmt.Sprintf("内存已使用 %.1f%%。", memoryUsed), "host.memoryPercent", memoryUsed, 92)
	}

	if snapshot.Requests.RequestsTotal >= 100 && snapshot.Requests.ErrorRatePercent >= 2 {
		add("critical", "API_ERROR_RATE", "接口错误率偏高",
			fmt.Sprintf("累计 5xx 比例 %.2f%%。", snapshot.Requests.ErrorRatePercent),
			"api.errorRatePercent", snapshot.Requests.ErrorRatePercent, 2)
	} else if snapshot.Requests.RequestsTotal >= 100 && snapshot.Requests.ErrorRatePercent >= 0.5 {
		add("warning", "API_ERROR_RATE", "出现接口错误",
			fmt.Sprintf("累计 5xx 比例 %.2f%%。", snapshot.Requests.ErrorRatePercent),
			"api.errorRatePercent", snapshot.Requests.ErrorRatePercent, 0.5)
	}
	if snapshot.Requests.P95LatencyMS >= 1000 {
		add("warning", "API_LATENCY", "接口 P95 延迟偏高",
			fmt.Sprintf("P95 延迟 %.0f ms。", snapshot.Requests.P95LatencyMS),
			"api.p95LatencyMs", math.Round(snapshot.Requests.P95LatencyMS), 1000)
	}

	if !snapshot.Backup.Available {
		add("warning", "BACKUP_STATUS_MISSING", "备份状态不可用",
			snapshot.Backup.Error, "backup.available", false, true)
	} else {
		if snapshot.Backup.Status == "failed" {
			add("critical", "BACKUP_FAILED", "最近一次数据库备份失败",
				snapshot.Backup.Error, "backup.status", "failed", "success")
		}
		if snapshot.Backup.LastSuccessAt == nil {
			add("warning", "BACKUP_MISSING", "尚未记录成功备份",
				"备份任务还没有成功完成的记录。", "backup.lastSuccessAt", nil, "24h")
		} else if snapshot.Backup.AgeHours >= 36 {
			add("critical", "BACKUP_STALE", "数据库备份已过期",
				fmt.Sprintf("最近成功备份距今 %.1f 小时。", snapshot.Backup.AgeHours),
				"backup.ageHours", math.Round(snapshot.Backup.AgeHours), 36)
		} else if snapshot.Backup.AgeHours >= 30 {
			add("warning", "BACKUP_STALE", "数据库备份接近过期",
				fmt.Sprintf("最近成功备份距今 %.1f 小时。", snapshot.Backup.AgeHours),
				"backup.ageHours", math.Round(snapshot.Backup.AgeHours), 30)
		}
	}
	return alerts
}

func percentUsed(free, total uint64) float64 {
	if total == 0 {
		return 0
	}
	return float64(total-free) / float64(total) * 100
}
