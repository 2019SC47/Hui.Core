import axios from 'axios';
import { showToast } from 'vant';

import { useAuthStore } from '@/stores/auth';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 认证接口自身失败时直接走业务处理，不触发 401 刷新重放 */
    skipAuthRefresh?: boolean;
    /** 后台补报类请求（如播放进度）失败时保持静默，不弹 Toast 打断当前操作 */
    silentError?: boolean;
    /** 刷新成功后已经重放过的请求：再次 401 说明不是 Token 过期，继续刷新只会白白消耗服务端轮换的 Refresh Token */
    authRetried?: boolean;
    /** 请求发出时的会话代数，响应回来时代数已变说明它属于上一个账号的会话，结果必须丢弃 */
    sessionGeneration?: number;
  }
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 30000,
});

http.interceptors.request.use((config) => {
  const auth = useAuthStore();
  config.sessionGeneration = auth.sessionGeneration;
  if (auth.token) {
    config.headers.Authorization = `Bearer ${auth.token}`;
  }
  return config;
});

let refreshingPromise: Promise<boolean> | null = null;

/** 已完成失效结算的会话代数；代数从 0 起递增，-1 表示还没有结算过 */
let expiredGeneration = -1;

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

/**
 * 从被 reject 的请求错误里取给用户看的失败原因：优先服务端原文，其次状态码，最后兜底文案。
 * 拦截器 Toast 之外，需要把失败显示在行内状态位（如地址级联某一层）的调用方也用它，
 * 避免各处再各自解析一遍 axios 的 error 形状。
 */
export function resolveErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const fromBody = extractMessage(error.response?.data);
    if (fromBody) {
      return fromBody;
    }
    const status = error.response?.status;
    if (status) {
      return `请求失败（${status}）`;
    }
    return error.message || '网络异常，请稍后重试';
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return '加载失败';
}

/**
 * Core 的「读不到」走 SuccessOrNotFound：404 是空响应体，拦截器只剩状态码。
 * 详情页需要把「不存在或已下线」和「网络失败」分开呈现时用它，不要靠文案猜。
 */
export function isNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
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

/**
 * 会话已切换时丢弃响应用的新建轻量 Error，而不是复用原 AxiosError：
 * 成功臂手上只有 Response 根本没有 error，两条臂必须给出同一种可识别的 reject 值；
 * 同时不把旧账号的响应体和状态码透给调用方，避免页面按上一会话的数据继续处理。
 */
function createStaleSessionError(): Error & { staleSession: true } {
  const error = new Error('会话已切换，响应已丢弃') as Error & { staleSession: true };
  error.staleSession = true;
  return error;
}

function isStaleSession(config?: import('axios').AxiosRequestConfig) {
  const requestGeneration = config?.sessionGeneration;
  return requestGeneration !== undefined && requestGeneration !== useAuthStore().sessionGeneration;
}

/**
 * 会话失效结算：同一代会话只执行一次 reset + 跳登录，其余等待者拿到同一个失效结论各自 reject。
 * 并发 401 各自 reset 会触发多次 vue-router 重复导航告警，redirect query 也会被最后一次覆盖。
 */
async function expireSession(sessionGeneration: number): Promise<never> {
  if (sessionGeneration !== expiredGeneration) {
    expiredGeneration = sessionGeneration;
    const auth = useAuthStore();
    auth.reset();
    const { default: router } = await import('@/router');
    await router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
  }
  return Promise.reject(new Error('登录已过期，请重新登录'));
}

async function handleUnauthorized(config: import('axios').InternalAxiosRequestConfig) {
  const auth = useAuthStore();
  const requestGeneration = config.sessionGeneration ?? auth.sessionGeneration;

  if (config.authRetried) {
    return expireSession(requestGeneration);
  }

  refreshingPromise ??= auth.refreshTokens().finally(() => {
    refreshingPromise = null;
  });
  const refreshed = await refreshingPromise;
  if (!refreshed) {
    return expireSession(requestGeneration);
  }

  config.authRetried = true;
  delete config.headers.Authorization;
  return http(config);
}

http.interceptors.response.use(
  (response) => {
    // 退出登录后才回来的响应仍属于旧账号，静默丢弃比写进界面更安全
    if (isStaleSession(response.config)) {
      return Promise.reject(createStaleSessionError());
    }
    return unwrapResponse(response.data);
  },
  async (error) => {
    if (isStaleSession(error.config)) {
      return Promise.reject(createStaleSessionError());
    }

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
