import { useEffect, useState } from 'react';
import { Button, Input, Toast } from '@douyinfe/semi-ui';
import {
  IconHistory,
  IconRefresh,
  IconSearch,
  IconServer,
  IconUserGroup,
} from '@douyinfe/semi-icons';
import { adminApi, formatDate } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import type { AdminAuditEvent } from '../types';

const actionLabels: Record<string, string> = {
  'person.created': '新增人物',
  'person.updated': '更新人物',
  'member.joined': '成员加入',
  'member.registered': '成员注册',
  'family.archived': '家族归档',
  'billing.admin.adjusted': '调整家族会员',
  'billing.order.approved': '确认订单到账',
  'billing.order.refunded': '订单退款',
  'admin.subscription.adjusted': '运营调整套餐',
  'admin.order.approved': '运营确认订单',
  'admin.order.refunded': '运营订单退款',
  'admin.user.status_changed': '变更用户状态',
  'admin.user.sessions_revoked': '强制退出会话',
};

export default function AuditPage() {
  const { sessionToken, adminToken } = useAdminSession();
  const [events, setEvents] = useState<AdminAuditEvent[]>([]);
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async (showToast = false) => {
    setLoading(true);
    try {
      const result = await adminApi.audit(sessionToken, adminToken, {
        q: search.trim() || undefined,
        limit: 200,
      });
      setEvents(result.items);
      if (showToast) Toast.success('审计日志已刷新');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '审计日志加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // 审计页首屏加载，后续使用搜索和刷新。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = source ? events.filter((event) => event.source === source) : events;
  const adminEvents = events.filter((event) => event.source === 'admin').length;
  const businessEvents = events.filter((event) => event.source === 'business').length;
  const uniqueActors = new Set(events.map((event) => event.actorName)).size;

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="AUDIT TRAIL"
        title="审计日志"
        description="追踪家族业务操作与平台运营动作，审计数据只追加、不覆盖。"
        actions={
          <Button
            icon={<IconRefresh spin={loading} />}
            theme="light"
            loading={loading}
            onClick={() => void load(true)}
          >
            刷新
          </Button>
        }
      />

      <section className="metric-grid">
        <MetricCard
          icon={<IconHistory />}
          label="当前结果"
          value={events.length}
          hint="最多显示最近 200 条"
        />
        <MetricCard
          icon={<IconUserGroup />}
          label="家族业务事件"
          value={businessEvents}
          hint="人物、成员、审核与家族操作"
          tone="gold"
        />
        <MetricCard
          icon={<IconServer />}
          label="平台运营事件"
          value={adminEvents}
          hint="套餐、订单、用户安全操作"
          tone="clay"
        />
        <MetricCard
          icon={<IconUserGroup />}
          label="操作人"
          value={uniqueActors}
          hint="当前结果中的不同操作人"
          tone="slate"
        />
      </section>

      <section className="admin-panel">
        <header className="panel-heading panel-heading--filters">
          <div>
            <small>AUDIT EVENTS</small>
            <h2>操作记录</h2>
          </div>
          <div className="filter-row">
            <Input
              prefix={<IconSearch />}
              value={search}
              onChange={setSearch}
              onEnterPress={() => void load()}
              placeholder="动作、操作人、家族、ID 或详情"
              showClear
            />
            <select value={source} onChange={(event) => setSource(event.target.value)}>
              <option value="">全部来源</option>
              <option value="business">家族业务</option>
              <option value="admin">平台运营</option>
            </select>
            <Button onClick={() => void load()}>搜索</Button>
          </div>
        </header>

        <div className="audit-timeline">
          {filtered.map((event) => (
            <article className="audit-event" key={event.id}>
              <span className={`audit-event__marker is-${event.source}`} />
              <div className="audit-event__body">
                <div className="audit-event__head">
                  <span className={`source-badge is-${event.source}`}>
                    {event.source === 'admin' ? '平台运营' : '家族业务'}
                  </span>
                  <strong>{actionLabels[event.action] || event.action}</strong>
                  <time>{formatDate(event.createdAt)}</time>
                </div>
                <p>
                  {event.actorName}
                  {event.familyName ? ` · ${event.familyName}` : ' · 平台级操作'}
                  {event.ip ? ` · IP ${event.ip}` : ''}
                </p>
                {event.detail ? <pre>{summarizeDetail(event.detail)}</pre> : null}
                <footer>
                  <code>{event.entityType}:{event.entityId || '—'}</code>
                  {event.traceId ? <code>trace {event.traceId}</code> : null}
                </footer>
              </div>
            </article>
          ))}
          {!filtered.length ? <div className="admin-empty">没有匹配的审计记录</div> : null}
        </div>
      </section>
    </div>
  );
}

function summarizeDetail(detail: string): string {
  try {
    const parsed = JSON.parse(detail) as Record<string, unknown>;
    const entries = Object.entries(parsed)
      .filter(([, value]) => value !== null && value !== '')
      .slice(0, 6)
      .map(([key, value]) => `${key}: ${String(value)}`);
    return entries.join(' · ');
  } catch {
    return detail.slice(0, 260);
  }
}
