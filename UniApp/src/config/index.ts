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

/**
 * ChatHub 与 API 同源部署在 Core Host 根下（契约见 agents交流 20260926-133500）。
 * 只给 SignalR 用：WebSocket 地址由 SDK 按 http/https 自动换算，这里保持站点 URL。
 */
export const CHAT_HUB_URL = API_BASE_URL ? `${API_BASE_URL}/hubs/chat` : '/hubs/chat';

export const API_PATHS = {
  healthLive: '/health/live',
  login: '/api/v1/auth/login',
  register: '/api/v1/auth/register',
  refreshToken: '/api/v1/auth/refresh',
  logout: '/api/v1/auth/logout',
  changePassword: '/api/v1/auth/password',
  logoutAll: '/api/v1/auth/logout-all',
  deactivate: '/api/v1/auth/deactivate',
  /** 扫码登录的移动端环节：扫到网页二维码后依次 scan → confirm / cancel。 */
  qrLogin: {
    scan: '/api/v1/auth/qr/scan',
    confirm: '/api/v1/auth/qr/confirm',
    cancel: '/api/v1/auth/qr/cancel',
  },
  reports: '/api/v1/reports',
  notifications: '/api/v1/notifications',
  search: {
    root: '/api/v1/search',
    history: '/api/v1/search/history',
    hot: '/api/v1/search/hot',
    suggestions: '/api/v1/search/suggestions',
  },
  notificationUnreadCount: '/api/v1/notifications/unread-count',
  notificationUnreadSummary: '/api/v1/notifications/unread-summary',
  notificationItem: (id: string) => `/api/v1/notifications/${id}`,
  notificationRead: (id: string) => `/api/v1/notifications/${id}/read`,
  notificationDeleteRead: '/api/v1/notifications/read',
  notificationReadAll: '/api/v1/notifications/read-all',
  profile: '/api/v1/profile',
  usersBatch: '/api/v1/users/batch',
  storage: {
    files: '/api/v1/storage/files',
  },
  disk: {
    entriesPage: '/api/v1/disk/entries/page',
    folders: '/api/v1/disk/folders',
    files: '/api/v1/disk/files',
    fileContent: (id: string) => `/api/v1/disk/files/${id}/content`,
    entry: (id: string) => `/api/v1/disk/entries/${id}`,
    renameEntry: (id: string) => `/api/v1/disk/entries/${id}/rename`,
    moveEntry: (id: string) => `/api/v1/disk/entries/${id}/move`,
    recycleBin: '/api/v1/disk/recycle-bin',
    recycleEntry: (id: string) => `/api/v1/disk/recycle-bin/${id}`,
    restoreEntry: (id: string) => `/api/v1/disk/recycle-bin/${id}/restore`,
    shares: '/api/v1/disk/shares',
    share: (id: string) => `/api/v1/disk/shares/${id}`,
    usage: '/api/v1/disk/usage',
    /** 匿名分享读取：收件人凭 token 访问，不需要登录。 */
    publicShare: (token: string) => `/api/v1/disk/public/${token}`,
    publicShareContent: (token: string, id: string) => `/api/v1/disk/public/${token}/files/${id}/content`,
  },
  blog: {
    posts: '/api/v1/blog/posts',
    mine: '/api/v1/blog/mine',
    favorites: '/api/v1/blog/favorites',
    post: (id: string) => `/api/v1/blog/posts/${id}`,
    savePost: '/api/v1/blog/posts/save',
    comments: (postId: string) => `/api/v1/blog/posts/${postId}/comments`,
    comment: (id: string) => `/api/v1/blog/comments/${id}`,
    commentLike: (id: string) => `/api/v1/blog/comments/${id}/like`,
    like: (postId: string) => `/api/v1/blog/posts/${postId}/like`,
    favorite: (postId: string) => `/api/v1/blog/posts/${postId}/favorite`,
    tags: '/api/v1/blog/tags',
  },
  forum: {
    boards: '/api/v1/forum/boards',
    boardTree: '/api/v1/forum/boards/tree',
    subscribedBoards: '/api/v1/forum/boards/subscribed',
    subscribe: (boardId: string) => `/api/v1/forum/boards/${boardId}/subscribe`,
    topics: '/api/v1/forum/topics',
    favorites: '/api/v1/forum/favorites',
    topic: (id: string) => `/api/v1/forum/topics/${id}`,
    saveTopic: '/api/v1/forum/topics/save',
    replies: (topicId: string) => `/api/v1/forum/topics/${topicId}/replies`,
    reply: (id: string) => `/api/v1/forum/replies/${id}`,
    like: (topicId: string) => `/api/v1/forum/topics/${topicId}/like`,
    favorite: (topicId: string) => `/api/v1/forum/topics/${topicId}/favorite`,
    /** 主题绑定的投票：未绑定回 null */
    poll: (id: string) => `/api/v2/forum/topics/${id}/poll`,
    /** 把已有投票绑到主题下，目标须存在且当前用户是作者 */
    bindPoll: (topicId: string, pollId: string) => `/api/v2/forum/topics/${topicId}/polls/${pollId}`,
  },
  /**
   * Core 的 Topic 是横跨博客 / 论坛 / 动态 / 视频的话题聚合，和论坛的「主题」不是一回事，
   * 所以页面与目录一律用 hashtag 命名。列表与聚合内容都是游标流，没有页码也没有 totalCount。
   * 新建走 list 的 POST，编辑走 detail 的 PUT。
   */
  topic: {
    list: '/api/v2/topics',
    detail: (id: string) => `/api/v2/topics/${id}`,
    contents: (id: string) => `/api/v2/topics/${id}/contents`,
    follow: (id: string) => `/api/v2/topics/${id}/follow`,
  },
  /**
   * Core CircleController（`api/v2/circles`）。列表与成员都是 (时间, Id) 双键游标流，
   * 没有页码也没有 totalCount。加入 open 直接进、application 生成待审申请。
   */
  circle: {
    list: '/api/v2/circles',
    detail: (id: string) => `/api/v2/circles/${id}`,
    members: (id: string) => `/api/v2/circles/${id}/members`,
    join: (id: string) => `/api/v2/circles/${id}/join`,
    leave: (id: string) => `/api/v2/circles/${id}/leave`,
    joinRequests: (id: string) => `/api/v2/circles/${id}/join-requests`,
    review: (id: string, requestId: string) => `/api/v2/circles/${id}/join-requests/${requestId}/review`,
    memberRole: (id: string, userId: string) => `/api/v2/circles/${id}/members/${userId}/role`,
    memberRemove: (id: string, userId: string) => `/api/v2/circles/${id}/members/${userId}`,
    close: (id: string) => `/api/v2/circles/${id}/close`,
    transferOwner: (id: string) => `/api/v2/circles/${id}/owner/transfer`,
    latestPoll: (id: string) => `/api/v2/circles/${id}/polls/latest`,
    bindPoll: (id: string, pollId: string) => `/api/v2/circles/${id}/polls/${pollId}`,
  },
  /**
   * Core PollController（`api/v2/polls`）。Poll 挂在论坛主题与空间帖子下：
   * 绑定端点 GET 回 Guid? pollId（未绑定 null），再取投票详情。
   */
  poll: {
    create: '/api/v2/polls',
    detail: (id: string) => `/api/v2/polls/${id}`,
    ballots: (id: string) => `/api/v2/polls/${id}/ballots`,
    myBallot: (id: string) => `/api/v2/polls/${id}/my-ballot`,
    result: (id: string) => `/api/v2/polls/${id}/result`,
    publish: (id: string) => `/api/v2/polls/${id}/publish`,
    close: (id: string) => `/api/v2/polls/${id}/close`,
  },
  space: {
    posts: '/api/v1/space/posts',
    savePost: '/api/v1/space/posts/save',
    post: (id: string) => `/api/v1/space/posts/${id}`,
    poll: (id: string) => `/api/v2/space/posts/${id}/poll`,
    /** 把已有投票绑到动态下，目标须存在且当前用户是作者 */
    bindPoll: (postId: string, pollId: string) => `/api/v2/space/posts/${postId}/polls/${pollId}`,
    comments: (postId: string) => `/api/v1/space/posts/${postId}/comments`,
    comment: (id: string) => `/api/v1/space/comments/${id}`,
    like: (postId: string) => `/api/v1/space/posts/${postId}/like`,
    favorite: (postId: string) => `/api/v1/space/posts/${postId}/favorite`,
  },
  /**
   * Core FeedController（`api/v2/feed`，FEED0）。home 是 For You 推荐流、following 是关注作者时间流，
   * 两者都是游标流：没有页码也没有 totalCount。home 匿名可读（服务端 userId 走可空 TryGetUserId），
   * following 是 [Authorize]。v1 的 `recommend/home` 与这里同源，客户端统一走 v2 入口。
   */
  feed: {
    home: '/api/v2/feed/home',
    following: '/api/v2/feed/following',
  },
  /** 行为埋点与「不感兴趣」仍在 RecommendController（`api/v1/recommend`），两个端点都 [Authorize]。 */
  recommend: {
    events: '/api/v1/recommend/events/batch',
    hide: (contentType: string, contentId: string) =>
      `/api/v1/recommend/items/${contentType}/${contentId}/hide`,
  },
  me: {
    likes: '/api/v1/me/likes',
    likeCounts: '/api/v1/me/likes/counts',
    favorites: '/api/v1/me/favorites',
    favoriteCounts: '/api/v1/me/favorites/counts',
    history: '/api/v1/me/history',
    historyCounts: '/api/v1/me/history/counts',
    historyItem: (contentType: string, contentId: string) =>
      `/api/v1/me/history/${contentType}/${contentId}`,
    replies: '/api/v1/me/replies',
    replyCounts: '/api/v1/me/replies/counts',
    drafts: '/api/v1/me/drafts',
    draftCounts: '/api/v1/me/drafts/counts',
    folders: '/api/v1/me/favorite-folders',
    /** 某内容当前归入了哪些文件夹，回显勾选用；返回 List<Guid>。 */
    folderIdsByContent: '/api/v1/me/favorite-folders/by-content',
    folder: (id: string) => `/api/v1/me/favorite-folders/${id}`,
    folderItems: (id: string) => `/api/v1/me/favorite-folders/${id}/items`,
    folderItem: (id: string, contentType: string, contentId: string) =>
      `/api/v1/me/favorite-folders/${id}/items/${contentType}/${contentId}`,
  },
  social: {
    users: '/api/v1/social/users',
    friends: '/api/v1/social/friends',
    friendsPage: '/api/v1/social/friends/page',
    friend: (friendId: string) => `/api/v1/social/friends/${friendId}`,
    friendState: (userId: string) => `/api/v1/social/friends/${userId}/state`,
    groupsSummary: '/api/v1/social/groups/summary',
    saveGroup: '/api/v1/social/groups/save',
    group: (id: string) => `/api/v1/social/groups/${id}`,
    blocks: '/api/v1/social/blocks',
    blocksPage: '/api/v1/social/blocks/page',
    block: (userId: string) => `/api/v1/social/blocks/${userId}`,
    requests: '/api/v1/social/requests',
    requestsReceived: '/api/v1/social/requests/received',
    requestsSent: '/api/v1/social/requests/sent',
    requestAction: (id: string, action: 'accept' | 'reject' | 'cancel') => `/api/v1/social/requests/${id}/${action}`,
    following: (userId: string) => `/api/v1/social/following/${userId}`,
    followings: (userId: string) => `/api/v1/social/users/${userId}/following`,
    followers: (userId: string) => `/api/v1/social/users/${userId}/followers`,
    followStats: (userId: string) => `/api/v1/social/users/${userId}/follow-stats`,
    followState: (userId: string) => `/api/v1/social/users/${userId}/follow-state`,
  },
  member: {
    profile: '/api/v1/member/profile',
    checkin: '/api/v1/member/checkin',
    checkins: '/api/v1/member/checkins',
    account: '/api/v1/member/account',
    flows: '/api/v1/member/account/flows',
  },
  podcast: {
    categories: '/api/v1/podcasts/categories',
    list: '/api/v1/podcasts',
    /** 我创建的专辑（含草稿），需登录，服务端按 AuthorId 过滤。 */
    mine: '/api/v1/podcasts/mine',
    detail: (id: string) => `/api/v1/podcasts/${id}`,
    episodes: (id: string) => `/api/v1/podcasts/${id}/episodes`,
    /** 单条单集，未发布只有专辑作者可读，否则 404。 */
    episode: (id: string, episodeId: string) => `/api/v1/podcasts/${id}/episodes/${episodeId}`,
    play: (episodeId: string) => `/api/v1/podcasts/episodes/${episodeId}/play`,
    subscribe: (id: string) => `/api/v1/podcasts/${id}/subscribe`,
    subscriptions: '/api/v1/podcasts/subscriptions',
    /** 专辑的新建与编辑共用同一个端点，服务端按 body 里的 id 是否为空区分。 */
    save: '/api/v1/podcasts/save',
    saveEpisode: (id: string) => `/api/v1/podcasts/${id}/episodes/save`,
    deleteEpisode: (id: string, episodeId: string) => `/api/v1/podcasts/${id}/episodes/${episodeId}`,
  },
  video: {
    categories: '/api/v1/videos/categories',
    list: '/api/v1/videos',
    detail: (id: string) => `/api/v1/videos/${id}`,
    mine: '/api/v1/videos/mine',
    favorites: '/api/v1/videos/favorites',
    play: (id: string) => `/api/v1/videos/${id}/play`,
    progress: (id: string) => `/api/v1/videos/${id}/progress`,
    like: (id: string) => `/api/v1/videos/${id}/like`,
    favorite: (id: string) => `/api/v1/videos/${id}/favorite`,
    comments: (videoId: string) => `/api/v1/videos/${videoId}/comments`,
    comment: (id: string) => `/api/v1/videos/comments/${id}`,
    commentTop: (id: string) => `/api/v1/videos/comments/${id}/top`,
    commentLike: (id: string) => `/api/v1/videos/comments/${id}/like`,
    danmaku: (videoId: string) => `/api/v1/videos/${videoId}/danmaku`,
    danmakuItem: (id: string) => `/api/v1/videos/danmaku/${id}`,
    danmakuEnabled: (id: string) => `/api/v1/videos/${id}/danmaku-enabled`,
  },
  shop: {
    categories: '/api/v1/mall/categories',
    ips: '/api/v1/mall/ips',
    /** 国家与行政区划字典，公开数据、无 Authorize；regions 支持 countryId / parentId 过滤。 */
    countries: '/api/v1/mall/countries',
    deliveryCompanies: '/api/v1/mall/delivery-companies',
    regions: '/api/v1/mall/regions',
    products: '/api/v1/mall/products',
    product: (id: string) => `/api/v1/mall/products/${id}`,
    favorite: (id: string) => `/api/v1/mall/products/${id}/favorite`,
    favorites: '/api/v1/mall/favorites',
    cart: '/api/v1/mall/cart',
    cartItem: (skuId: string) => `/api/v1/mall/cart/${skuId}`,
    addresses: '/api/v1/mall/addresses',
    saveAddress: '/api/v1/mall/addresses/save',
    address: (id: string) => `/api/v1/mall/addresses/${id}`,
    orders: '/api/v1/mall/orders',
    previewOrder: '/api/v1/mall/orders/preview',
    order: (id: string) => `/api/v1/mall/orders/${id}`,
    cancelOrder: (id: string) => `/api/v1/mall/orders/${id}/cancel`,
    completeOrder: (id: string) => `/api/v1/mall/orders/${id}/complete`,
    payOrder: (id: string) => `/api/v1/mall/orders/${id}/pay-balance`,
    paySimulatedOrder: (id: string) => `/api/v1/mall/orders/${id}/pay-simulated`,
    afterSales: '/api/v1/mall/after-sales',
    afterSaleItem: (id: string) => `/api/v1/mall/after-sales/${id}`,
    orderAfterSale: (id: string) => `/api/v1/mall/orders/${id}/after-sales`,
    afterSaleCancel: (id: string) => `/api/v1/mall/after-sales/${id}/cancel`,
  },
  chat: {
    sessions: '/api/v1/chat/sessions',
    rooms: '/api/v1/chat/rooms',
    private: '/api/v1/chat/private',
    groups: '/api/v1/chat/groups',
    roomJoin: (sessionId: string) => `/api/v1/chat/rooms/${sessionId}/join`,
    messages: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/messages`,
    messageSync: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/messages/sync`,
    members: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/members`,
    membersBatch: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/members/batch`,
    member: (sessionId: string, userId: string) => `/api/v1/chat/sessions/${sessionId}/members/${userId}`,
    myMemberNickname: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/members/me/nickname`,
    leave: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/leave`,
    session: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}`,
    sessionSettings: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/settings`,
    read: (sessionId: string, messageId: string) => `/api/v1/chat/sessions/${sessionId}/read/${messageId}`,
    ai: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/ai`,
    aiModel: (sessionId: string) => `/api/v1/chat/sessions/${sessionId}/ai/model`,
    aiRetry: (sessionId: string, sourceId: string) =>
      `/api/v1/chat/sessions/${sessionId}/ai/replies/${sourceId}/retry`,
    recall: (sessionId: string, messageId: string) =>
      `/api/v1/chat/sessions/${sessionId}/messages/${messageId}/recall`,
    attachment: (sessionId: string, messageId: string) =>
      `/api/v1/chat/sessions/${sessionId}/messages/${messageId}/file`,
  },
} as const;
