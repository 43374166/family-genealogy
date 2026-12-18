import { Button, Input } from '@douyinfe/semi-ui';
import { IconCrownStroked, IconLock } from '@douyinfe/semi-icons';

export function LoginPage({
  loginName,
  password,
  token,
  error,
  loading,
  onLoginName,
  onPassword,
  onToken,
  onSubmit,
}: {
  loginName: string;
  password: string;
  token: string;
  error: string;
  loading: boolean;
  onLoginName: (value: string) => void;
  onPassword: (value: string) => void;
  onToken: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="admin-login">
      <section className="admin-login__story">
        <span className="admin-login__seal"><IconCrownStroked /></span>
        <small>FAMILY TREE · OPERATIONS</small>
        <h1>看清每一个信号<br />经营每一个家族</h1>
        <p>
          平台运营、用户安全、会员收入、内容资产和系统健康集中在一个后台。
          运营账号与独立令牌组成双重验证。
        </p>
        <div>
          <span>实时监控</span>
          <span>运营审计</span>
          <span>安全处置</span>
        </div>
      </section>

      <section className="admin-login__form">
        <div className="admin-login__form-inner">
          <span className="admin-login__lock"><IconLock /></span>
          <small>SECURE OPERATIONS ACCESS</small>
          <h2>登录运营中台</h2>
          <p>使用具备运营权限的家族账号，并填写服务器中的运营令牌。</p>
          <label>
            <span>运营账号</span>
            <Input
              value={loginName}
              onChange={onLoginName}
              placeholder="登录名"
              autoComplete="username"
            />
          </label>
          <label>
            <span>密码</span>
            <Input
              type="password"
              value={password}
              onChange={onPassword}
              placeholder="账号密码"
              autoComplete="current-password"
              onEnterPress={onSubmit}
            />
          </label>
          <label>
            <span>运营令牌</span>
            <Input
              type="password"
              value={token}
              onChange={onToken}
              placeholder="BILLING_ADMIN_TOKEN"
              autoComplete="off"
              onEnterPress={onSubmit}
            />
          </label>
          {error ? <div className="admin-login__error">{error}</div> : null}
          <Button
            theme="solid"
            type="primary"
            block
            size="large"
            loading={loading}
            onClick={onSubmit}
          >
            进入运营中台
          </Button>
          <a href="/">返回家族族谱成员端</a>
        </div>
      </section>
    </div>
  );
}
