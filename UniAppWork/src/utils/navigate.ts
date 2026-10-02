export const LOGIN_PAGE = '/pages/login/login';

const HOME_PAGE = '/pages/index/index';

interface RoutePage {
  route?: string;
  options?: Record<string, string | undefined>;
}

function currentPath(): string {
  const pages = getCurrentPages() as unknown as RoutePage[];
  const current = pages[pages.length - 1];

  return current?.route ? `/${current.route}` : '';
}

/** 详情页的 id 在 query 里，登录后要回到同一篇内容，不能只带路由。 */
function currentFullPath(): string {
  const pages = getCurrentPages() as unknown as RoutePage[];
  const current = pages[pages.length - 1];
  if (!current?.route) {
    return '';
  }

  const query = Object.entries(current.options ?? {})
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return `/${current.route}${query ? `?${query}` : ''}`;
}

export function navigateTo(url: string): void {
  uni.navigateTo({ url });
}

/** TabBar 页面只能用 switchTab 跳转。 */
export function switchTab(url: string): void {
  uni.switchTab({ url });
}

/** 页面栈为空时（小程序直接深链进入）回到首页，避免返回手势无响应。 */
export function navigateBack(delta = 1): void {
  if (getCurrentPages().length > delta) {
    uni.navigateBack({ delta });
    return;
  }

  uni.reLaunch({ url: HOME_PAGE });
}

/** 登录/登出后整站重启式回工作台：工作台是 TabBar 页，navigateTo 到不了，reLaunch 两边都可用。 */
export function relaunchHome(): void {
  uni.reLaunch({ url: HOME_PAGE });
}

/** 会话过期时多个请求可能同时失败，只允许跳转一次登录页。 */
export function gotoLogin(redirectUrl?: string): void {
  if (currentPath() === LOGIN_PAGE) {
    return;
  }

  const target = redirectUrl ?? currentFullPath();
  const query = target && target !== LOGIN_PAGE ? `?redirect=${encodeURIComponent(target)}` : '';

  uni.navigateTo({ url: `${LOGIN_PAGE}${query}` });
}
