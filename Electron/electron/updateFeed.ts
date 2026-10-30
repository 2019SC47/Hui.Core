const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1']);

/** electron-builder 生成的 app-update.yml 只有一行 url 字段需要读取 */
export function parseUpdateFeedUrl(yml: string): string | null {
  const match = yml.match(/^\s*url:\s*['"]?([^'"\s]+)['"]?\s*$/m);
  return match?.[1] ?? null;
}

/** localhost 占位源视为未配置，避免安装后的客户端每次启动都去请求本机并报错 */
export function isUpdateFeedConfigured(feedUrl: string | null | undefined): boolean {
  if (!feedUrl) {
    return false;
  }
  try {
    return !LOOPBACK_HOSTS.has(new URL(feedUrl).hostname.toLowerCase());
  } catch {
    return false;
  }
}
