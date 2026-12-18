import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Navigate } from 'react-router-dom';
import MainLayout from '@/Layout';
import withRoute from './withRoute';

const Dashboard = lazy(() => import('@/family-admin/pages/DashboardPage'));
const Families = lazy(() => import('@/family-admin/pages/FamiliesPage'));
const Users = lazy(() => import('@/family-admin/pages/UsersPage'));
const Orders = lazy(() => import('@/family-admin/pages/OrdersPage'));
const Pending = lazy(() => import('@/family-admin/pages/PendingPage'));
const Audit = lazy(() => import('@/family-admin/pages/AuditPage'));
const System = lazy(() => import('@/family-admin/pages/SystemPage'));
const Dict = lazy(() => import('@/pages/System/Dict'));
const Menu = lazy(() => import('@/pages/System/Menu'));
const Dept = lazy(() => import('@/pages/System/Dept'));
const Role = lazy(() => import('@/pages/System/Role'));
const SystemUser = lazy(() => import('@/pages/System/User'));
const OperationLog = lazy(() => import('@/pages/System/OperationLog'));
const Upload = lazy(() => import('@/pages/System/Upload'));
const FileManager = lazy(() => import('@/pages/System/File'));

const routes: RouteObject[] = [
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: withRoute(Dashboard) },
      { path: 'families', element: withRoute(Families) },
      { path: 'users', element: withRoute(Users) },
      { path: 'orders', element: withRoute(Orders) },
      { path: 'pending', element: withRoute(Pending) },
      { path: 'audit', element: withRoute(Audit) },
      { path: 'system', element: withRoute(System) },
      { path: 'dict', element: withRoute(Dict) },
      { path: 'menu', element: withRoute(Menu) },
      { path: 'upload', element: withRoute(Upload) },
      { path: 'system/operation-log', element: withRoute(OperationLog) },
      { path: 'system/dept', element: withRoute(Dept) },
      { path: 'system/role', element: withRoute(Role) },
      { path: 'system/user', element: withRoute(SystemUser) },
      { path: 'system/file', element: withRoute(FileManager) },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export default routes;
