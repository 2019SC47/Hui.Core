/**
 * 登录接口模块。
 *
 * 当前 Core 的 Identity / OpenIddict 未完成，此处为 mock 适配边界：
 * 接口签名即最终形态，就绪后仅替换内部实现为真实 HTTP 调用，调用方不动。
 */

export interface LoginResult {
  token: string;
  refreshToken: string;
}

export interface UserInfo {
  id: string;
  userName: string;
  displayName: string;
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function login(userName: string, password: string): Promise<LoginResult> {
  // Core 就绪后替换为 POST /api/v1/auth/login
  await delay(300);
  if (!userName || !password) {
    throw new Error('请输入用户名和密码');
  }
  return {
    token: `mock-token-${Date.now()}`,
    refreshToken: `mock-refresh-${Date.now()}`,
  };
}

export async function tryRefreshToken(): Promise<boolean> {
  // Core 就绪后替换为 POST /api/v1/auth/refresh，mock 阶段固定失败引导重新登录
  await delay(200);
  return false;
}

export async function fetchUserInfo(): Promise<UserInfo> {
  // Core 就绪后替换为 GET /api/v1/auth/user-info
  await delay(200);
  return {
    id: 'mock',
    userName: 'demo',
    displayName: '演示用户',
  };
}

export async function logout(): Promise<void> {
  // Core 就绪后替换为 POST /api/v1/auth/logout
  await delay(100);
}
