import { useMemo, useState } from 'react';
import { Avatar, Button, Dropdown, Layout, Nav } from '@douyinfe/semi-ui';
import {
  IconDesktop,
  IconExit,
  IconHome,
  IconMenu,
  IconMoon,
  IconSetting,
  IconSun,
} from '@douyinfe/semi-icons';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useDispatch } from 'react-redux';
import type { RootState } from '@/store/store';
import {
  getNextThemeMode,
  applyThemeModeWithTransition,
} from '@/utils/theme';
import { useMobileDetect } from '@/hooks/useIsMobile';
import { useAdminSession } from '@/family-admin/admin-context';
import SettingsDrawer from '../modules/SettingsDrawer';
import NavDrawer from '../modules/NavDrawer';
import { useUserMenu } from '../useUserMenu';
import { HOME_KEY } from '../menuUtils';

const { Header } = Layout;

interface Props {
  activeTopKey?: string;
  onTopMenuSelect?: (key: string | undefined) => void;
}

export default function HeaderBar({ activeTopKey, onTopMenuSelect }: Props) {
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [navDrawerVisible, setNavDrawerVisible] = useState(false);
  const themeMode = useSelector((state: RootState) => state.theme.mode);
  const layoutMode = useSelector((state: RootState) => state.layout.mode);
  const dispatch = useDispatch();
  const { account, logout } = useAdminSession();
  const { data: menuData, currentKey } = useUserMenu();
  const { isMobile } = useMobileDetect(768);
  const showTopMenu = !isMobile && (layoutMode === 'top' || layoutMode === 'top-mix');

  const navItems = useMemo(() => {
    if (!showTopMenu || !menuData) return [];
    const home = { itemKey: HOME_KEY, text: '运营总览', icon: <IconHome /> };
    if (layoutMode === 'top-mix') {
      return [home, ...menuData.items.map((item) => ({
        itemKey: item.itemKey,
        text: item.text,
        icon: item.icon,
      }))];
    }
    return [home, ...menuData.items];
  }, [layoutMode, menuData, showTopMenu]);

  const themeIcon = themeMode === 'system'
    ? <IconDesktop size="large" />
    : themeMode === 'dark'
      ? <IconMoon size="large" />
      : <IconSun size="large" />;

  return (
    <Header className="fd-md2-header" style={{ height: 'var(--semi-layout-header-height)' }}>
      <div className="fd-md2-header__brand">
        {isMobile ? (
          <Button
            theme="borderless"
            icon={<IconMenu size="large" />}
            onClick={() => setNavDrawerVisible(true)}
            aria-label="打开导航"
          />
        ) : (
          <Link to="/" className="fd-md2-header__home">
            <span className="fd-md2-header__seal">族</span>
            <span className="fd-md2-header__title">
              <strong>家族族谱运营中台</strong>
              <small>FAMILY OPERATIONS</small>
            </span>
          </Link>
        )}
      </div>

      {showTopMenu ? (
        <Nav
          mode="horizontal"
          items={navItems}
          selectedKeys={[layoutMode === 'top-mix' ? activeTopKey ?? currentKey : currentKey]}
          onClick={(item) => onTopMenuSelect?.(String(item.itemKey))}
          renderWrapper={({ itemElement, isSubNav, props }) => {
            if (isSubNav) return itemElement;
            const url = menuData?.keyToUrl[String(props.itemKey)];
            return url ? <Link to={url}>{itemElement}</Link> : itemElement;
          }}
          className="fd-md2-topnav"
        />
      ) : <span />}

      <div className="fd-md2-header__actions">
        <Button
          theme="borderless"
          icon={themeIcon}
          onClick={(event) =>
            applyThemeModeWithTransition(
              getNextThemeMode(themeMode),
              dispatch,
              { x: event.clientX, y: event.clientY },
            )
          }
          aria-label="切换主题"
        />
        <Button
          theme="borderless"
          icon={<IconSetting size="large" />}
          onClick={() => setSettingsVisible(true)}
          aria-label="界面设置"
        />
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
          <button className="fd-md2-user" type="button">
            <Avatar size="small" color="green">
              {(account?.displayName || account?.loginName || '运').slice(-1)}
            </Avatar>
            <span>{account?.displayName || 'Platform Operations'}</span>
          </button>
        </Dropdown>
      </div>

      <SettingsDrawer
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
      />
      <NavDrawer
        visible={navDrawerVisible}
        onClose={() => setNavDrawerVisible(false)}
      />
    </Header>
  );
}
