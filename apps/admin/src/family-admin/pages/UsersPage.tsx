import { useEffect, useState } from 'react';
import { Button, Input, Toast } from '@douyinfe/semi-ui';
import {
  IconAlertTriangle,
  IconLock,
  IconRefresh,
  IconSearch,
  IconUser,
  IconUserGroup,
} from '@douyinfe/semi-icons';
import { adminApi, formatDate } from '../api';
import { useAdminSession } from '../admin-context';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import type { AdminUser } from '../types';

export default function UsersPage() {
  const { sessionToken, adminToken, account } = useAdminSession();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');

  const load = async (showToast = false) => {
    setLoading(true);
    try {
      const result = await adminApi.users(sessionToken, adminToken, {
        q: search.trim() || undefined,
        status: status || undefined,
        limit: 200,
      });
      setUsers(result.items);
      if (showToast) Toast.success('用户数据已刷新');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '用户数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // 用户列表首屏加载，后续使用筛选按钮。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleStatus = async (user: AdminUser) => {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    const text = nextStatus === 'disabled' ? '停用并退出所有会话' : '恢复账号';
    if (!window.confirm(`确认${text}：${user.displayName}（@${user.loginName}）？`)) return;
    setWorking(user.id);
    try {
      await adminApi.updateUserStatus(sessionToken, adminToken, user.id, nextStatus);
      Toast.success(nextStatus === 'disabled' ? '账号已停用' : '账号已恢复');
      await load();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '账号状态更新失败');
    } finally {
      setWorking('');
    }
  };

  const revokeSessions = async (user: AdminUser) => {
    if (!window.confirm(`确认强制退出「${user.displayName}」的所有登录会话？`)) return;
    setWorking(user.id);
    try {
      const result = await adminApi.revokeUserSessions(sessionToken, adminToken, user.id);
      Toast.success(`已注销 ${result.revoked} 个会话`);
      await load();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '会话注销失败');
    } finally {
      setWorking('');
    }
  };

  const active = users.filter((user) => user.status === 'active').length;
  const disabled = users.filter((user) => user.status === 'disabled').length;
  const locked = users.filter(
    (user) => user.lockedUntil && new Date(user.lockedUntil) > new Date(),
  ).length;
  const sessions = users.reduce((sum, user) => sum + user.activeSessions, 0);

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="USER SECURITY"
        title="用户账号"
        description="监控注册账号、登录会话、失败登录与停用状态，并执行安全处置。"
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
          icon={<IconUserGroup />}
          label="当前结果"
          value={users.length}
          hint={`${active} 个正常 · ${disabled} 个停用`}
        />
        <MetricCard
          icon={<IconUser />}
          label="有效会话"
          value={sessions}
          hint="当前筛选账号的在线会话数"
          tone="gold"
        />
        <MetricCard
          icon={<IconAlertTriangle />}
          label="异常登录"
          value={users.filter((user) => user.failedLoginAttempts > 0).length}
          hint="存在失败密码尝试的账号"
          tone="clay"
        />
        <MetricCard
          icon={<IconLock />}
          label="登录锁定"
          value={locked}
          hint="当前仍处于临时锁定状态"
          tone="slate"
        />
      </section>

      <section className="admin-panel">
        <header className="panel-heading panel-heading--filters">
          <div>
            <small>ACCOUNT DIRECTORY</small>
            <h2>账号列表</h2>
          </div>
          <div className="filter-row">
            <Input
              prefix={<IconSearch />}
              value={search}
              onChange={setSearch}
              onEnterPress={() => void load()}
              placeholder="登录名、昵称、手机号或用户 ID"
              showClear
            />
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">全部状态</option>
              <option value="active">正常</option>
              <option value="disabled">已停用</option>
              <option value="pending">待激活</option>
            </select>
            <Button onClick={() => void load()}>筛选</Button>
          </div>
        </header>

        <div className="admin-table-wrap">
          <table className="admin-table admin-table--wide">
            <thead>
              <tr>
                <th>用户</th>
                <th>状态</th>
                <th>所属家族</th>
                <th>登录安全</th>
                <th>会话</th>
                <th>最近登录</th>
                <th>注册时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.displayName}</strong>
                    <small>@{user.loginName}{user.phoneMasked ? ` · ${user.phoneMasked}` : ''}</small>
                  </td>
                  <td>
                    <span className={`status-pill is-${user.status}`}>{statusLabel(user.status)}</span>
                    {user.lockedUntil ? <small>锁定至 {formatDate(user.lockedUntil)}</small> : null}
                  </td>
                  <td>
                    <strong>{user.familyName || '未加入家族'}</strong>
                    <small>{roleLabel(user.familyRole)}</small>
                  </td>
                  <td>
                    <strong>{user.failedLoginAttempts} 次失败</strong>
                    <small>{user.lockedUntil ? '存在登录锁定' : '登录状态正常'}</small>
                  </td>
                  <td>{user.activeSessions}</td>
                  <td>{formatDate(user.lastLoginAt, '从未登录')}</td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>
                    <div className="table-actions">
                      {user.id !== account?.id ? (
                        <>
                          <Button
                            size="small"
                            theme="borderless"
                            loading={working === user.id}
                            onClick={() => void toggleStatus(user)}
                          >
                            {user.status === 'active' ? '停用' : '恢复'}
                          </Button>
                          <Button
                            size="small"
                            theme="borderless"
                            loading={working === user.id}
                            disabled={user.activeSessions === 0}
                            onClick={() => void revokeSessions(user)}
                          >
                            退出会话
                          </Button>
                        </>
                      ) : (
                        <small>当前运营账号</small>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!users.length ? (
                <tr><td colSpan={8} className="admin-empty">没有匹配的账号</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function statusLabel(status: string): string {
  if (status === 'disabled') return '已停用';
  if (status === 'pending') return '待激活';
  return '正常';
}

function roleLabel(role?: string): string {
  if (role === 'owner') return '族长';
  if (role === 'admin') return '管理员';
  if (role === 'member') return '普通成员';
  return '无家族身份';
}
