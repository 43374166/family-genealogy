import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type {
  AdminAuditEvent,
  AdminDashboard,
  AdminPendingItem,
  AdminSystemSnapshot,
  AdminUser,
  BillingAdminFamily,
  BillingAdminOrder,
  BillingAdminOverview,
  BillingPlan,
  LoginSession,
} from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 0, code = 'NETWORK_ERROR') {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

function normalizeError(error: unknown): AdminApiError {
  const axiosError = error as AxiosError<{
    detail?: string;
    title?: string;
    code?: string;
  }>;
  const response = axiosError.response;
  if (response) {
    return new AdminApiError(
      response.data?.detail || response.data?.title || `请求失败（${response.status}）`,
      response.status,
      response.data?.code || `HTTP_${response.status}`,
    );
  }
  if (axiosError.code === 'ECONNABORTED') {
    return new AdminApiError('连接超时，请稍后重试', 0, 'TIMEOUT');
  }
  return new AdminApiError('无法连接运营服务，请检查网络', 0, axiosError.code || 'NETWORK_ERROR');
}

async function request<T>(
  config: AxiosRequestConfig,
  sessionToken?: string,
  adminToken?: string,
): Promise<T> {
  try {
    const response = await client.request<T>({
      ...config,
      headers: {
        ...config.headers,
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        ...(adminToken ? { 'X-Billing-Admin-Token': adminToken } : {}),
      },
    });
    return response.data;
  } catch (error) {
    throw normalizeError(error);
  }
}

export const adminApi = {
  login: (loginName: string, password: string) =>
    request<LoginSession>({
      method: 'POST',
      url: '/auth/login',
      data: { loginName, password },
    }),
  logout: (sessionToken: string) =>
    request<void>({ method: 'POST', url: '/auth/logout' }, sessionToken),
  overview: (sessionToken: string, adminToken: string) =>
    request<BillingAdminOverview>(
      { method: 'GET', url: '/billing/admin/overview' },
      sessionToken,
      adminToken,
    ),
  dashboard: (sessionToken: string, adminToken: string) =>
    request<AdminDashboard>(
      { method: 'GET', url: '/billing/admin/dashboard' },
      sessionToken,
      adminToken,
    ),
  system: (sessionToken: string, adminToken: string) =>
    request<AdminSystemSnapshot>(
      { method: 'GET', url: '/billing/admin/system' },
      sessionToken,
      adminToken,
    ),
  families: (
    sessionToken: string,
    adminToken: string,
    params: { q?: string; plan?: string; limit?: number },
  ) =>
    request<{ items: BillingAdminFamily[] }>(
      { method: 'GET', url: '/billing/admin/families', params },
      sessionToken,
      adminToken,
    ),
  orders: (
    sessionToken: string,
    adminToken: string,
    params: { q?: string; status?: string; limit?: number },
  ) =>
    request<{ items: BillingAdminOrder[] }>(
      { method: 'GET', url: '/billing/admin/orders', params },
      sessionToken,
      adminToken,
    ),
  users: (
    sessionToken: string,
    adminToken: string,
    params: { q?: string; status?: string; limit?: number },
  ) =>
    request<{ items: AdminUser[] }>(
      { method: 'GET', url: '/billing/admin/users', params },
      sessionToken,
      adminToken,
    ),
  updateUserStatus: (
    sessionToken: string,
    adminToken: string,
    userId: string,
    status: 'active' | 'disabled',
  ) =>
    request<void>(
      {
        method: 'PATCH',
        url: `/billing/admin/users/${userId}/status`,
        data: { status },
      },
      sessionToken,
      adminToken,
    ),
  revokeUserSessions: (sessionToken: string, adminToken: string, userId: string) =>
    request<{ revoked: number }>(
      {
        method: 'POST',
        url: `/billing/admin/users/${userId}/revoke-sessions`,
      },
      sessionToken,
      adminToken,
    ),
  audit: (
    sessionToken: string,
    adminToken: string,
    params: { q?: string; limit?: number },
  ) =>
    request<{ items: AdminAuditEvent[] }>(
      { method: 'GET', url: '/billing/admin/audit', params },
      sessionToken,
      adminToken,
    ),
  pending: (sessionToken: string, adminToken: string, limit = 100) =>
    request<{ items: AdminPendingItem[] }>(
      { method: 'GET', url: '/billing/admin/pending', params: { limit } },
      sessionToken,
      adminToken,
    ),
  adjustSubscription: (
    sessionToken: string,
    adminToken: string,
    familyId: string,
    data: { planCode: string; status?: string; expiresAt?: string; note?: string },
  ) =>
    request<void>(
      {
        method: 'PATCH',
        url: `/billing/admin/families/${familyId}/subscription`,
        data,
      },
      sessionToken,
      adminToken,
    ),
  approveOrder: (sessionToken: string, adminToken: string, orderId: string, note: string) =>
    request<BillingAdminOrder>(
      {
        method: 'POST',
        url: `/billing/admin/orders/${orderId}/approve`,
        data: { note },
      },
      sessionToken,
      adminToken,
    ),
  refundOrder: (sessionToken: string, adminToken: string, orderId: string, note: string) =>
    request<BillingAdminOrder>(
      {
        method: 'POST',
        url: `/billing/admin/orders/${orderId}/refund`,
        data: { note },
      },
      sessionToken,
      adminToken,
    ),
};

export function money(cents: number): string {
  return `¥${(cents / 100).toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
  })}`;
}

export function bytesLabel(value: number): string {
  if (!value) return '0 MB';
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(value / 1024 ** 2))} MB`;
}

export function formatDate(value: string | undefined, placeholder = '—'): string {
  if (!value) return placeholder;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return placeholder;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type { BillingPlan };
