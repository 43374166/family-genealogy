package monitoring

import (
	"sort"
	"sync"
	"time"

	"github.com/43374166/family-genealogy/server/internal/model"
)

const (
	sampleCapacity = 4096
	minuteCapacity = 60
)

type requestSample struct {
	duration time.Duration
}

type minuteBucket struct {
	minute       int64
	requests     int
	errors       int
	totalLatency time.Duration
}

type Recorder struct {
	mu sync.Mutex

	startedAt time.Time

	requests     uint64
	status2xx    uint64
	status4xx    uint64
	status5xx    uint64
	totalLatency time.Duration

	samples     [sampleCapacity]requestSample
	sampleIndex int
	sampleCount int

	minutes [minuteCapacity]minuteBucket
}

func NewRecorder() *Recorder {
	return &Recorder{
		startedAt: time.Now().UTC(),
	}
}

func (r *Recorder) Observe(status int, duration time.Duration) {
	if status <= 0 {
		status = 200
	}
	now := time.Now().UTC()
	minute := now.Unix() / 60

	r.mu.Lock()
	defer r.mu.Unlock()

	r.requests++
	r.totalLatency += duration
	switch {
	case status >= 500:
		r.status5xx++
	case status >= 400:
		r.status4xx++
	case status >= 200 && status < 300:
		r.status2xx++
	}

	r.samples[r.sampleIndex] = requestSample{duration: duration}
	r.sampleIndex = (r.sampleIndex + 1) % sampleCapacity
	if r.sampleCount < sampleCapacity {
		r.sampleCount++
	}

	bucketIndex := int(minute % minuteCapacity)
	bucket := &r.minutes[bucketIndex]
	if bucket.minute != minute {
		*bucket = minuteBucket{minute: minute}
	}
	bucket.requests++
	bucket.totalLatency += duration
	if status >= 500 {
		bucket.errors++
	}
}

func (r *Recorder) Snapshot() model.AdminRequestStats {
	now := time.Now().UTC()
	currentMinute := now.Unix() / 60

	r.mu.Lock()
	defer r.mu.Unlock()

	stats := model.AdminRequestStats{
		RequestsTotal: r.requests,
		Requests2xx:   r.status2xx,
		Requests4xx:   r.status4xx,
		Requests5xx:   r.status5xx,
	}
	if r.requests > 0 {
		stats.AverageLatencyMS = durationMS(r.totalLatency / time.Duration(r.requests))
		stats.ErrorRatePercent = float64(r.status5xx) / float64(r.requests) * 100
	}

	durations := make([]time.Duration, 0, r.sampleCount)
	for index := 0; index < r.sampleCount; index++ {
		sampleIndex := (r.sampleIndex - 1 - index + sampleCapacity) % sampleCapacity
		durations = append(durations, r.samples[sampleIndex].duration)
	}
	sort.Slice(durations, func(left, right int) bool {
		return durations[left] < durations[right]
	})
	stats.P50LatencyMS = percentileMS(durations, 0.50)
	stats.P95LatencyMS = percentileMS(durations, 0.95)
	stats.P99LatencyMS = percentileMS(durations, 0.99)

	stats.RecentMinutes = make([]model.AdminRequestMinute, 0, 30)
	for offset := 29; offset >= 0; offset-- {
		minute := currentMinute - int64(offset)
		bucket := r.minutes[int(minute%minuteCapacity)]
		point := model.AdminRequestMinute{
			Timestamp: time.Unix(minute*60, 0).UTC(),
			Requests:  bucket.requests,
			Errors:    bucket.errors,
		}
		if bucket.minute != minute || bucket.requests == 0 {
			point.Requests = 0
			point.Errors = 0
		} else {
			point.AvgLatencyMS = durationMS(bucket.totalLatency / time.Duration(bucket.requests))
		}
		stats.RecentMinutes = append(stats.RecentMinutes, point)
		if minute >= currentMinute-1 {
			stats.CurrentRPM += point.Requests
		}
	}
	return stats
}

func (r *Recorder) Uptime() time.Duration {
	return time.Since(r.startedAt)
}

func percentileMS(values []time.Duration, percentile float64) float64 {
	if len(values) == 0 {
		return 0
	}
	index := int(float64(len(values)-1) * percentile)
	if index < 0 {
		index = 0
	}
	if index >= len(values) {
		index = len(values) - 1
	}
	return durationMS(values[index])
}

func durationMS(value time.Duration) float64 {
	return float64(value.Microseconds()) / 1000
}
