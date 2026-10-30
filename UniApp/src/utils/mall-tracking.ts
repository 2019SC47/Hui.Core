const TRACKING_PLACEHOLDER = '{trackingNo}';

/** 只接受带运单号占位符的 http/https 模板，避免把任意字符串当成可打开的地址。 */
export function buildTrackingUrl(template: string | null | undefined, trackingNo: string): string | null {
  const raw = template?.trim() ?? '';
  const number = trackingNo.trim();
  if (!raw.includes(TRACKING_PLACEHOLDER) || !number) {
    return null;
  }

  const expanded = raw.split(TRACKING_PLACEHOLDER).join(encodeURIComponent(number));
  let parsed: URL;
  try {
    parsed = new URL(expanded);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  return parsed.toString();
}
