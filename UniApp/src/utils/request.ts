import { API_BASE_URL, API_PATHS, REQUEST_TIMEOUT } from '@/config';
import {
  ApiError,
  StaleApiError,
  type AbpErrorResult,
  type ApiResponse,
  type AuthTokens,
  type ProblemDetails,
} from '@/api/types';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getSessionGeneration,
  isAccessTokenExpired,
  saveSession,
} from '@/utils/token';
import { gotoLogin } from '@/utils/navigate';
import { clearNotificationBadge } from '@/utils/notification-badge';

/** 微信小程序不支持 PATCH，方法集合按各端交集收敛。 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface RequestOptions {
  url: string;
  method?: HttpMethod;
  /** GET 会作为查询参数发送，其他方法作为 JSON 请求体发送。 */
  data?: Record<string, unknown>;
  header?: Record<string, string>;
  /** 登录、刷新等接口不携带已有 Token。 */
  anonymous?: boolean;
  timeout?: number;
  /** 内部字段：本轮已做过预刷新或 401 重放，避免循环。 */
  retried?: boolean;
}

function resolveUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${API_BASE_URL}${url}`;
}

function toApiError(statusCode: number, body: unknown, headerTraceId?: string): ApiError {
  const problem = body as (ProblemDetails & AbpErrorResult & Partial<ApiResponse<unknown>>) | null;
  const message =
    problem?.msg ||
    problem?.error?.message ||
    problem?.error?.details ||
    problem?.detail ||
    problem?.title ||
    `请求失败（HTTP ${statusCode}）`;
  const traceId = headerTraceId || problem?.traceId;

  return new ApiError(statusCode, message, problem?.code ?? problem?.error?.code, traceId);
}

function unwrapResponse<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'code' in body && 'data' in body) {
    return (body as ApiResponse<T>).data;
  }
  return body as T;
}

function readTraceId(header: Record<string, unknown> | undefined): string | undefined {
  if (!header) {
    return undefined;
  }

  const matched = Object.keys(header).find((key) => key.toLowerCase() === 'x-trace-id');

  return matched ? String(header[matched]) : undefined;
}

/**
 * Refresh Token 由服务端轮换且旧值立即失效，同一时刻只允许一次刷新，
 * 其余请求等待同一个结果。
 */
let refreshPromise: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = performRefresh().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function performRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return false;
  }

  try {
    const tokens = await sendRequest<AuthTokens>(
      { url: API_PATHS.refreshToken, method: 'POST', data: { refreshToken }, anonymous: true },
      true
    );

    saveSession(tokens);
    return true;
  } catch (error) {
    console.warn('[刷新 Token 失败]', error);
    return false;
  }
}

/**
 * 会话失效的统一结算：清理本地会话并跳登录页，再抛出错误给调用方。
 * 并发请求共享同一个 refreshSession() Promise，用它的对象身份做幂等标记，
 * 一个刷新周期只结算一次；否则 N 个 401 会读写 N 遍 storage、重复 navigateTo。
 * 其余等待者仍然各自拿到错误 reject，不会出现永久悬挂的 Promise。
 */
let expiredSettledFor: Promise<boolean> | null = null;

function expireSession(error: unknown, refreshCycle: Promise<boolean>): never {
  if (expiredSettledFor !== refreshCycle) {
    expiredSettledFor = refreshCycle;
    clearSession();
    // 会话失效后 tabBar 角标还挂着上一个账号的未读数，重新登录前必须先摘掉
    clearNotificationBadge();
    gotoLogin();
  }

  throw error;
}

function sendRequest<T>(options: RequestOptions, skipAuthHandling = false): Promise<T> {
  if (!skipAuthHandling && !options.anonymous && !options.retried && isAccessTokenExpired()) {
    const refreshCycle = refreshSession();

    // 刷新失败说明 Refresh Token 已经失效，本地只剩旧 Access Token，
    // 此时仍重放就必然再吃一次 401，而这条重放带 retried 不会再进兜底分支，
    // 失效会话既不清理也不跳登录，用户只看到一句 401 文案。
    return refreshCycle.then((refreshed) => {
      if (!refreshed) {
        return expireSession(new ApiError(401, '登录已失效，请重新登录。'), refreshCycle);
      }

      return sendRequest<T>({ ...options, retried: true }, skipAuthHandling);
    });
  }

  const header: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.header,
  };

  if (!options.anonymous) {
    const accessToken = getAccessToken();
    if (accessToken) {
      header.Authorization = `Bearer ${accessToken}`;
    }
  }

  const startedGeneration = getSessionGeneration();

  return new Promise<T>((resolve, reject) => {
    uni.request({
      url: resolveUrl(options.url),
      method: options.method ?? 'GET',
      data: options.data,
      header,
      timeout: options.timeout ?? REQUEST_TIMEOUT,
      dataType: 'json',
      success: (response) => {
        // 响应期间会话被清理或切换过，这份数据属于上一个账号，静默丢弃不弹提示。
        if (startedGeneration !== getSessionGeneration()) {
          reject(new StaleApiError(startedGeneration));
          return;
        }

        const traceId = readTraceId(response.header);

        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(unwrapResponse<T>(response.data));
          return;
        }

        reject(toApiError(response.statusCode, response.data, traceId));
      },
      fail: (error) => {
        if (startedGeneration !== getSessionGeneration()) {
          reject(new StaleApiError(startedGeneration));
          return;
        }

        const timedOut = Boolean(error.errMsg?.includes('timeout'));
        reject(new ApiError(0, timedOut ? '请求超时，请稍后重试' : '网络异常，请检查网络'));
      },
    });
  }).catch(async (error: unknown) => {
    const canRefresh =
      !skipAuthHandling && error instanceof ApiError && error.isUnauthorized && !options.retried;

    if (!canRefresh) {
      throw error;
    }

    const refreshCycle = refreshSession();

    if (await refreshCycle) {
      return sendRequest<T>({ ...options, retried: true }, skipAuthHandling);
    }

    return expireSession(error, refreshCycle);
  });
}

/** 业务代码统一通过该方法访问后端，成功直接拿到 Core 返回的 DTO。 */
export function request<T>(options: RequestOptions): Promise<T> {
  return sendRequest<T>(options);
}

/**
 * 未选的筛选条件不出现在查询串里。uni.request 会把 undefined 序列化成 `key=`，
 * 而服务端对 `Guid?` / `bool` 的空串绑定并不可靠，缺省才是「不筛选」。
 */
function toQuery(params?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!params) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
}

export function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return request<T>({ url, method: 'GET', data: toQuery(params) });
}

export function post<T>(url: string, data?: Record<string, unknown>): Promise<T> {
  return request<T>({ url, method: 'POST', data });
}

export function put<T>(url: string, data?: Record<string, unknown>): Promise<T> {
  return request<T>({ url, method: 'PUT', data });
}

export function del<T>(url: string): Promise<T> {
  return request<T>({ url, method: 'DELETE' });
}
