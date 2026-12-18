package httpapi

import (
	"testing"
	"time"

	"github.com/43374166/family-genealogy/server/internal/model"
)

func TestBuildAdminAlerts(t *testing.T) {
	success := time.Now().Add(-40 * time.Hour)
	alerts := buildAdminAlerts(model.AdminSystemSnapshot{
		Database: model.AdminDatabaseStats{Ready: false},
		Edge:     model.AdminEdgeStats{NginxListening: false},
		Host: model.AdminHostStats{
			DiskTotalBytes: 100,
			DiskFreeBytes:  5,
		},
		Requests: model.AdminRequestStats{
			RequestsTotal:    200,
			Requests5xx:      10,
			ErrorRatePercent: 5,
		},
		Backup: model.AdminBackupStats{
			Available:     true,
			Status:        "failed",
			LastSuccessAt: &success,
			AgeHours:      40,
			Error:         "dump failed",
		},
	})
	expected := map[string]bool{
		"DATABASE_UNAVAILABLE": false,
		"NGINX_UNAVAILABLE":    false,
		"DISK_SPACE":           false,
		"API_ERROR_RATE":       false,
		"BACKUP_FAILED":        false,
		"BACKUP_STALE":         false,
	}
	for _, alert := range alerts {
		if _, ok := expected[alert.Code]; ok {
			expected[alert.Code] = true
		}
	}
	for code, found := range expected {
		if !found {
			t.Errorf("expected alert %s, got %#v", code, alerts)
		}
	}
}

func TestHealthyAdminSnapshotHasNoAlerts(t *testing.T) {
	success := time.Now().Add(-2 * time.Hour)
	alerts := buildAdminAlerts(model.AdminSystemSnapshot{
		Database: model.AdminDatabaseStats{Ready: true, PingMS: 10, MaxOpen: 10, OpenConnections: 1},
		Edge:     model.AdminEdgeStats{NginxListening: true},
		Host: model.AdminHostStats{
			DiskTotalBytes:       100,
			DiskFreeBytes:        50,
			MemoryTotalBytes:     100,
			MemoryAvailableBytes: 50,
		},
		Requests: model.AdminRequestStats{
			RequestsTotal:    100,
			Requests5xx:      0,
			ErrorRatePercent: 0,
			P95LatencyMS:     100,
		},
		Backup: model.AdminBackupStats{
			Available:     true,
			Status:        "success",
			LastSuccessAt: &success,
			AgeHours:      2,
		},
	})
	if len(alerts) != 0 {
		t.Fatalf("healthy snapshot returned alerts: %#v", alerts)
	}
}
