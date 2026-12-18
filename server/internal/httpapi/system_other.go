//go:build !linux

package httpapi

type collectedHostStats struct {
	Load1                float64
	Load5                float64
	Load15               float64
	MemoryTotalBytes     uint64
	MemoryAvailableBytes uint64
	DiskTotalBytes       uint64
	DiskFreeBytes        uint64
	ProcessCPUSeconds    float64
	ProcessRSSBytes      uint64
}

func collectHostStats() collectedHostStats {
	return collectedHostStats{}
}
