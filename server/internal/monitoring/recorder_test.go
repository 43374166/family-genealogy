package monitoring

import (
	"testing"
	"time"
)

func TestRecorderSnapshot(t *testing.T) {
	recorder := NewRecorder()
	recorder.Observe(200, 20*time.Millisecond)
	recorder.Observe(404, 30*time.Millisecond)
	recorder.Observe(503, 100*time.Millisecond)

	snapshot := recorder.Snapshot()
	if snapshot.RequestsTotal != 3 {
		t.Fatalf("requests total = %d, want 3", snapshot.RequestsTotal)
	}
	if snapshot.Requests2xx != 1 || snapshot.Requests4xx != 1 || snapshot.Requests5xx != 1 {
		t.Fatalf("unexpected status counts: %#v", snapshot)
	}
	if snapshot.CurrentRPM != 3 {
		t.Fatalf("current rpm = %d, want 3", snapshot.CurrentRPM)
	}
	if snapshot.P95LatencyMS < 20 {
		t.Fatalf("p95 latency = %.2f, want at least 20", snapshot.P95LatencyMS)
	}
	if len(snapshot.RecentMinutes) != 30 {
		t.Fatalf("recent minutes = %d, want 30", len(snapshot.RecentMinutes))
	}
}
