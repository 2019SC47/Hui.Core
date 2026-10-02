import { PLATFORM } from '@/platform';

/** 扫码登录二维码的内容前缀，与 Core `QrLoginService` 生成的 QrContent 一一对应。 */
const QR_LOGIN_PREFIX = 'aster://login?';

export const QR_LOGIN_CONFIRM_PAGE = '/pages/login/qr-confirm';

/** 只有微信小程序有条件编译出的相机扫码能力，其余端（含 H5）不出现扫一扫入口。 */
export const QR_LOGIN_SCAN_SUPPORTED = PLATFORM === 'mp-weixin';

/**
 * 二维码内容先到先校：点开扫一扫的可能是任意二维码，
 * 前缀不匹配就返回 null，由调用方提示，而不是把脏 token 打到接口上。
 */
export function parseQrLoginToken(content: string): string | null {
  const text = content.trim();
  if (!text.startsWith(QR_LOGIN_PREFIX)) {
    return null;
  }

  const pair = text
    .slice(QR_LOGIN_PREFIX.length)
    .split('&')
    .map((item) => item.split('='))
    .find((item) => item[0] === 't');

  const token = pair?.[1];
  return token ? decodeURIComponent(token) : null;
}

/** 扫码结果内容；用户主动取消时返回 null，由调用方静默处理。 */
export function scanQrLoginCode(): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    uni.scanCode({
      scanType: ['qrCode'],
      success: (result) => resolve(result.result),
      fail: () => resolve(null),
    });
  });
}
