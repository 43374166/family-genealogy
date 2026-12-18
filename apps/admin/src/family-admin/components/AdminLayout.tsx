import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Avatar,
  Button,
  Dropdown,
  Layout,
  Nav,
  Tag,
} from '@douyinfe/semi-ui';
import {
  IconBell,
  IconClock,
  IconCreditCard,
  IconExit,
  IconHistory,
  IconHome,
  IconMenu,
  IconServer,
  IconUserGroup,
} from '@douyinfe/semi-icons';
import { useAdminSession } from '../admin-context';

const navigation = [
  { path: '/', label: '运营总览', icon: IconHome },
  { path: '/families', label: '家族管理', icon: IconUserGroup },
  { path: '/users', label: '用户账号', icon: IconUserGroup },
  { path: '/orders', label: '订单支付', icon: IconCreditCard },
  { path: '/pending', label: '待办审核', icon: IconClock },
  { path: '/audit', label: '审计日志', icon: IconHistory },
  { path: '/system', label: '系统监控', icon: IconServer },
];

const pageTitles: Record<string, string> = {
  '/': '运营总览',
  '/families': '家族管理',
  '/users': '用户账号',
  '/orders': '订单支付',
  '/pending': '待办审核',
  '/audit': '审计日志',
  '/system': '系统监控',
};

export function AdminLayout() {
  const { account, logout } = useAdminSession();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  const navItems = useMemo(
    () =>
      navigation.map(({ path, label, icon: Icon }) => ({
        itemKey: path,
        text: label,
        icon: <Icon />,
      })),
    [],
  );

  const nav = (
    <Nav
      className="fd-admin-nav"
      mode="vertical"
      selectedKeys={[location.pathname]}
      items={navItems}
      header={{
        logo: <span className="fd-admin-logo">族</span>,
        text: (
          <span className="fd-admin-logo-text">
            <strong>家族族谱</strong>
            <small>运营管理平台</small>
          </span>
        ),
      }}
      footer={{ collapseButton: true }}
      renderWrapper={({ itemElement, props }) => {
        const item = navigation.find((entry) => entry.path === props.itemKey);
        if (!item) return itemElement;
        return (
          <NavLink to={item.path} end={item.path === '/'}>
            {itemElement}
          </NavLink>
        );
      }}
    />
  );

  return (
    <Layout className="fd-admin-layout">
      <Layout.Sider
        className="fd-admin-sider"
        style={{ width: 220, flex: '0 0 220px' }}
      >
        {nav}
      </Layout.Sider>

      <Layout className="fd-admin-workspace">
        <Layout.Header className="fd-admin-header">
          <div className="fd-admin-header__left">
            <Button
              className="fd-admin-mobile-menu"
              theme="borderless"
              icon={<IconMenu />}
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-label="打开导航"
            />
            <div className="fd-admin-breadcrumb">
              <span>运营中台</span>
              <i>/</i>
              <strong>{pageTitles[location.pathname] || '运营管理'}</strong>
            </div>
            <Tag color="green" type="light" size="small">
              生产环境
            </Tag>
          </div>

          <div className="fd-admin-header__right">
            <span className="fd-admin-clock">{clock.toLocaleString('zh-CN')}</span>
            <Button theme="borderless" icon={<IconBell />} aria-label="通知" />
            <a className="fd-admin-member-link" href="/" target="_blank" rel="noreferrer">
              成员端
            </a>
            <Dropdown
              trigger="click"
              position="bottomRight"
              render={
                <Dropdown.Menu>
                  <Dropdown.Item icon={<IconExit />} onClick={() => void logout()}>
                    退出运营中台
                  </Dropdown.Item>
                </Dropdown.Menu>
              }
            >
              <button className="fd-admin-user" type="button">
                <Avatar size="small" color="green">
                  {(account?.displayName || account?.loginName || '运').slice(-1)}
                </Avatar>
                <span>
                  <strong>{account?.displayName || 'Platform Operations'}</strong>
                  <small>{account?.loginName || '运营账号'}</small>
                </span>
              </button>
            </Dropdown>
          </div>
        </Layout.Header>

        {mobileNavOpen ? <div className="fd-admin-mobile-nav">{nav}</div> : null}

        <Layout.Content className="fd-admin-content">
          <Outlet />
        </Layout.Content>

        <Layout.Footer className="fd-admin-footer">
          <span>家族族谱 · 运营管理平台</span>
          <span>数据与权限均由服务端校验</span>
        </Layout.Footer>
      </Layout>
    </Layout>
  );
}
