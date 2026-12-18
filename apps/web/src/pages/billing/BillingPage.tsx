import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Toast } from '@douyinfe/semi-ui';
import { IconRefresh, IconTickCircle } from '@douyinfe/semi-icons';

import { billingApi } from '@/api/billing';
import { PageHeader } from '@/components/PageHeader';
import { SectionCard } from '@/components/SectionCard';
import { ThemeNotice } from '@/components/ThemeNotice';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { refreshMe } from '@/store/authSlice';
import type {
  BillingOrder,
  BillingOverview,
  BillingPlan,
} from '@/types/api';
import { formatDate } from '@/utils/format';
import { toErrorMessage } from '@/utils/error';
import './BillingPage.scss';

const planRank: Record<string, number> = { free: 0, plus: 1, pro: 2 };

const orderStatus: Record<string, string> = {
  pending: '待支付',
  paid: '已支付',
  failed: '支付失败',
  cancelled: '已取消',
  refunded: '已退款',
};

const featureLabels: Record<string, string> = {
  bookDesign: '谱书设计与高清导出',
  treeExport: '族谱高清导出',
  relationNetwork: '人物关系网',
  branchAdmin: '家支管理员',
  migrationService: '家族数据迁移',
};

function money(cents: number, currency = 'CNY'): string {
  const symbol = currency === 'CNY' ? '¥' : `${currency} `;
  return `${symbol}${(cents / 100).toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
  })}`;
}

