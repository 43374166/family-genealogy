import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Toast } from '@douyinfe/semi-ui';
import {
  IconClock,
  IconCreditCard,
  IconMoneyExchangeStroked,
  IconRefresh,
  IconSearch,
} from '@douyinfe/semi-icons';
import { adminApi, formatDate, money } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import type {
  AdminDashboard,
  BillingAdminOrder,
  BillingAdminOverview,
} from '../types';

const orderLabels: Record<string, string> = {
  pending: '待确认',
  paid: '已支付',
  failed: '支付失败',
  cancelled: '已取消',
  refunded: '已退款',
};

export default function OrdersPage() {
  const { sessionToken, adminToken } = useAdminSession();
  const [overview, setOverview] = useState<BillingAdminOverview | null>(null);
  const [orders, setOrders] = useState<BillingAdminOrder[]>([]);
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');

  const planNames = useMemo(
    () => new Map((overview?.plans ?? []).map((plan) => [plan.code, plan.name])),
    [overview?.plans],
  );

  const load = async (showToast = false) => {
    setLoading(true);
    try {
      const [nextOverview, nextOrders, nextDashboard] = await Promise.all([
        adminApi.overview(sessionToken, adminToken),
        adminApi.orders(sessionToken, adminToken, {
          q: search.trim() || undefined,
          status: status || undefined,
          limit: 200,
        }),
        adminApi.dashboard(sessionToken, adminToken),
      ]);
      setOverview(nextOverview);
      setOrders(nextOrders.items);
      setDashboard(nextDashboard);
      if (showToast) Toast.success('订单数据已刷新');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '订单数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // 订单页首屏加载，后续使用筛选按钮。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const approve = async (order: BillingAdminOrder) => {
    if (!window.confirm(`确认订单 ${order.id.slice(0, 10)} 已到账？确认后立即开通会员。`)) {
      return;
    }
    setWorking(order.id);
    try {
      await adminApi.approveOrder(sessionToken, adminToken, order.id, '运营后台人工确认到账');
      Toast.success('订单已确认，会员权益已生效');
      await load();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '订单确认失败');
    } finally {
      setWorking('');
    }
  };

  const refund = async (order: BillingAdminOrder) => {
    const note = window.prompt('请填写退款原因。退款会撤销该订单对应的会员权益。');
    if (!note?.trim()) return;
    setWorking(order.id);
    try {
      await adminApi.refundOrder(sessionToken, adminToken, order.id, note.trim());
      Toast.success('退款已记录，对应权益已同步撤销');
      await load();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '退款操作失败');
    } finally {
      setWorking('');
    }
  };

  const pending = orders.filter((order) => order.status === 'pending').length;
  const paid = orders.filter((order) => order.status === 'paid');
  const revenue = paid.reduce((sum, order) => sum + order.amountCents, 0);

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="PAYMENT OPERATIONS"
        title="订单支付"
        description="统一处理模拟支付、真实支付回调、线下到账确认和退款。"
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
          icon={<IconCreditCard />}
          label="当前结果"
          value={orders.length}
          hint={`${paid.length} 笔已支付有效订单`}
        />
        <MetricCard
          icon={<IconClock />}
          label="待确认订单"
          value={pending}
          hint="需要人工核对到账状态"
          tone="gold"
        />
        <MetricCard
          icon={<IconMoneyExchangeStroked />}
          label="当前结果金额"
          value={money(revenue)}
          hint="不含已退款订单"
          tone="clay"
        />
        <MetricCard
          icon={<IconMoneyExchangeStroked />}
          label="本月收入"
          value={money(dashboard?.stats.monthlyRevenueCents ?? 0)}
          hint={`累计 ${money(dashboard?.stats.revenueCents ?? 0)}`}
          tone="slate"
        />
      </section>

      <section className="admin-panel">
        <header className="panel-heading panel-heading--filters">
          <div>
            <small>PAYMENT ORDERS</small>
            <h2>订单列表</h2>
          </div>
          <div className="filter-row">
            <Input
              prefix={<IconSearch />}
              value={search}
              onChange={setSearch}
              onEnterPress={() => void load()}
              placeholder="订单号、家族或购买人"
              showClear
            />
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">全部状态</option>
              <option value="pending">待确认</option>
              <option value="paid">已支付</option>
              <option value="failed">失败</option>
              <option value="refunded">已退款</option>
              <option value="cancelled">已取消</option>
            </select>
            <Button onClick={() => void load()}>筛选</Button>
          </div>
        </header>

        <div className="admin-table-wrap">
          <table className="admin-table admin-table--wide">
            <thead>
              <tr>
                <th>订单</th>
                <th>家族</th>
                <th>套餐</th>
                <th>金额</th>
                <th>状态</th>
                <th>购买人</th>
                <th>时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{order.id.slice(0, 10)}</strong>
                    <small>{order.provider}</small>
                  </td>
                  <td><strong>{order.familyName}</strong><small>{order.familyId.slice(0, 8)}</small></td>
                  <td>{planNames.get(order.planCode) || order.planCode}</td>
                  <td><strong>{money(order.amountCents)}</strong></td>
                  <td>
                    <span className={`order-status is-${order.status}`}>
                      {orderLabels[order.status] || order.status}
                    </span>
                  </td>
                  <td>{order.createdByName}</td>
                  <td>{formatDate(order.paidAt || order.createdAt)}</td>
                  <td>
                    <div className="table-actions">
                      {order.status === 'pending' ? (
                        <Button
                          size="small"
                          theme="solid"
                          type="primary"
                          loading={working === order.id}
                          onClick={() => void approve(order)}
                        >
                          确认到账
                        </Button>
                      ) : null}
                      {order.status === 'paid' ? (
                        <Button
                          size="small"
                          theme="borderless"
                          type="danger"
                          loading={working === order.id}
                          onClick={() => void refund(order)}
                        >
                          退款
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {!orders.length ? (
                <tr><td colSpan={8} className="admin-empty">没有匹配的订单</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
