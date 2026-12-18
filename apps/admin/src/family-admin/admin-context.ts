import { createContext, useContext } from 'react';
import type { LoginSession } from './types';

export interface AdminSessionContextValue {
  sessionToken: string;
  adminToken: string;
  account: LoginSession['user'] | null;
  logout: () => Promise<void>;
}

export const AdminSessionContext = createContext<AdminSessionContextValue | null>(null);

export function useAdminSession(): AdminSessionContextValue {
  const value = useContext(AdminSessionContext);
  if (!value) {
    throw new Error('useAdminSession must be used inside the admin shell');
  }
  return value;
}
