export type PlatformName = 'mp-weixin' | 'h5' | 'app' | 'unknown';

function detectPlatform(): PlatformName {
  const uniPlatform = String(uni.getSystemInfoSync().uniPlatform ?? '');

  if (uniPlatform === 'mp-weixin') {
    return 'mp-weixin';
  }

  if (uniPlatform === 'web') {
    return 'h5';
  }

  if (uniPlatform.startsWith('app')) {
    return 'app';
  }

  return 'unknown';
}

/** 平台差异统一从这里取值，页面代码不直接写条件编译判断来源。 */
export const PLATFORM: PlatformName = detectPlatform();
