import { useEffect, useState } from 'react';
import { Button, Toast } from '@douyinfe/semi-ui';
import {
  IconAlertTriangle,
  IconBranch,
  IconClock,
  IconLayers,
  IconMoneyExchangeStroked,
  IconRefresh,
  IconTickCircle,
  IconUserGroup,
} from '@douyinfe/semi-icons';
import { Link } from 'react-router-dom';
import { adminApi, bytesLabel, formatDate, money } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { MiniBarChart } from '../components/MiniBarChart';
import { PageHeader } from '../components/PageHeader';
import type { AdminDashboard } from '../types';

export default function DashboardPage() {
  const { sessionToken, adminToken } = useAdminSession();
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (showError = true) => {
    setLoading(true);
    try {
      setDashboard(await adminApi.dashboard(sessionToken, adminToken));
    } catch (error) {
      if (showError) {
        Toast.error(error instanceof Error ? error.message : '运营总览加载失败');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
    const timer = window.setInterval(() => void load(false), 30_000);
    return () => window.clearInterval(timer);
    // 运营会话在页面生命周期内保持不变。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = dashboard?.stats;
  const pendingTotal =
    (stats?.pendingEditRequests ?? 0) +
    (stats?.pendingBindings ?? 0) +
    (stats?.pendingMerges ?? 0) +
    (stats?.pendingOrders ?? 0);
  const alerts = dashboard?.alerts ?? [];
  const criticalCount = alerts.filter((item) => item.level === 'critical').length;

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="OPERATIONS OVERVIEW"
        title="运营总览"
        description="家族、用户、内容、收入与系统异常的统一运营视图。"
        actions={
          <Button
            icon={<IconRefresh spin={loading} />}
            theme="light"
            loading={loading}
            onClick={() => void load()}
          >
            刷新
          </Button>
        }
      />

      <section className={`overview-banner ${criticalCount ? 'has-critical' : ''}`}>
        <div>
          <span>
            {criticalCount ? <IconAlertTriangle /> : <IconTickCircle />}
            {criticalCount ? `${criticalCount} 项紧急告警` : '平台运行正常'}
          </span>
          <h2>
            {stats?.familiesActive ?? 0} 个家族正在使用，
            {stats?.sessionsActive ?? 0} 个有效会话
          </h2>
          <p>
            数据生成于 {formatDate(dashboard?.generatedAt)} · 每 30 秒自动刷新
          </p>
        </div>
        <Link to="/system">查看系统监控</Link>
      </section>

      <section className="metric-grid">
        <MetricCard
          icon={<IconUserGroup />}
          label="活跃用户"
          value={`${stats?.usersActive ?? 0} / ${stats?.usersTotal ?? 0}`}
          hint={`今日新增 ${stats?.usersNewToday ?? 0} 个账号`}
          tone="jade"
        />
        <MetricCard
          icon={<IconBranch />}
          label="活跃家族"
          value={`${stats?.familiesActive ?? 0} / ${stats?.familiesTotal ?? 0}`}
          hint={`今日新增 ${stats?.familiesNewToday ?? 0} 个家族`}
          tone="gold"
        />
        <MetricCard
          icon={<IconLayers />}
          label="内容资产"
          value={stats?.personsTotal ?? 0}
          hint={`${stats?.storiesTotal ?? 0} 个故事 · ${stats?.photosTotal ?? 0} 张照片 · ${bytesLabel(stats?.storageBytes ?? 0)}`}
          tone="slate"
        />
        <MetricCard
          icon={<IconMoneyExchangeStroked />}
          label="本月收入"
          value={money(stats?.monthlyRevenueCents ?? 0)}
          hint={`累计 ${money(stats?.revenueCents ?? 0)} · ${stats?.ordersPaid ?? 0} 笔有效订单`}
          tone="clay"
        />
      </section>

      <section className="dashboard-grid">
        <div className="admin-panel dashboard-trends">
          <header className="panel-heading">
            <div>
              <small>14 DAY ACTIVITY</small>
              <h2>运营趋势</h2>
            </div>
            <span>新增账号、家族与人物</span>
          </header>
          <div className="trend-block">
            <div>
              <span>新增账号</span>
              <strong>
                {(dashboard?.trends ?? []).reduce((sum, point) => sum + point.users, 0)}
              </strong>
            </div>
            <MiniBarChart
              labels={(dashboard?.trends ?? []).map((point) => point.date)}
              values={(dashboard?.trends ?? []).map((point) => point.users)}
            />
          </div>
          <div className="trend-block">
            <div>
              <span>新增家族</span>
              <strong>
                {(dashboard?.trends ?? []).reduce((sum, point) => sum + point.families, 0)}
              </strong>
            </div>
            <MiniBarChart
              labels={(dashboard?.trends ?? []).map((point) => point.date)}
              values={(dashboard?.trends ?? []).map((point) => point.families)}
              color="gold"
            />
          </div>
          <div className="trend-block">
            <div>
              <span>新增人物</span>
              <strong>
                {(dashboard?.trends ?? []).reduce((sum, point) => sum + point.persons, 0)}
              </strong>
            </div>
            <MiniBarChart
              labels={(dashboard?.trends ?? []).map((point) => point.date)}
              values={(dashboard?.trends ?? []).map((point) => point.persons)}
              color="clay"
            />
          </div>
        </div>

        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>ATTENTION REQUIRED</small>
              <h2>待处理事项</h2>
            </div>
            <Link to="/pending">全部待办</Link>
          </header>
          <div className="pending-summary">
            <PendingRow label="资料与关系申请" value={stats?.pendingEditRequests ?? 0} />
            <PendingRow label="人物绑定申请" value={stats?.pendingBindings ?? 0} />
            <PendingRow label="家族合并申请" value={stats?.pendingMerges ?? 0} />
            <PendingRow label="待确认订单" value={stats?.pendingOrders ?? 0} />
          </div>
          <div className="pending-total">
            <IconClock />
            <span>{pendingTotal} 项等待处理</span>
          </div>
        </div>
      </section>

      <section className="dashboard-grid dashboard-grid--balanced">
        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>MEMBERSHIP MIX</small>
              <h2>套餐分布</h2>
            </div>
          </header>
          <div className="plan-share">
            {(dashboard?.planDistribution ?? []).map((plan) => {
              const total = Math.max(
                1,
                (dashboard?.planDistribution ?? []).reduce(
                  (sum, item) => sum + item.families,
                  0,
                ),
              );
              return (
                <div key={plan.planCode}>
                  <span className={`plan-pill is-${plan.planCode}`}>
                    {planName(plan.planCode)}
                  </span>
                  <div><i style={{ width: `${(plan.families / total) * 100}%` }} /></div>
                  <strong>{plan.families}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>ACTIVE ALERTS</small>
              <h2>运营告警</h2>
            </div>
            <Link to="/system">监控详情</Link>
          </header>
          <div className="alert-list alert-list--compact">
            {alerts.slice(0, 5).map((alert) => (
              <div className={`alert-row is-${alert.level}`} key={alert.code}>
                <span>{alert.level === 'critical' ? '紧急' : '提醒'}</span>
                <div>
                  <strong>{alert.title}</strong>
                  <small>{alert.detail}</small>
                </div>
              </div>
            ))}
            {!alerts.length ? <div className="admin-empty">当前没有需要关注的告警</div> : null}
          </div>
        </div>
      </section>

      <section className="dashboard-grid dashboard-grid--balanced">
        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>NEW ACCOUNTS</small>
              <h2>最近用户</h2>
            </div>
            <Link to="/users">用户管理</Link>
          </header>
          <div className="compact-list">
            {(dashboard?.recentUsers ?? []).map((user) => (
              <div className="compact-list__row" key={user.id}>
                <span className="compact-list__avatar">{user.displayName.slice(-1)}</span>
                <div>
                  <strong>{user.displayName}</strong>
                  <small>@{user.loginName} · {user.familyName || '未加入家族'}</small>
                </div>
                <em>{user.activeSessions} 会话</em>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-panel">
          <header className="panel-heading">
            <div>
              <small>RECENT AUDIT</small>
              <h2>最新操作</h2>
            </div>
            <Link to="/audit">审计日志</Link>
          </header>
          <div className="compact-list">
            {(dashboard?.recentAuditEvents ?? []).map((event) => (
              <div className="compact-list__row" key={event.id}>
                <span className={`source-dot is-${event.source}`} />
                <div>
                  <strong>{event.action}</strong>
                  <small>{event.actorName} · {event.familyName || '平台操作'} · {formatDate(event.createdAt)}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function PendingRow({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function planName(code: string): string {
  if (code === 'plus') return '家谱会员';
  if (code === 'pro') return '宗族版';
  return '私藏版';
}
