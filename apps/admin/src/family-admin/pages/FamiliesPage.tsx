import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Modal, Toast } from '@douyinfe/semi-ui';
import {
  IconBranch,
  IconLayers,
  IconMoneyExchangeStroked,
  IconRefresh,
  IconSearch,
  IconUserGroup,
} from '@douyinfe/semi-icons';
import { adminApi, bytesLabel, formatDate, money } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import type { BillingAdminFamily, BillingAdminOverview } from '../types';

export default function FamiliesPage() {
  const { sessionToken, adminToken } = useAdminSession();
  const [overview, setOverview] = useState<BillingAdminOverview | null>(null);
  const [families, setFamilies] = useState<BillingAdminFamily[]>([]);
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState('');
  const [loading, setLoading] = useState(true);
  const [adjusting, setAdjusting] = useState<BillingAdminFamily | null>(null);
  const [adjustPlan, setAdjustPlan] = useState('plus');
  const [adjustExpiry, setAdjustExpiry] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [saving, setSaving] = useState(false);

  const planNames = useMemo(
    () => new Map((overview?.plans ?? []).map((item) => [item.code, item.name])),
    [overview?.plans],
  );
  const recommendedPlan = useMemo(
    () => overview?.plans.find((item) => item.recommended) ?? overview?.plans[1] ?? null,
    [overview?.plans],
  );

  const load = async (showToast = false) => {
    setLoading(true);
    try {
      const [nextOverview, nextFamilies] = await Promise.all([
        adminApi.overview(sessionToken, adminToken),
        adminApi.families(sessionToken, adminToken, {
          q: search.trim() || undefined,
          plan: plan || undefined,
          limit: 200,
        }),
      ]);
      setOverview(nextOverview);
      setFamilies(nextFamilies.items);
      if (showToast) Toast.success('家族数据已刷新');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '家族数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // 家族页只在首次进入时加载，后续由筛选按钮刷新。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unpaid = families.filter((family) => family.planCode === 'free').length;
  const totalPeople = families.reduce((sum, family) => sum + family.people, 0);
  const totalStorage = families.reduce((sum, family) => sum + family.storageBytes, 0);

  const openAdjustment = (family: BillingAdminFamily) => {
    const fallback = new Date();
    fallback.setFullYear(fallback.getFullYear() + 1);
    setAdjusting(family);
    setAdjustPlan(family.planCode === 'free' ? 'plus' : family.planCode);
    setAdjustExpiry(
      family.expiresAt
        ? new Date(family.expiresAt).toISOString().slice(0, 10)
        : fallback.toISOString().slice(0, 10),
    );
    setAdjustNote('');
  };

  const saveAdjustment = async () => {
    if (!adjusting) return;
    setSaving(true);
    try {
      await adminApi.adjustSubscription(sessionToken, adminToken, adjusting.id, {
        planCode: adjustPlan,
        status: 'active',
        expiresAt:
          adjustPlan === 'free'
            ? undefined
            : new Date(`${adjustExpiry}T23:59:59`).toISOString(),
        note: adjustNote.trim(),
      });
      Toast.success('家族会员权益已更新');
      setAdjusting(null);
      await load();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '权益调整失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="FAMILY MANAGEMENT"
        title="家族管理"
        description="查看每个家族的所有者、会员、内容资产、活跃度和套餐状态。"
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
          icon={<IconBranch />}
          label="当前结果"
          value={families.length}
          hint={`其中 ${unpaid} 个使用私藏版`}
        />
        <MetricCard
          icon={<IconUserGroup />}
          label="人物档案"
          value={totalPeople}
          hint="当前筛选家族内的人物总数"
          tone="gold"
        />
        <MetricCard
          icon={<IconLayers />}
          label="影像存储"
          value={bytesLabel(totalStorage)}
          hint="私有 OBS 元数据统计"
          tone="slate"
        />
        <MetricCard
          icon={<IconMoneyExchangeStroked />}
          label="会员价格"
          value={money(recommendedPlan?.priceCents ?? 0)}
          hint={`当前推荐套餐：${recommendedPlan?.name ?? '—'}`}
          tone="clay"
        />
      </section>

      <section className="admin-panel">
        <header className="panel-heading panel-heading--filters">
          <div>
            <small>FAMILY DIRECTORY</small>
            <h2>家族列表</h2>
          </div>
          <div className="filter-row">
            <Input
              prefix={<IconSearch />}
              value={search}
              onChange={setSearch}
              onEnterPress={() => void load()}
              placeholder="家族名称、姓氏、所有者和 ID"
              showClear
            />
            <select value={plan} onChange={(event) => setPlan(event.target.value)}>
              <option value="">全部套餐</option>
              <option value="free">私藏版</option>
              <option value="plus">家谱会员</option>
              <option value="pro">宗族版</option>
            </select>
            <Button onClick={() => void load()}>筛选</Button>
          </div>
        </header>

        <div className="admin-table-wrap">
          <table className="admin-table admin-table--wide">
            <thead>
              <tr>
                <th>家族</th>
                <th>所有者</th>
                <th>会员套餐</th>
                <th>人物 / 成员</th>
                <th>内容资产</th>
                <th>最后活跃</th>
                <th>到期时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {families.map((family) => (
                <tr key={family.id}>
                  <td>
                    <strong>{family.name}</strong>
                    <small>{family.surname}氏 · {family.id.slice(0, 8)}</small>
                  </td>
                  <td>
                    <strong>{family.ownerName || '未找到族长'}</strong>
                    <small>{family.ownerLogin ? `@${family.ownerLogin}` : '—'}</small>
                  </td>
                  <td>
                    <span className={`plan-pill is-${family.planCode}`}>
                      {planNames.get(family.planCode) || planName(family.planCode)}
                    </span>
                    <small>{family.subscriptionStatus}</small>
                  </td>
                  <td>
                    <strong>{family.people} / {family.members}</strong>
                    <small>人物 / 账号</small>
                  </td>
                  <td>
                    <strong>{family.stories} 故事 · {family.photos} 照片</strong>
                    <small>{bytesLabel(family.storageBytes)}</small>
                  </td>
                  <td>{formatDate(family.lastActivityAt, '暂无活动')}</td>
                  <td>{family.expiresAt ? formatDate(family.expiresAt) : '永久'}</td>
                  <td>
                    <Button theme="borderless" onClick={() => openAdjustment(family)}>
                      调整会员
                    </Button>
                  </td>
                </tr>
              ))}
              {!families.length ? (
                <tr><td colSpan={8} className="admin-empty">没有匹配的家族</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        visible={Boolean(adjusting)}
        title={`调整「${adjusting?.name || ''}」会员权益`}
        okText="保存权益"
        cancelText="取消"
        confirmLoading={saving}
        onCancel={() => setAdjusting(null)}
        onOk={() => void saveAdjustment()}
      >
        <div className="adjust-form">
          <label>
            <span>会员套餐</span>
            <select value={adjustPlan} onChange={(event) => setAdjustPlan(event.target.value)}>
              {(overview?.plans ?? []).map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} · {item.priceCents ? money(item.priceCents) : '免费'}
                </option>
              ))}
            </select>
          </label>
          {adjustPlan !== 'free' ? (
            <label>
              <span>有效期至</span>
              <input
                type="date"
                value={adjustExpiry}
                onChange={(event) => setAdjustExpiry(event.target.value)}
              />
            </label>
          ) : null}
          <label>
            <span>运营备注</span>
            <Input
              value={adjustNote}
              onChange={setAdjustNote}
              maxLength={500}
              placeholder="线下转账、活动赠送、工单号"
            />
          </label>
          <p>调整会覆盖当前套餐，并进入平台运营审计日志。</p>
        </div>
      </Modal>
    </div>
  );
}

function planName(code: string): string {
  if (code === 'plus') return '家谱会员';
  if (code === 'pro') return '宗族版';
  return '私藏版';
}
