import { useEffect, useState } from 'react';
import { Button, Toast } from '@douyinfe/semi-ui';
import {
  IconActivity,
  IconAlertTriangle,
  IconClock,
  IconPulse,
  IconRefresh,
  IconServer,
  IconTickCircle,
} from '@douyinfe/semi-icons';
import { adminApi, bytesLabel, formatDate } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { MiniBarChart } from '../components/MiniBarChart';
import { PageHeader } from '../components/PageHeader';
import type { AdminSystemSnapshot } from '../types';

export default function SystemPage() {
  const { sessionToken, adminToken } = useAdminSession();
  const [system, setSystem] = useState<AdminSystemSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (showError = true) => {
    setLoading(true);
    try {
      setSystem(await adminApi.system(sessionToken, adminToken));
    } catch (error) {
      if (showError) {
        Toast.error(error instanceof Error ? error.message : '系统监控加载失败');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
    const timer = window.setInterval(() => void load(false), 15_000);
    return () => window.clearInterval(timer);
    // 监控页在页面生命周期内保持同一运营会话。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const critical = system?.alerts.filter((alert) => alert.level === 'critical').length ?? 0;
  const warning = system?.alerts.filter((alert) => alert.level === 'warning').length ?? 0;
  const memoryUsed = percentUsed(
    system?.host.memoryAvailableBytes ?? 0,
    system?.host.memoryTotalBytes ?? 0,
  );
  const diskUsed = percentUsed(system?.host.diskFreeBytes ?? 0, system?.host.diskTotalBytes ?? 0);
  const poolPercent =
    system && system.database.maxOpen > 0
      ? (system.database.openConnections / system.database.maxOpen) * 100
      : 0;

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="SYSTEM MONITORING"
        title="系统监控"
        description="API、数据库、服务器资源、接口质量、备份与告警的实时监控。"
        actions={
          <Button
            icon={<IconRefresh spin={loading} />}
            theme="light"
            loading={loading}
            onClick={() => void load()}
          >
            立即刷新
          </Button>
        }
      />

      <section className={`monitor-banner ${critical ? 'is-critical' : warning ? 'is-warning' : ''}`}>
        <span>
          {critical ? <IconAlertTriangle /> : <IconTickCircle />}
          {critical ? '系统存在紧急告警' : warning ? '系统存在提醒项' : '系统运行正常'}
        </span>
        <div>
          <strong>{critical}</strong><small>紧急</small>
          <strong>{warning}</strong><small>提醒</small>
          <strong>15s</strong><small>刷新周期</small>
        </div>
        <p>最近采集：{formatDate(system?.generatedAt)}</p>
      </section>

      <section className="metric-grid">
        <MetricCard
          icon={<IconActivity />}
          label="API 运行时间"
          value={formatDuration(system?.uptimeSeconds ?? 0)}
          hint={`${system?.environment || 'unknown'} · ${system?.version || '—'}`}
        />
        <MetricCard
          icon={<IconServer />}
          label="数据库延迟"
          value={`${(system?.database.pingMs ?? 0).toFixed(0)} ms`}
          hint={system?.database.ready ? 'MySQL 连接正常' : '数据库不可用'}
          tone={system?.database.ready ? 'gold' : 'clay'}
        />
        <MetricCard
          icon={<IconPulse />}
          label="接口 P95"
          value={`${(system?.requests.p95LatencyMs ?? 0).toFixed(0)} ms`}
          hint={`5xx ${(system?.requests.errorRatePercent ?? 0).toFixed(2)}% · ${system?.requests.currentRpm ?? 0} RPM`}
          tone="slate"
        />
        <MetricCard
          icon={<IconServer />}
          label="进程内存"
          value={bytesLabel(system?.runtime.processRssBytes ?? 0)}
          hint={`Heap ${bytesLabel(system?.runtime.heapAllocBytes ?? 0)} · ${system?.runtime.goroutines ?? 0} goroutines`}
          tone="clay"
        />
      </section>

      <section className="monitor-grid">
        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>REQUEST VOLUME</small>
              <h2>每分钟请求</h2>
            </div>
            <span>最近 30 分钟</span>
          </header>
          <MiniBarChart
            labels={(system?.requests.recentMinutes ?? []).map((point) =>
              new Date(point.timestamp).toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            )}
            values={(system?.requests.recentMinutes ?? []).map((point) => point.requests)}
          />
          <div className="request-summary">
            <MetricLine label="累计请求" value={system?.requests.requestsTotal ?? 0} />
            <MetricLine label="2xx" value={system?.requests.requests2xx ?? 0} tone="good" />
            <MetricLine label="4xx" value={system?.requests.requests4xx ?? 0} tone="warn" />
            <MetricLine label="5xx" value={system?.requests.requests5xx ?? 0} tone="bad" />
            <MetricLine label="平均延迟" value={`${(system?.requests.averageLatencyMs ?? 0).toFixed(0)} ms`} />
            <MetricLine label="P99" value={`${(system?.requests.p99LatencyMs ?? 0).toFixed(0)} ms`} />
          </div>
        </div>

        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>DATABASE</small>
              <h2>数据库连接池</h2>
            </div>
            <span>{system?.database.ready ? '正常' : '不可用'}</span>
          </header>
          <div className="resource-list">
            <ResourceLine
              label="连接池使用"
              value={`${system?.database.openConnections ?? 0} / ${system?.database.maxOpen ?? 0}`}
              percent={poolPercent}
            />
            <ResourceLine
              label="使用中"
              value={system?.database.inUse ?? 0}
              percent={system?.database.maxOpen ? ((system?.database.inUse ?? 0) / system.database.maxOpen) * 100 : 0}
            />
            <ResourceLine
              label="空闲连接"
              value={system?.database.idle ?? 0}
              percent={system?.database.maxOpen ? ((system?.database.idle ?? 0) / system.database.maxOpen) * 100 : 0}
            />
            <MetricLine label="累计等待次数" value={system?.database.waitCount ?? 0} />
            <MetricLine label="累计等待时间" value={`${system?.database.waitDurationMs ?? 0} ms`} />
            <MetricLine label="数据库版本" value={`v${system?.database.schemaVersion ?? 0}`} />
          </div>
        </div>
      </section>

      <section className="monitor-grid monitor-grid--three">
        <div className="admin-panel">
          <header className="panel-heading"><div><small>HOST MEMORY</small><h2>服务器内存</h2></div></header>
          <ResourceRing percent={memoryUsed} label={`${memoryUsed.toFixed(1)}%`} />
          <div className="resource-list resource-list--tight">
            <MetricLine label="总内存" value={bytesLabel(system?.host.memoryTotalBytes ?? 0)} />
            <MetricLine label="可用内存" value={bytesLabel(system?.host.memoryAvailableBytes ?? 0)} />
          </div>
        </div>

        <div className="admin-panel">
          <header className="panel-heading"><div><small>HOST DISK</small><h2>服务器磁盘</h2></div></header>
          <ResourceRing percent={diskUsed} label={`${diskUsed.toFixed(1)}%`} />
          <div className="resource-list resource-list--tight">
            <MetricLine label="总空间" value={bytesLabel(system?.host.diskTotalBytes ?? 0)} />
            <MetricLine label="可用空间" value={bytesLabel(system?.host.diskFreeBytes ?? 0)} />
          </div>
        </div>

        <div className="admin-panel">
          <header className="panel-heading"><div><small>RUNTIME</small><h2>运行环境</h2></div></header>
          <div className="resource-list">
            <MetricLine label="Go 版本" value={system?.runtime.goVersion || '—'} />
            <MetricLine label="CPU 核心" value={system?.runtime.numCpu ?? 0} />
            <MetricLine label="进程 CPU" value={`${(system?.runtime.processCpuPercent ?? 0).toFixed(1)}%`} />
            <MetricLine label="系统 Load 1m" value={(system?.host.load1 ?? 0).toFixed(2)} />
            <MetricLine
              label="Nginx 入口"
              value={system?.edge.nginxListening ? '监听正常' : '不可用'}
              tone={system?.edge.nginxListening ? 'good' : 'bad'}
            />
            <MetricLine label="GC 次数" value={system?.runtime.numGC ?? 0} />
          </div>
        </div>
      </section>

      <section className="monitor-grid">
        <div className="admin-panel">
          <header className="panel-heading">
            <div><small>BACKUP POLICY</small><h2>数据库备份</h2></div>
            <span className={`status-pill is-${system?.backup.status || 'unknown'}`}>
              {system?.backup.status || 'unknown'}
            </span>
          </header>
          <div className="backup-summary">
            <IconClock />
            <div>
              <strong>
                {system?.backup.lastSuccessAt
                  ? `最近成功 ${formatDate(system.backup.lastSuccessAt)}`
                  : '暂无成功备份记录'}
              </strong>
              <small>
                {system?.backup.filename || '—'} · {bytesLabel(system?.backup.sizeBytes ?? 0)} ·{' '}
                {(system?.backup.ageHours ?? 0).toFixed(1)} 小时前
              </small>
            </div>
          </div>
          {system?.backup.error ? <div className="backup-error">{system.backup.error}</div> : null}
        </div>

        <div className="admin-panel">
          <header className="panel-heading">
            <div><small>ALERT CENTER</small><h2>告警中心</h2></div>
            <span>{system?.alerts.length ?? 0} 条</span>
          </header>
          <div className="alert-list">
            {(system?.alerts ?? []).map((alert) => (
              <div className={`alert-row is-${alert.level}`} key={alert.code}>
                <span>{alert.level === 'critical' ? '紧急' : alert.level === 'warning' ? '提醒' : '信息'}</span>
                <div>
                  <strong>{alert.title}</strong>
                  <small>{alert.detail}</small>
                </div>
              </div>
            ))}
            {!system?.alerts.length ? <div className="admin-empty">当前没有系统告警</div> : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function MetricLine({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: 'good' | 'warn' | 'bad';
}) {
  return (
    <div className={`metric-line ${tone ? `is-${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ResourceLine({
  label,
  value,
  percent,
}: {
  label: string;
  value: string | number;
  percent: number;
}) {
  return (
    <div className="resource-line">
      <div><span>{label}</span><strong>{value}</strong></div>
      <i><b style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} /></i>
    </div>
  );
}

function ResourceRing({ percent, label }: { percent: number; label: string }) {
  const bounded = Math.min(100, Math.max(0, percent));
  return (
    <div
      className="resource-ring"
      style={{ background: `conic-gradient(#2f665b ${bounded}%, rgba(47,102,91,.1) ${bounded}% 100%)` }}
    >
      <span>{label}</span>
    </div>
  );
}

function percentUsed(free: number, total: number): number {
  if (!total) return 0;
  return ((total - free) / total) * 100;
}

function formatDuration(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days}天 ${hours}时`;
  if (hours) return `${hours}时 ${minutes}分`;
  return `${minutes}分`;
}
