const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** 小程序没有 atob，这里只解码 JWT payload 需要的 Base64Url 段。 */
function decodeBase64Url(input: string): string {
  let output = '';
  let buffer = 0;
  let bits = 0;

  for (const char of input) {
    const index = BASE64_CHARS.indexOf(char === '-' ? '+' : char === '_' ? '/' : char);
    if (index < 0) {
      continue;
    }

    buffer = (buffer << 6) | index;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }

  return output;
}

/**
 * Core 暂未提供当前用户接口，用户 Id 只能从 Access Token 声明取。
 * 仅用于界面归属判断（能否编辑/删除），服务端仍是唯一权限来源。
 */
export function readUserId(token: string): string {
  const [, payload] = token.split('.');

  if (!payload) {
    return '';
  }

  try {
    const claims = JSON.parse(decodeBase64Url(payload)) as Record<string, unknown>;
    const value = claims.Uid ?? claims.uid ?? claims.sub;

    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}