function bytesLabel(value: number): string {
  if (!value) return '0 MB';
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(value / 1024 ** 2))} MB`;
}

function usagePercent(value: number, limit: number): number {
  if (!limit) return 0;
  return Math.min(100, Math.round((value / limit) * 100));
}

export default function BillingPage() {
  useDocumentTitle('家族会员');
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const [searchParams] = useSearchParams();
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [payingPlan, setPayingPlan] = useState('');
  const [checkoutMessage, setCheckoutMessage] = useState('');

  const isOwner = auth.membership?.role === 'owner';
  const requestedFeature = searchParams.get('feature');

  const load = async (showError = true) => {
    setLoading(true);
    try {
      setOverview(await billingApi.overview());
    } catch (error) {
      if (showError) {
        Toast.error({ content: toErrorMessage(error, '会员信息加载失败') });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    if (searchParams.get('paid') === '1') {
      Toast.info({
        content: '支付结果返回中；若权益尚未更新，请稍后点击刷新。',
        duration: 4,
      });
    }
    // 家族切换时重新加载；URL 查询只用于展示支付返回提示。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.family?.id]);

  const plans = overview?.plans ?? [];
  const currentRank = planRank[overview?.plan.code ?? 'free'] ?? 0;
  const currentExpiry = overview?.subscription.expiresAt;

  const orderItems = useMemo(() => overview?.orders ?? [], [overview?.orders]);

  const handleCheckout = async (plan: BillingPlan) => {
    if (!isOwner) {
      Toast.warning('只有族长可以购买或续费家族会员。');
      return;
    }
    if (overview?.provider === 'mock') {
      const confirmed = window.confirm(
        `这是模拟支付，不会真实扣款。\n\n确认模拟购买「${plan.name}」${money(plan.priceCents, plan.currency)}？`,
      );
      if (!confirmed) return;
    }
    setPayingPlan(plan.code);
    setCheckoutMessage('');
    try {
      const result = await billingApi.checkout(plan.code);
      if (result.checkoutUrl) {
        Toast.info('正在跳转支付页面…');
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (result.status === 'paid') {
        Toast.success(`模拟支付成功，${plan.name}权益已生效`);
        await load(false);
        await dispatch(refreshMe()).unwrap();
      } else {
        setCheckoutMessage(result.instructions || '订单已创建，请按提示完成付款。');
        Toast.info('订单已创建');
        await load(false);
      }
    } catch (error) {
      Toast.error({ content: toErrorMessage(error, '创建支付订单失败') });
    } finally {
      setPayingPlan('');
    }
  };

  const providerText =
    overview?.provider === 'mock'
      ? '模拟支付'
      : overview?.provider === 'manual'
        ? '人工确认'
        : overview?.provider === 'external'
          ? '真实支付'
          : '支付未开放';

  return (
    <div className="app-page billing-page">
      <PageHeader
        eyebrow="FAMILY MEMBERSHIP"
        title="家族会员"
        description="一个家族购买一次，全家人共享权益；普通成员无需单独付费。"
        actions={
          <Button
            theme="light"
            icon={<IconRefresh />}
            loading={loading}
            onClick={() => void load()}
          >
            刷新
          </Button>
        }
      />

      {overview ? (
        <>
          {requestedFeature && !overview.entitlements[
            requestedFeature as keyof typeof overview.entitlements
          ] ? (
            <ThemeNotice tone="info" title="需要升级家谱会员">
              「{featureLabels[requestedFeature] ?? '该功能'}」需要家谱会员。升级后全家人立即共享权益。
            </ThemeNotice>
          ) : null}
          <section className="billing-hero">
            <div className="billing-hero__copy">
              <span>当前家族套餐</span>
              <h2>{overview.plan.name}</h2>
              <p>{overview.plan.tagline}</p>
              <div className="billing-hero__meta">
                <span>{providerText}</span>
                {currentExpiry ? (
                  <span>有效期至 {formatDate(currentExpiry, 'YYYY.MM.DD')}</span>
                ) : (
                  <span>永久基础权益</span>
                )}
                <span>{isOwner ? '族长可管理套餐' : '仅族长可购买'}</span>
              </div>
            </div>
            <div className="billing-hero__seal" aria-hidden>
              <span>{auth.family?.surname?.[0] ?? '家'}</span>
              <small>{overview.plan.name}</small>
            </div>
          </section>

          {overview.mockPayment ? (
            <ThemeNotice tone="warning" title="当前为模拟支付">
              当前为模拟支付环境，点击购买不会产生真实扣款，但会真实更新本家族会员权益，便于完整测试。
            </ThemeNotice>
          ) : overview.manualPayment ? (
            <ThemeNotice tone="info" title="人工确认收款">
              当前为人工确认收款模式；订单创建后需由平台管理员确认到账。
            </ThemeNotice>
          ) : null}

          {checkoutMessage ? (
            <ThemeNotice tone="success">{checkoutMessage}</ThemeNotice>
          ) : null}

          <div className="billing-plan-grid">
            {plans.map((plan) => {
              const rank = planRank[plan.code] ?? 0;
              const isCurrent = plan.code === overview.plan.code;
              const included = rank < currentRank;
              return (
                <article
                  key={plan.code}
                  className={`billing-plan ${plan.recommended ? 'is-recommended' : ''} ${
                    isCurrent ? 'is-current' : ''
                  }`}
                >
                  {plan.recommended ? <em>推荐</em> : null}
                  <header>
                    <span>{plan.name}</span>
                    <h3>
                      {plan.priceCents ? money(plan.priceCents, plan.currency) : '免费'}
                      {plan.priceCents ? <small>/ {plan.billingMonths / 12} 年</small> : null}
                    </h3>
                    <p>{plan.tagline}</p>
                  </header>

                  <div className="billing-plan__limits">
                    <div>
                      <strong>{plan.peopleLimit.toLocaleString('zh-CN')}</strong>
                      <span>人物上限</span>
                    </div>
                    <div>
                      <strong>{plan.storageGB} GB</strong>
                      <span>私密存储</span>
                    </div>
                    <div>
                      <strong>{plan.memberLimit}</strong>
                      <span>家族成员</span>
                    </div>
                  </div>

                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <IconTickCircle />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  {plan.code === 'free' ? (
                    <Button theme="light" disabled block>
                      {isCurrent ? '当前套餐' : '基础权益'}
                    </Button>
                  ) : (
                    <Button
                      theme={plan.recommended ? 'solid' : 'light'}
                      type={plan.recommended ? 'primary' : 'tertiary'}
                      block
                      disabled={
                        !isOwner ||
                        included ||
                        overview.provider === 'disabled' ||
                        Boolean(payingPlan)
                      }
                      loading={payingPlan === plan.code}
                      onClick={() => void handleCheckout(plan)}
                    >
                      {included
                        ? '当前更高套餐已包含'
                        : isCurrent
                          ? '续费一年'
                          : overview.provider === 'disabled'
                            ? '支付暂未开放'
                            : !isOwner
                              ? '仅族长可购买'
                              : overview.provider === 'mock'
                                ? `模拟支付 ${money(plan.priceCents, plan.currency)}`
                                : `购买 ${money(plan.priceCents, plan.currency)}`}
                    </Button>
                  )}
                </article>
              );
            })}
          </div>

          <div className="billing-lower">
            <SectionCard eyebrow="USAGE" title="当前用量">
              <div className="billing-usage">
                <UsageRow
                  label="人物档案"
                  value={`${overview.usage.people} / ${overview.plan.peopleLimit.toLocaleString('zh-CN')}`}
                  percent={usagePercent(overview.usage.people, overview.plan.peopleLimit)}
                />
                <UsageRow
                  label="家族成员"
                  value={`${overview.usage.members} / ${overview.plan.memberLimit}`}
                  percent={usagePercent(overview.usage.members, overview.plan.memberLimit)}
                />
                <UsageRow
                  label="影像存储"
                  value={`${bytesLabel(overview.usage.storageBytes)} / ${overview.plan.storageGB} GB`}
                  percent={usagePercent(
                    overview.usage.storageBytes,
                    overview.plan.storageGB * 1024 ** 3,
                  )}
                />
                <div className="billing-usage__foot">
                  <span>家支数量</span>
                  <strong>{overview.usage.branches}</strong>
                </div>
              </div>
            </SectionCard>

            <SectionCard eyebrow="ORDERS" title="最近订单">
              {orderItems.length ? (
                <div className="billing-orders">
                  {orderItems.map((order) => (
                    <OrderRow key={order.id} order={order} plans={plans} />
                  ))}
                </div>
              ) : (
                <div className="billing-orders__empty">
                  暂无订单。购买或续费后会在这里保留记录。
                </div>
              )}
            </SectionCard>
          </div>
        </>
      ) : (
        <div className="billing-loading">
          {loading ? '正在读取家族会员信息…' : '会员信息暂时无法读取'}
        </div>
      )}
    </div>
  );
}

function UsageRow({
  label,
  value,
  percent,
}: {
  label: string;
  value: string;
  percent: number;
}) {
  return (
    <div className="billing-usage__row">
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="billing-usage__bar">
        <i style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function OrderRow({
  order,
  plans,
}: {
  order: BillingOrder;
  plans: BillingPlan[];
}) {
  const planName = plans.find((plan) => plan.code === order.planCode)?.name ?? order.planCode;
  return (
    <div className="billing-order-row">
      <span className={`billing-order-row__status is-${order.status}`}>
        {orderStatus[order.status] ?? order.status}
      </span>
      <div>
        <strong>{planName}</strong>
        <small>
          {money(order.amountCents, order.currency)} ·{' '}
          {formatDate(order.paidAt || order.createdAt, 'YYYY.MM.DD HH:mm')}
        </small>
      </div>
      <code>{order.id.slice(0, 8)}</code>
    </div>
  );
}
