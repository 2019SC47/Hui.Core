import axios from 'axios';
import { ElMessage } from 'element-plus';

import { tryRefreshToken } from '@/api/modules/auth';
import { useAuthStore } from '@/stores/auth';

/**
 * 约定对齐 Core/API基础约定.md：
 * - 成功直接返回 DTO，无统一 Result 包装；
 * - 错误走 HTTP 状态码 + ABP 错误模型 / problem+json；
 * - 每个响应带 X-Trace-Id。
 */
const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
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

function extractMessage(data: unknown): string {
  if (!data || typeof data !== 'object') {
    return '';
  }
  const record = data as Record<string, unknown>;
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
  refreshingPromise ??= tryRefreshToken().finally(() => {
    refreshingPromise = null;
  });
  const refreshed = await refreshingPromise;
  if (!refreshed) {
    auth.reset();
    await redirectToLogin();
    return Promise.reject(new Error('登录已过期，请重新登录'));
  }
  delete config.headers.Authorization;
  return http(config);
}

http.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    if (!error.response) {
      ElMessage.error('网络异常，请稍后重试');
      return Promise.reject(error);
    }

    const { status, data, headers } = error.response;
    const traceId = headers?.['x-trace-id'];
    const suffix = traceId ? `（TraceId: ${traceId}）` : '';

    if (status === 401) {
      return handleUnauthorized(error.config);
    }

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
