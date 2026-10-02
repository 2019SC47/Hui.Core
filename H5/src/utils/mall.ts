import type { MallSaleType, MallSkuDto } from '@/types/shop';

/** 订单主状态 orderStatus 0-6 → 用户视角文案（3 已发货对用户即“待收货”，6 由售后退款写入） */
export const ORDER_STATUS_TEXT: Record<number, string> = {
  0: '待付款',
  1: '待付尾款',
  2: '待发货',
  3: '待收货',
  4: '已完成',
  5: '已取消',
  6: '已退款',
};

export function orderStatusText(status: number): string {
  return ORDER_STATUS_TEXT[status] ?? '未知状态';
}

/** 状态语义色类名后缀，与 global.css 的 badge--state-* 对应 */
export function orderStatusClass(status: number): string {
  switch (status) {
    case 0:
    case 1:
      return 'badge--state-warn';
    case 2:
    case 3:
      return 'badge--state-doing';
    case 4:
      return 'badge--state-done';
    default:
      // 5 已取消 / 6 已退款都是无需用户动作的终态
      return 'badge--state-muted';
  }
}

export function saleTypeText(saleType: MallSaleType): string {
  return saleType === 1 ? '预售' : '现货';
}

/** 资产流水业务类型文案，remark 为空时兜底 */
const FLOW_BIZ_TEXT: Record<string, string> = {
  CHECKIN: '每日签到',
  MALL_ORDER: '商城消费',
  ADMIN: '系统调整',
  REFUND: '订单退款',
};

export function flowBizText(bizType: string): string {
  return FLOW_BIZ_TEXT[bizType] ?? '账户变动';
}

/** specValuesJson / specJson 为 Core 存的 JSON 字符串，解析失败按无规格处理 */
export function parseSpec(json: string | null): Record<string, string> {
  if (!json) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(json);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const entries = Object.entries(parsed as Record<string, unknown>);
      const spec: Record<string, string> = {};
      for (const [key, value] of entries) {
        if (value !== null && value !== undefined) {
          spec[key] = String(value);
        }
      }
      return spec;
    }
    return {};
  } catch {
    return {};
  }
}

/** 规格摘要文案：优先 skuName，退回拼接 spec */
export function skuSpecText(sku: Pick<MallSkuDto, 'skuName' | 'specValuesJson'>): string {
  if (sku.skuName) {
    return sku.skuName;
  }
  const spec = parseSpec(sku.specValuesJson);
  const parts = Object.entries(spec).map(([key, value]) => `${key} ${value}`);
  return parts.length ? parts.join(' / ') : '默认规格';
}
