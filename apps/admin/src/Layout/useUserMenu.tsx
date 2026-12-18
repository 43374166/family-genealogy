import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import {
  IconApartment,
  IconClock,
  IconCreditCard,
  IconFile,
  IconHistory,
  IconList,
  IconServer,
  IconSetting,
  IconUpload,
  IconUser,
  IconUserGroup,
} from '@douyinfe/semi-icons';
import {
  HOME_KEY,
  HOME_URL,
  findSelectedKey,
  getAncestorKeys,
} from './menuUtils';

export interface MenuItem {
  itemKey: string;
  icon?: ReactNode;
  text: string;
  items?: MenuItem[];
  url?: string;
}

export interface UserMenuData {
  items: MenuItem[];
  keyToUrl: Record<string, string>;
  urlByKey: Record<string, string>;
  parentByKey: Record<string, string>;
  topKeyByItem: Record<string, string>;
}

const businessItems: MenuItem[] = [
  { itemKey: 'families', text: '家族管理', url: '/families', icon: <IconUserGroup /> },
  { itemKey: 'users', text: '用户账号', url: '/users', icon: <IconUserGroup /> },
  { itemKey: 'orders', text: '订单支付', url: '/orders', icon: <IconCreditCard /> },
  { itemKey: 'pending', text: '待办审核', url: '/pending', icon: <IconClock /> },
  { itemKey: 'audit', text: '审计日志', url: '/audit', icon: <IconHistory /> },
  { itemKey: 'system', text: '系统监控', url: '/system', icon: <IconServer /> },
];

const systemSettings: MenuItem = {
  itemKey: 'PlatformSystem',
  text: '系统设置',
  icon: <IconSetting />,
  items: [
    { itemKey: 'Dict', text: '字典管理', url: '/dict', icon: <IconList /> },
    { itemKey: 'Menu', text: '菜单管理', url: '/menu', icon: <IconList /> },
    { itemKey: 'Upload', text: '上传管理', url: '/upload', icon: <IconUpload /> },
    { itemKey: 'File', text: '文件管理', url: '/system/file', icon: <IconFile /> },
    { itemKey: 'OperationLog', text: '操作日志', url: '/system/operation-log', icon: <IconHistory /> },
    { itemKey: 'Dept', text: '部门管理', url: '/system/dept', icon: <IconApartment /> },
    { itemKey: 'Role', text: '角色管理', url: '/system/role', icon: <IconUserGroup /> },
    { itemKey: 'SystemUser', text: '系统用户', url: '/system/user', icon: <IconUser /> },
  ],
};

const menuItems: MenuItem[] = [...businessItems, systemSettings];

function buildMenuData(items: MenuItem[]): UserMenuData {
  const keyToUrl: Record<string, string> = { [HOME_KEY]: HOME_URL };
  const urlByKey: Record<string, string> = { [HOME_URL]: HOME_KEY };
  const parentByKey: Record<string, string> = {};
  const topKeyByItem: Record<string, string> = {};

  const walk = (nodes: MenuItem[], topKey: string, parentKey?: string) => {
    nodes.forEach((node) => {
      if (parentKey) parentByKey[node.itemKey] = parentKey;
      if (node.url) {
        keyToUrl[node.itemKey] = node.url;
        urlByKey[node.url] = node.itemKey;
      }
      topKeyByItem[node.itemKey] = topKey;
      if (node.items?.length) {
        walk(node.items, topKey, node.itemKey);
      }
    });
  };

  items.forEach((item) => walk([item], item.itemKey));
  return { items, keyToUrl, urlByKey, parentByKey, topKeyByItem };
}

const data = buildMenuData(menuItems);

export const clearUserMenuCache = () => undefined;
export const refreshUserMenu = async () => data;

export function useUserMenu() {
  const location = useLocation();
  const currentKey = findSelectedKey(location.pathname, data.urlByKey);
  const ancestorKeys = getAncestorKeys(currentKey, data.parentByKey);
  const topMenuKey = ancestorKeys[0] ?? data.topKeyByItem[currentKey];

  return {
    data,
    currentKey,
    ancestorKeys,
    topMenuKey,
  };
}
