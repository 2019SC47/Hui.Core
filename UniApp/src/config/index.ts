const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '';

export const ENV_NAME = import.meta.env.MODE;

export const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, '');

export const REQUEST_TIMEOUT = 15000;

/** Access Token 到期前 60 秒视为过期，提前刷新避免请求正好落在边界上。 */
export const TOKEN_REFRESH_AHEAD_MS = 60000;

export const STORAGE_KEYS = {
  accessToken: 'aster:access-token',
  refreshToken: 'aster:refresh-token',
  accessTokenExpiresAt: 'aster:access-token-expires-at',
  refreshTokenExpiresAt: 'aster:refresh-token-expires-at',
  account: 'aster:account',
  userId: 'aster:user-id',
} as const;

/** 列表分页大小，与各列表页保持一致。 */
export const PAGE_SIZE = 20;

export const API_PATHS = {
  healthLive: '/health/live',
  login: '/api/v1/auth/login',
  refreshToken: '/api/v1/auth/refresh',
  // Core Storage 模块未实现，上传地址待定
  upload: '/api/v1/file/upload',
  profile: '/api/v1/profile',
  usersBatch: '/api/v1/users/batch',
  blog: {
    posts: '/api/v1/blog/posts',
    post: (id: string) => `/api/v1/blog/posts/${id}`,
    savePost: '/api/v1/blog/posts/save',
    comments: (postId: string) => `/api/v1/blog/posts/${postId}/comments`,
    comment: (id: string) => `/api/v1/blog/comments/${id}`,
    like: (postId: string) => `/api/v1/blog/posts/${postId}/like`,
    favorite: (postId: string) => `/api/v1/blog/posts/${postId}/favorite`,
    tags: '/api/v1/blog/tags',
  },
} as const;
