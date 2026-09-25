export const LOGIN_PAGE = '/pages/login/login';

const HOME_PAGE = '/pages/index/index';

interface RoutePage {
  route?: string;
}

function currentPath(): string {
  const pages = getCurrentPages() as unknown as RoutePage[];
  const current = pages[pages.length - 1];

  return current?.route ? `/${current.route}` : '';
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

/** 会话过期时多个请求可能同时失败，只允许跳转一次登录页。 */
export function gotoLogin(redirectUrl?: string): void {
  if (currentPath() === LOGIN_PAGE) {
    return;
  }

  const target = redirectUrl ?? currentPath();
  const query = target && target !== LOGIN_PAGE ? `?redirect=${encodeURIComponent(target)}` : '';

  uni.navigateTo({ url: `${LOGIN_PAGE}${query}` });
}
