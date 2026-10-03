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
  authMe: '/api/v1/auth/me',
  orgsMine: '/api/v1/system/orgs/mine',
  orgsSwitch: '/api/v1/system/orgs/switch',
  refreshToken: '/api/v1/auth/refresh',
  logout: '/api/v1/auth/logout',
  changePassword: '/api/v1/auth/password',
  logoutAll: '/api/v1/auth/logout-all',
  /** 扫码登录的移动端环节：扫到网页二维码后依次 scan → confirm / cancel。 */
  qrLogin: {
    scan: '/api/v1/auth/qr/scan',
    confirm: '/api/v1/auth/qr/confirm',
    cancel: '/api/v1/auth/qr/cancel',
  },
  profile: '/api/v1/profile',
  usersBatch: '/api/v1/users/batch',
  storage: {
    files: '/api/v1/storage/files',
  },
  notifications: {
    list: '/api/v1/notifications',
    unreadCount: '/api/v1/notifications/unread-count',
    read: (id: string) => `/api/v1/notifications/${id}/read`,
    readAll: '/api/v1/notifications/read-all',
    item: (id: string) => `/api/v1/notifications/${id}`,
  },
  workflow: {
    myPending: '/api/v1/workflow/tasks/my-pending',
    myCompleted: '/api/v1/workflow/tasks/my-completed',
    myInitiated: '/api/v1/workflow/tasks/my-initiated',
    approveTask: (id: string) => `/api/v1/workflow/tasks/${id}/approve`,
    rejectTask: (id: string) => `/api/v1/workflow/tasks/${id}/reject`,
    cancelInstance: (id: string) => `/api/v1/workflow/instances/${id}/cancel`,
    instance: (id: string) => `/api/v1/workflow/instances/${id}`,
    timeline: (id: string) => `/api/v1/workflow/instances/${id}/timeline`,
  },
  oa: {
    dashboard: '/api/v1/oa/dashboard',
    leaves: '/api/v1/oa/leaves',
    saveLeave: '/api/v1/oa/leaves/save',
    submitLeave: (id: string) => `/api/v1/oa/leaves/${id}/submit`,
    cancelLeave: (id: string) => `/api/v1/oa/leaves/${id}/cancel`,
    leave: (id: string) => `/api/v1/oa/leaves/${id}`,
    trips: '/api/v1/oa/trips',
    saveTrip: '/api/v1/oa/trips/save',
    submitTrip: (id: string) => `/api/v1/oa/trips/${id}/submit`,
    cancelTrip: (id: string) => `/api/v1/oa/trips/${id}/cancel`,
    trip: (id: string) => `/api/v1/oa/trips/${id}`,
    overtimes: '/api/v1/oa/overtimes',
    saveOvertime: '/api/v1/oa/overtimes/save',
    submitOvertime: (id: string) => `/api/v1/oa/overtimes/${id}/submit`,
    cancelOvertime: (id: string) => `/api/v1/oa/overtimes/${id}/cancel`,
    overtime: (id: string) => `/api/v1/oa/overtimes/${id}`,
    expenses: '/api/v1/oa/expenses',
    saveExpense: '/api/v1/oa/expenses/save',
    submitExpense: (id: string) => `/api/v1/oa/expenses/${id}/submit`,
    cancelExpense: (id: string) => `/api/v1/oa/expenses/${id}/cancel`,
    expense: (id: string) => `/api/v1/oa/expenses/${id}`,
    vehicles: '/api/v1/oa/vehicle-requests',
    vehicleOptions: '/api/v1/oa/vehicles',
    saveVehicle: '/api/v1/oa/vehicle-requests/save',
    submitVehicle: (id: string) => `/api/v1/oa/vehicle-requests/${id}/submit`,
    cancelVehicle: (id: string) => `/api/v1/oa/vehicle-requests/${id}/cancel`,
    vehicle: (id: string) => `/api/v1/oa/vehicle-requests/${id}`,
    sealOptions: '/api/v1/oa/seals',
    seals: '/api/v1/oa/seal-requests',
    saveSeal: '/api/v1/oa/seal-requests/save',
    submitSeal: (id: string) => `/api/v1/oa/seal-requests/${id}/submit`,
    cancelSeal: (id: string) => `/api/v1/oa/seal-requests/${id}/cancel`,
    seal: (id: string) => `/api/v1/oa/seal-requests/${id}`,
    supplyOptions: '/api/v1/oa/supplies',
    supplies: '/api/v1/oa/supply-requests',
    saveSupply: '/api/v1/oa/supply-requests/save',
    submitSupply: (id: string) => `/api/v1/oa/supply-requests/${id}/submit`,
    cancelSupply: (id: string) => `/api/v1/oa/supply-requests/${id}/cancel`,
    supply: (id: string) => `/api/v1/oa/supply-requests/${id}`,
    visitorHosts: '/api/v1/oa/visitor-hosts',
    visitors: '/api/v1/oa/visitor-requests',
    saveVisitor: '/api/v1/oa/visitor-requests/save',
    submitVisitor: (id: string) => `/api/v1/oa/visitor-requests/${id}/submit`,
    cancelVisitor: (id: string) => `/api/v1/oa/visitor-requests/${id}/cancel`,
    visitor: (id: string) => `/api/v1/oa/visitor-requests/${id}`,
    certificateOptions: '/api/v1/oa/certificates',
    certificatesLoans: '/api/v1/oa/certificate-loans',
    saveCertificateLoan: '/api/v1/oa/certificate-loans/save',
    submitCertificateLoan: (id: string) => `/api/v1/oa/certificate-loans/${id}/submit`,
    cancelCertificateLoan: (id: string) => `/api/v1/oa/certificate-loans/${id}/cancel`,
    certificateLoan: (id: string) => `/api/v1/oa/certificate-loans/${id}`,
    certificateBorrow: (id: string) => `/api/v1/oa/certificate-loans/${id}/borrow`,
    certificateReturn: (id: string) => `/api/v1/oa/certificate-loans/${id}/return`,
    assetOptions: '/api/v1/oa/assets',
    assetsLoans: '/api/v1/oa/asset-loans',
    saveAssetLoan: '/api/v1/oa/asset-loans/save',
    submitAssetLoan: (id: string) => `/api/v1/oa/asset-loans/${id}/submit`,
    cancelAssetLoan: (id: string) => `/api/v1/oa/asset-loans/${id}/cancel`,
    assetLoan: (id: string) => `/api/v1/oa/asset-loans/${id}`,
    assetBorrow: (id: string) => `/api/v1/oa/asset-loans/${id}/borrow`,
    assetReturn: (id: string) => `/api/v1/oa/asset-loans/${id}/return`,
  },
} as const;
