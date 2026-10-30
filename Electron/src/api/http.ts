import axios from 'axios';
import { ElMessage } from 'element-plus';

import { apiBase } from '@/config/runtime';
import { useAuthStore } from '@/stores/auth';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 认证接口自身失败时直接走业务处理，不触发 401 刷新重放 */
    skipAuthRefresh?: boolean;
  }
}

const http = axios.create({ timeout: 30000 });

http.interceptors.request.use((config) => {
  // 打包态接口地址可在设置页修改，因此每次请求都重新解析 baseURL
  config.baseURL = apiBase();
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

async function redirectToLogin() {
  const { default: router } = await import('@/router');
  await router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
}

async function handleUnauthorized(config: import('axios').InternalAxiosRequestConfig) {
  const auth = useAuthStore();
  refreshingPromise ??= auth.refreshTokens().finally(() => {
    refreshingPromise = null;
  });
  const refreshed = await refreshingPromise;
  if (!refreshed) {
    // 服务端已吊销会话时不会再来 401，实时通道与上一账号的会话缓存只能在这里断开
    const { useChatStore } = await import('@/stores/chat');
    await useChatStore().teardown();
    await auth.logout();
    await redirectToLogin();
    return Promise.reject(new Error('登录已过期，请重新登录'));
  }
  delete config.headers.Authorization;
  return http(config);
}

http.interceptors.response.use(
  (response) => unwrapResponse(response.data),
  async (error) => {
    if (!error.response) {
      const target = apiBase();
      ElMessage.error(`网络异常，无法连接 ${target}，请检查 Core 服务与接口地址设置`);
      return Promise.reject(error);
    }

    const { status, data, headers } = error.response;
    const config: import('axios').InternalAxiosRequestConfig = error.config;

    if (status === 401) {
      if (config?.skipAuthRefresh) {
        return Promise.reject(error);
      }
      return handleUnauthorized(config);
    }

    const traceId = headers?.['x-trace-id'];
    const suffix = traceId ? `（TraceId: ${traceId}）` : '';
    const message = extractMessage(data);

    switch (status) {
      case 403:
        ElMessage.error((message || '无权限执行该操作') + suffix);
        break;
      case 404:
        ElMessage.error((message || '资源不存在') + suffix);
        break;
      case 429:
        ElMessage.error((message || '请求过于频繁，请稍后重试') + suffix);
        break;
      default:
        ElMessage.error((message || `请求失败（${status}）`) + suffix);
        break;
    }
    return Promise.reject(error);
  },
);

export default http;
