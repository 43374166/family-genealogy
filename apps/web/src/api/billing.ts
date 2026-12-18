import { request } from '@/utils/request';
import type { BillingCheckout, BillingOverview } from '@/types/api';

export const billingApi = {
  overview: () => request<BillingOverview>({ method: 'GET', url: '/billing' }),
  checkout: (planCode: string) =>
    request<BillingCheckout>({
      method: 'POST',
      url: '/billing/checkout',
      data: { planCode },
    }),
};
