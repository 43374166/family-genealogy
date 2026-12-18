import {
  getRefreshToken,
  getToken,
  setRefreshToken,
  setToken,
} from './storage';

interface RefreshResponse {
  code?: number | string;
  data?: {
    token?: string;
    accessToken?: string;
    refreshToken?: string;
  };
}

function systemApiBase(): string {
  return `${import.meta.env.VITE_SERVICE_BASE_URL || ''}${import.meta.env.VITE_APP_BASE_API || ''}`;
}

export async function refreshSystemAdminToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Boolean(getToken());

  const response = await fetch(`${systemApiBase()}/auth/refresh-token`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: refreshToken,
      Clientid: import.meta.env.VITE_APP_CLIENT_ID || '',
    },
  });
  if (!response.ok) return false;

  const body = (await response.json()) as RefreshResponse;
  if (String(body.code) !== String(import.meta.env.VITE_SERVICE_SUCCESS_CODE || 200)) {
    return false;
  }

  const accessToken = body.data?.token || body.data?.accessToken;
  if (!accessToken) return false;
  setToken(accessToken);
  if (body.data?.refreshToken) {
    setRefreshToken(body.data.refreshToken);
  }
  return true;
}
