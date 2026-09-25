/** 与 Core 的分页请求 / 返回模型对齐（camelCase JSON）。 */
export interface PageRequest {
  pageIndex: number;
  pageSize: number;
}

export interface PageResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
}

/** 未处理异常由 Host 返回 application/problem+json。 */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  traceId?: string;
}

/** ABP 业务错误响应结构。 */
export interface AbpErrorResult {
  error?: {
    code?: string;
    message?: string;
    details?: string;
  };
  traceId?: string;
}

/** 客户端统一后的请求错误。 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly traceId?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

/** 对应 Core 的 TokenDto；refreshToken 每次刷新后会轮换，旧值立即失效。 */
export interface AuthTokens {
  /** 当前用户 Id，由服务端返回，客户端不再解析 JWT 声明。 */
  userId: string;
  tokenType: string;
  accessToken: string;
  /** Access Token 有效秒数。 */
  expiresIn: number;
  refreshToken: string;
  /** UTC 时间。 */
  refreshTokenExpiresAt: string;
}
