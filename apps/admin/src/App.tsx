import { useEffect, useState } from 'react';
import { Spin, Toast, LocaleProvider } from '@douyinfe/semi-ui';
import zh_CN from '@douyinfe/semi-ui/lib/es/locale/source/zh_CN';
import { useRoutes } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AdminApiError, adminApi } from '@/family-admin/api';
import {
  AdminSessionContext,
  type AdminSessionContextValue,
} from '@/family-admin/admin-context';
import { LoginPage } from '@/family-admin/pages/LoginPage';
import type { LoginSession } from '@/family-admin/types';
import routes from '@/routes/router';
import { RouteProgress } from '@/components/RouteProgress';
import { initTheme } from '@/utils/theme';
import type { RootState } from '@/store/store';
import { fetchLogin } from '@/api/Auth';
import {
  getRefreshToken as getSystemRefreshToken,
  getToken as getSystemToken,
  removeToken as removeSystemToken,
  setRefreshToken as setSystemRefreshToken,
  setToken as setSystemToken,
} from '@/utils/storage';
import { refreshSystemAdminToken } from '@/utils/system-auth';

const SESSION_KEY = 'familytree:admin-session';
const ADMIN_TOKEN_KEY = 'familytree:admin-token';
const ACCOUNT_KEY = 'familytree:admin-account';

export default function App() {
  const element = useRoutes(routes);
  const dispatch = useDispatch();
  const locale = useSelector((state: RootState) => state.locale.locale);
  const [sessionToken, setSessionToken] = useState(
    () => sessionStorage.getItem(SESSION_KEY) || '',
  );
  const [adminToken, setAdminToken] = useState(
    () => sessionStorage.getItem(ADMIN_TOKEN_KEY) || '',
  );
  const [account, setAccount] = useState<LoginSession['user'] | null>(() => {
    try {
      const stored = sessionStorage.getItem(ACCOUNT_KEY);
      return stored ? (JSON.parse(stored) as LoginSession['user']) : null;
    } catch {
      return null;
    }
  });
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [tokenInput, setTokenInput] = useState(adminToken);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [booting, setBooting] = useState(Boolean(sessionToken && adminToken));

  useEffect(() => {
    const cleanup = initTheme(dispatch as never);
    return cleanup;
  }, [dispatch]);

  useEffect(() => {
    if (!sessionToken || !adminToken) return;
    const timer = window.setInterval(() => {
      void refreshSystemAdminToken().catch(() => undefined);
    }, 90 * 60 * 1000);
    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshSystemAdminToken().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [sessionToken, adminToken]);

  const clearLogin = () => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ACCOUNT_KEY);
    removeSystemToken();
    setSessionToken('');
    setAdminToken('');
    setTokenInput('');
    setAccount(null);
  };

  useEffect(() => {
    if (!sessionToken || !adminToken) {
      setBooting(false);
      return;
    }
    if (!getSystemToken() && !getSystemRefreshToken()) {
      clearLogin();
      setBooting(false);
      Toast.warning('平台系统授权已失效，请重新登录');
      return;
    }
    let active = true;
    void (async () => {
      try {
        if (!(await refreshSystemAdminToken())) {
          clearLogin();
          Toast.warning('系统管理授权已过期，请重新登录');
          return;
        }
        await adminApi.overview(sessionToken, adminToken);
      } catch (error) {
        if (!active) return;
        if (
          error instanceof AdminApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          clearLogin();
          Toast.warning('运营会话或令牌已失效，请重新登录');
        } else {
          Toast.error(error instanceof Error ? error.message : '运营会话恢复失败');
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
    // 首屏只恢复一次浏览器会话中的运营登录。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async () => {
    const nextLoginName = loginName.trim();
    const nextAdminToken = tokenInput.trim();
    if (!nextLoginName || !password || !nextAdminToken) {
      setLoginError('请填写运营账号、密码和运营令牌');
      return;
    }
    setLoggingIn(true);
    setLoginError('');
    let session: LoginSession | null = null;
    try {
      session = await adminApi.login(nextLoginName, password);
      await adminApi.overview(session.token, nextAdminToken);
      const systemLogin = await fetchLogin({
        username: nextLoginName,
        password,
      });
      if (systemLogin.error || !systemLogin.data?.token) {
        throw new Error(
          systemLogin.error instanceof Error
            ? systemLogin.error.message
            : '系统管理授权失败，请检查系统管理员账号权限',
        );
      }
      setSystemToken(systemLogin.data.token);
      if (systemLogin.data.refreshToken) {
        setSystemRefreshToken(systemLogin.data.refreshToken);
      }
      sessionStorage.setItem(SESSION_KEY, session.token);
      sessionStorage.setItem(ADMIN_TOKEN_KEY, nextAdminToken);
      sessionStorage.setItem(ACCOUNT_KEY, JSON.stringify(session.user));
      setSessionToken(session.token);
      setAdminToken(nextAdminToken);
      setAccount(session.user);
      setPassword('');
      Toast.success('已进入运营中台，系统管理权限已同步');
    } catch (error) {
      if (session) {
        void adminApi.logout(session.token).catch(() => undefined);
      }
      removeSystemToken();
      setLoginError(error instanceof Error ? error.message : '登录失败');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (sessionToken) {
      await adminApi.logout(sessionToken).catch(() => undefined);
    }
    clearLogin();
  };

  const content = (() => {
    if (booting) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', gap: 12 }}>
          <Spin size="large" />
          <span style={{ color: 'var(--semi-color-text-2)' }}>正在恢复运营会话…</span>
        </div>
      );
    }
    if (!sessionToken) {
      return (
        <LoginPage
          loginName={loginName}
          password={password}
          token={tokenInput}
          error={loginError}
          loading={loggingIn}
          onLoginName={setLoginName}
          onPassword={setPassword}
          onToken={setTokenInput}
          onSubmit={() => void handleLogin()}
        />
      );
    }
    const contextValue: AdminSessionContextValue = {
      sessionToken,
      adminToken,
      account,
      logout: handleLogout,
    };
    return (
      <AdminSessionContext.Provider value={contextValue}>
        {element}
      </AdminSessionContext.Provider>
    );
  })();

  return (
    <LocaleProvider locale={locale === 'zh-CN' ? zh_CN : zh_CN}>
      <RouteProgress />
      {content}
    </LocaleProvider>
  );
}
