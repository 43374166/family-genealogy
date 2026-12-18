//go:build linux

package httpapi

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"syscall"
)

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
	var stats collectedHostStats
	if content, err := os.ReadFile("/proc/loadavg"); err == nil {
		fields := strings.Fields(string(content))
		if len(fields) >= 3 {
			stats.Load1, _ = strconv.ParseFloat(fields[0], 64)
			stats.Load5, _ = strconv.ParseFloat(fields[1], 64)
			stats.Load15, _ = strconv.ParseFloat(fields[2], 64)
		}
	}

	if file, err := os.Open("/proc/meminfo"); err == nil {
		scanner := bufio.NewScanner(file)
		for scanner.Scan() {
			fields := strings.Fields(scanner.Text())
			if len(fields) < 2 {
				continue
			}
			value, _ := strconv.ParseUint(fields[1], 10, 64)
			switch fields[0] {
			case "MemTotal:":
				stats.MemoryTotalBytes = value * 1024
			case "MemAvailable:":
				stats.MemoryAvailableBytes = value * 1024
			}
		}
		_ = file.Close()
	}

	if file, err := os.Open("/proc/self/status"); err == nil {
		scanner := bufio.NewScanner(file)
		for scanner.Scan() {
			fields := strings.Fields(scanner.Text())
			if len(fields) >= 2 && fields[0] == "VmRSS:" {
				value, _ := strconv.ParseUint(fields[1], 10, 64)
				stats.ProcessRSSBytes = value * 1024
				break
			}
		}
		_ = file.Close()
	}

	var filesystem syscall.Statfs_t
	if err := syscall.Statfs("/", &filesystem); err == nil {
		blockSize := uint64(filesystem.Bsize)
		stats.DiskTotalBytes = filesystem.Blocks * blockSize
		stats.DiskFreeBytes = filesystem.Bavail * blockSize
	}

	var usage syscall.Rusage
	if err := syscall.Getrusage(syscall.RUSAGE_SELF, &usage); err == nil {
		stats.ProcessCPUSeconds =
			float64(usage.Utime.Sec) + float64(usage.Utime.Usec)/1_000_000 +
				float64(usage.Stime.Sec) + float64(usage.Stime.Usec)/1_000_000
	}
	return stats
}
