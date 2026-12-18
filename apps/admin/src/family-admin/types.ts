export interface BillingPlan {
  code: string;
  name: string;
  tagline: string;
  priceCents: number;
  currency: string;
  billingMonths: number;
  peopleLimit: number;
  memberLimit: number;
  storageGB: number;
  recommended?: boolean;
}

export interface BillingAdminStats {
  totalFamilies: number;
  paidFamilies: number;
  expiringSoon: number;
  pendingOrders: number;
  revenueCents: number;
  monthlyRevenueCents: number;
}

export interface BillingAdminFamily {
  id: string;
  name: string;
  surname: string;
  status: string;
  planCode: string;
  subscriptionStatus: string;
  expiresAt?: string;
  people: number;
  members: number;
  storageBytes: number;
  stories: number;
  photos: number;
  ownerName: string;
  ownerLogin: string;
  createdAt: string;
  lastOrderAt?: string;
  lastActivityAt?: string;
}

export interface BillingAdminOrder {
  id: string;
  familyId: string;
  familyName: string;
  planCode: string;
  billingMonths: number;
  amountCents: number;
  currency: string;
  provider: string;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded' | string;
  paidAt?: string;
  createdAt: string;
  createdByName: string;
}

export interface BillingAdminOverview {
  stats: BillingAdminStats;
  plans: BillingPlan[];
  recentOrders: BillingAdminOrder[];
}

export interface AdminDashboardStats {
  usersTotal: number;
  usersActive: number;
  usersNewToday: number;
  familiesTotal: number;
  familiesActive: number;
  familiesNewToday: number;
  personsTotal: number;
  storiesTotal: number;
  photosTotal: number;
  storageBytes: number;
  sessionsActive: number;
  failedLoginAccounts: number;
  lockedAccounts: number;
  pendingEditRequests: number;
  pendingBindings: number;
  pendingMerges: number;
  pendingOrders: number;
  ordersPaid: number;
  ordersRefunded: number;
  revenueCents: number;
  monthlyRevenueCents: number;
}

export interface AdminTrendPoint {
  date: string;
  users: number;
  families: number;
  persons: number;
  stories: number;
  photos: number;
  orders: number;
  revenueCents: number;
}

export interface AdminPlanShare {
  planCode: string;
  families: number;
}

export interface AdminAlert {
  level: 'info' | 'warning' | 'critical' | string;
  code: string;
  title: string;
  detail: string;
  metric?: string;
}

export interface AdminUser {
  id: string;
  loginName: string;
  displayName: string;
  phoneMasked?: string;
  status: string;
  failedLoginAttempts: number;
  lockedUntil?: string;
  lastLoginAt?: string;
  createdAt: string;
  familyId?: string;
  familyName?: string;
  familyRole?: string;
  activeSessions: number;
}

export interface AdminAuditEvent {
  id: string;
  source: 'business' | 'admin' | string;
  action: string;
  entityType: string;
  entityId?: string;
  actorName: string;
  familyId?: string;
  familyName?: string;
  detail?: string;
  ip?: string;
  traceId?: string;
  createdAt: string;
}

export interface AdminPendingItem {
  id: string;
  kind: string;
  title: string;
  familyId: string;
  familyName: string;
  requester: string;
  status: string;
  createdAt: string;
}

export interface AdminDashboard {
  stats: AdminDashboardStats;
  trends: AdminTrendPoint[];
  planDistribution: AdminPlanShare[];
  recentUsers: AdminUser[];
  recentAuditEvents: AdminAuditEvent[];
  alerts: AdminAlert[];
  generatedAt: string;
}

export interface AdminRequestMinute {
  timestamp: string;
  requests: number;
  errors: number;
  avgLatencyMs: number;
}

export interface AdminSystemSnapshot {
  generatedAt: string;
  environment: string;
  version: string;
  commit: string;
  buildTime: string;
  uptimeSeconds: number;
  runtime: {
    goVersion: string;
    os: string;
    arch: string;
    numCpu: number;
    goroutines: number;
    heapAllocBytes: number;
    heapSysBytes: number;
    gcSysBytes: number;
    numGC: number;
    lastGcPauseMs: number;
    processCpuSeconds: number;
    processCpuPercent: number;
    processRssBytes: number;
  };
  database: {
    ready: boolean;
    pingMs: number;
    schemaVersion: number;
    openConnections: number;
    inUse: number;
    idle: number;
    waitCount: number;
    waitDurationMs: number;
    maxOpen: number;
  };
  edge: {
    nginxListening: boolean;
  };
  host: {
    load1: number;
    load5: number;
    load15: number;
    memoryTotalBytes: number;
    memoryAvailableBytes: number;
    diskTotalBytes: number;
    diskFreeBytes: number;
  };
  requests: {
    requestsTotal: number;
    requests2xx: number;
    requests4xx: number;
    requests5xx: number;
    currentRpm: number;
    averageLatencyMs: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    errorRatePercent: number;
    recentMinutes: AdminRequestMinute[];
  };
  backup: {
    available: boolean;
    status: string;
    lastAttemptAt?: string;
    lastSuccessAt?: string;
    filename?: string;
    sizeBytes: number;
    ageHours: number;
    error?: string;
  };
  alerts: AdminAlert[];
}

export interface LoginSession {
  token: string;
  expiresAt: string;
  user: {
    id: string;
    displayName: string;
    loginName: string;
  };
}
