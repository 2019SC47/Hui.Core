/**
 * 从粘贴内容里取分享 token：接受裸提取码，也接受完整链接
 * （Core 的 /api/v1/disk/public/{token} 或客户端提取页 /disk/share/{token}）。
 * Core 侧 token 是 24 字节随机数的十六进制小写串，比对时也按小写，统一归一到小写。
 */
export function extractShareToken(input: string): string {
  const path = input.trim().split(/[?#]/)[0];

  return (path.split('/').filter(Boolean).pop() ?? '').toLowerCase();
}
