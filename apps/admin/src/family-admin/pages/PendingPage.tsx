import { useEffect, useState } from 'react';
import { Button, Toast } from '@douyinfe/semi-ui';
import {
  IconClock,
  IconCreditCard,
  IconHistory,
  IconLayers,
  IconRefresh,
} from '@douyinfe/semi-icons';
import { Link } from 'react-router-dom';
import { adminApi, formatDate } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import type { AdminPendingItem } from '../types';

const kindLabels: Record<string, string> = {
  edit_request: '资料与关系申请',
  binding_request: '人物绑定申请',
  family_merge: '家族合并申请',
  billing_order: '会员订单',
};

export default function PendingPage() {
  const { sessionToken, adminToken } = useAdminSession();
  const [items, setItems] = useState<AdminPendingItem[]>([]);
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async (showToast = false) => {
    setLoading(true);
    try {
      const result = await adminApi.pending(sessionToken, adminToken, 200);
      setItems(result.items);
      if (showToast) Toast.success('待办数据已刷新');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '待办数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // 待办页首屏加载，后续手动刷新。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = kind ? items.filter((item) => item.kind === kind) : items;
  const count = (value: string) => items.filter((item) => item.kind === value).length;

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="OPERATIONS QUEUE"
        title="待办审核"
        description="集中查看各家族等待族长处理、以及平台需要确认的事项。"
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
          label="资料与关系申请"
          value={count('edit_request')}
          hint="等待家族管理员审核"
        />
        <MetricCard
          icon={<IconLayers />}
          label="人物绑定"
          value={count('binding_request')}
          hint="等待确认账号与人物关系"
          tone="gold"
        />
        <MetricCard
          icon={<IconHistory />}
          label="家族合并"
          value={count('family_merge')}
          hint="等待目标家族确认"
          tone="slate"
        />
        <MetricCard
          icon={<IconCreditCard />}
          label="待确认订单"
          value={count('billing_order')}
          hint="可由运营后台人工确认"
          tone="clay"
        />
      </section>

      <section className="admin-panel">
        <header className="panel-heading panel-heading--filters">
          <div>
            <small>PENDING WORK</small>
            <h2>待办列表</h2>
          </div>
          <div className="filter-row">
            <select value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="">全部类型</option>
              <option value="edit_request">资料与关系申请</option>
              <option value="binding_request">人物绑定申请</option>
              <option value="family_merge">家族合并申请</option>
              <option value="billing_order">会员订单</option>
            </select>
          </div>
        </header>

        <div className="pending-cards">
          {filtered.map((item) => (
            <article className="pending-card" key={`${item.kind}-${item.id}`}>
              <div className="pending-card__head">
                <span>{kindLabels[item.kind] || item.kind}</span>
                <em>{formatDate(item.createdAt)}</em>
              </div>
              <h3>{item.title}</h3>
              <p>{item.familyName} · 提交人 {item.requester || '未知'}</p>
              <footer>
                <code>{item.id.slice(0, 10)}</code>
                {item.kind === 'billing_order' ? (
                  <Link to="/orders">前往订单处理</Link>
                ) : (
                  <Link to={`/families?family=${encodeURIComponent(item.familyId)}`}>
                    查看家族
                  </Link>
                )}
              </footer>
            </article>
          ))}
          {!filtered.length ? (
            <div className="admin-empty pending-empty">
              <IconClock />
              当前没有待处理事项
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
