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
  profile: '/api/v1/profile',
  usersBatch: '/api/v1/users/batch',
  storage: {
    files: '/api/v1/storage/files',
  },
  blog: {
    posts: '/api/v1/blog/posts',
    favorites: '/api/v1/blog/favorites',
    post: (id: string) => `/api/v1/blog/posts/${id}`,
    savePost: '/api/v1/blog/posts/save',
    comments: (postId: string) => `/api/v1/blog/posts/${postId}/comments`,
    comment: (id: string) => `/api/v1/blog/comments/${id}`,
    like: (postId: string) => `/api/v1/blog/posts/${postId}/like`,
    favorite: (postId: string) => `/api/v1/blog/posts/${postId}/favorite`,
    tags: '/api/v1/blog/tags',
  },
  forum: {
    boardTree: '/api/v1/forum/boards/tree',
    topics: '/api/v1/forum/topics',
    favorites: '/api/v1/forum/favorites',
    topic: (id: string) => `/api/v1/forum/topics/${id}`,
    saveTopic: '/api/v1/forum/topics/save',
    replies: (topicId: string) => `/api/v1/forum/topics/${topicId}/replies`,
    reply: (id: string) => `/api/v1/forum/replies/${id}`,
    like: (topicId: string) => `/api/v1/forum/topics/${topicId}/like`,
    favorite: (topicId: string) => `/api/v1/forum/topics/${topicId}/favorite`,
  },
} as const;
