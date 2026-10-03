/** 与 Core 的分页请求 / 返回模型对齐（camelCase JSON）。 */
export interface PageRequest {
  pageIndex: number;
  pageSize: number;
}

/**
 * Core 在列表与详情里内联的作者字段。博客 / 论坛的主题用 `authorId`，
 * 动态用 `userId`，昵称头像一律叫 `authorName` / `authorAvatar`。
 * Video 等集群无作者资料时直接下发 null，这里放宽空值形态。
 */
export interface InlinedAuthorFields {
  authorId?: string;
  userId?: string;
  authorName?: string | null;
  authorAvatar?: string | null;
}

export interface PageResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
}

/**
 * 对应 Core `framework/Hui.Core.Domain.Shared/Content/MentionModels.cs` 的 MentionInput。
 * `startIndex` 是 UTF-16 码元下标，与 JS 字符串下标同宽，代理对（emoji）不需要折算。
 */
export interface MentionInput {
  userId: string;
  startIndex: number;
  displayText: string;
}

/** 服务端校验后回读的 MentionDto：多一个 length，前端按它切片渲染，不自己数。 */
export interface MentionDto {
  userId: string;
  startIndex: number;
  length: number;
  displayText: string;
}

export interface ApiResponse<T> {
  success: boolean;
  msg: string;
  code: number;
  data: T;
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
    readonly code?: number | string,
    readonly traceId?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

/**
 * 会话代数变更后到达的过期响应。用独立子类而不是给 ApiError 加 stale 标记：
 * 它只由请求层产生、只用于丢弃，独立类型能让 toastError 一处判断，
 * 也避免所有构造 ApiError 的地方都要考虑这个字段。
 */
export class StaleApiError extends ApiError {
  constructor(readonly staleGeneration: number) {
    // 少数页面会直接把 message 当错误文案显示，这里写成用户能看懂的话而不是内部术语。
    super(0, '请求已失效，请重新加载');
    this.name = 'StaleApiError';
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
