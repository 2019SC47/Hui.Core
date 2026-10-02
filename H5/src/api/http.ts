import axios from 'axios';
import { showToast } from 'vant';

import { useAuthStore } from '@/stores/auth';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 认证接口自身失败时直接走业务处理，不触发 401 刷新重放 */
    skipAuthRefresh?: boolean;
    /** 后台补报类请求（如播放进度）失败时保持静默，不弹 Toast 打断当前操作 */
    silentError?: boolean;
  }
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 30000,
});

http.interceptors.request.use((config) => {
  const auth = useAuthStore();
  if (auth.token) {
    config.headers.Authorization = `Bearer ${auth.token}`;
  }
  return config;
});

let refreshingPromise: Promise<boolean> | null = null;

interface ApiResponse<T> {
  success: boolean;
  msg: string;
  code: number;
  data: T;
}

function unwrapResponse<T>(data: T | ApiResponse<T>): T {
  if (data && typeof data === 'object' && 'success' in data && 'code' in data && 'data' in data) {
    return (data as ApiResponse<T>).data;
  }
  return data as T;
}

function extractMessage(data: unknown): string {
  if (!data || typeof data !== 'object') {
    return '';
  }
  const record = data as Record<string, unknown>;
  if (typeof record.msg === 'string' && record.msg) {
    return record.msg;
  }
  if (record.error && typeof record.error === 'object') {
    const error = record.error as Record<string, unknown>;
    if (typeof error.message === 'string' && error.message) {
      return error.message;
    }
  }
  if (typeof record.detail === 'string' && record.detail) {
    return record.detail;
  }
  if (typeof record.title === 'string' && record.title) {
    return record.title;
  }
  if (typeof record.message === 'string' && record.message) {
    return record.message;
  }
  return '';
}

async function handleUnauthorized(config: import('axios').InternalAxiosRequestConfig) {
  const auth = useAuthStore();
  refreshingPromise ??= auth.refreshTokens().finally(() => {
    refreshingPromise = null;
  });
  const refreshed = await refreshingPromise;
  if (!refreshed) {
    auth.reset();
    const { default: router } = await import('@/router');
    await router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
    return Promise.reject(new Error('登录已过期，请重新登录'));
  }
  delete config.headers.Authorization;
  return http(config);
}

http.interceptors.response.use(
  (response) => unwrapResponse(response.data),
  async (error) => {
    if (!error.response) {
      if (!error.config?.silentError) {
        showToast('网络异常，请稍后重试');
      }
      return Promise.reject(error);
    }

    const { status, data, headers } = error.response;
    const config: import('axios').InternalAxiosRequestConfig = error.config;

    if (status === 401) {
      if (config?.skipAuthRefresh || config?.silentError) {
        return Promise.reject(error);
      }
      return handleUnauthorized(config);
    }

    if (config?.silentError) {
      return Promise.reject(error);
    }

    const traceId = headers?.['x-trace-id'];
    const suffix = traceId ? `（${traceId}）` : '';
    const message = extractMessage(data);
    showToast((message || `请求失败（${status}）`) + suffix);
    return Promise.reject(error);
  },
);

export default http;
