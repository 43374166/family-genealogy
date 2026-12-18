// 获取token
const SYSTEM_TOKEN_KEY = "familytree:system-admin-token";
const SYSTEM_REFRESH_TOKEN_KEY = "familytree:system-admin-refresh-token";

export const getToken = () => {
  return localStorage.getItem(SYSTEM_TOKEN_KEY);
};

// 清空token
export const removeToken = () => {
  localStorage.removeItem(SYSTEM_TOKEN_KEY);
  localStorage.removeItem(SYSTEM_REFRESH_TOKEN_KEY);
};

// 设置token
export const setToken = (token: string) => {
  localStorage.setItem(SYSTEM_TOKEN_KEY, token);
};

export const getRefreshToken = () => {
  return localStorage.getItem(SYSTEM_REFRESH_TOKEN_KEY);
};

export const setRefreshToken = (token: string) => {
  localStorage.setItem(SYSTEM_REFRESH_TOKEN_KEY, token);
};

// 添加
export const addStorage = (key: string, value: string) => {
  localStorage.setItem(key, value);
};

// 获取
export const getStorage = (key: string) => {
  return localStorage.getItem(key);
};

// 删除
export const removeStorage = (key: string) => {
  localStorage.removeItem(key);
};

// 记住我功能相关存储
const REMEMBER_ME_KEY = 'remember_me';

// 获取记住我信息
export const getRememberMeInfo = () => {
  try {
    const saved = localStorage.getItem(REMEMBER_ME_KEY);
    if (!saved) return null;
    return JSON.parse(saved);
  } catch (error) {
    console.error('获取记住我信息失败:', error);
    return null;
  }
};

// 设置记住我信息
export const setRememberMeInfo = (info: { username: string; password: string; rememberMe: boolean }) => {
  try {
    localStorage.setItem(REMEMBER_ME_KEY, JSON.stringify(info));
  } catch (error) {
    console.error('设置记住我信息失败:', error);
  }
};

// 清除记住我信息
export const clearRememberMeInfo = () => {
  localStorage.removeItem(REMEMBER_ME_KEY);
};
