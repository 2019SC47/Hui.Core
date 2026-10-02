import { SALE_TYPE, type MallOrderPreview, type MallOrderPreviewItem, type PreviewOrderItem } from '@/api/mall';
import { formatMoney } from '@/utils/mall';

/**
 * 结算页的纯逻辑：入参构造与展示取值。金额一律取服务端试算响应字段，
 * 客户端只做「按试算行的数量汇总」，不做任何定价或折扣推算。
 */

/** 服务端对单个 SKU 的数量约束是 Range(1, 999)。 */
export const MAX_ORDER_QUANTITY = 999;

/**
 * 结算行转试算入参：过滤掉无效行，数量按服务端上限收敛。
 * 重复 skuId 原样提交，合并累加由服务端 GroupBy 负责，客户端不预先聚合，
 * 否则两边的行集合会出现两种口径。
 */
export function toPreviewItems(rows: Array<{ skuId: string; quantity: number }>): PreviewOrderItem[] {
  return rows
    .filter((row) => Boolean(row.skuId) && row.quantity >= 1)
    .map((row) => ({ skuId: row.skuId, quantity: Math.min(MAX_ORDER_QUANTITY, Math.trunc(row.quantity)) }));
}

/** 下单行以服务端试算行为准：试算合并过重复 sku，提交就提交合并后的行与数量。 */
export function toOrderItems(preview: MallOrderPreview): PreviewOrderItem[] {
  return preview.items.map((item) => ({ skuId: item.skuId, quantity: item.quantity }));
}

/** 尾款合计：服务端订单级两个字段相减（应付只含定金），不在本地重算折后价。 */
export function finalPayTotal(preview: MallOrderPreview): number {
  return Math.max(0, preview.totalAmount - preview.payableAmount);
}

/** 单行定金合计：服务端只下发单件定金，按试算行数量汇总。 */
export function lineDepositTotal(line: MallOrderPreviewItem): number {
  return (line.depositAmount ?? 0) * line.quantity;
}

/** 步进上限：试算给出的时点余量与 999 取小。 */
export function lineQuantityLimit(line: MallOrderPreviewItem): number {
  return Math.max(1, Math.min(MAX_ORDER_QUANTITY, line.availableStock));
}

export interface AmountRow {
  label: string;
  /** 已格式化的金额文案，gain 行自带负号。 */
  value: string;
  /** gain 是优惠行，total 是最终应付行。 */
  tone?: 'gain' | 'total';
}

/**
 * 金额明细：预售的应付行就是服务端 payableAmount（只含定金），
 * 普通商品的应付同样是服务端字段，客户端不把行金额再加总一次。
 */
export function buildAmountRows(preview: MallOrderPreview): AmountRow[] {
  const rows: AmountRow[] = [{ label: '商品总额（原价）', value: formatMoney(preview.originalAmount) }];

  if (preview.memberDiscountAmount > 0) {
    rows.push({ label: '会员优惠', value: `-${formatMoney(preview.memberDiscountAmount)}`, tone: 'gain' });
  }

  if (preview.saleType === SALE_TYPE.preorder) {
    rows.push({ label: '折后总价', value: formatMoney(preview.totalAmount) });
    rows.push({ label: '尾款合计（定金后按订单支付）', value: formatMoney(finalPayTotal(preview)) });
    rows.push({ label: '应付定金', value: formatMoney(preview.payableAmount), tone: 'total' });
    return rows;
  }

  rows.push({ label: '应付金额', value: formatMoney(preview.payableAmount), tone: 'total' });
  return rows;
}

/**
 * 提交闸门：只有拿到服务端可信行集合、且没有正在重算时才允许下单。
 * 试算失败会把结果清空，金额不可知的情况下不提供提交入口。
 */
export function hasSubmittablePreview(preview: MallOrderPreview | null, calculating: boolean): boolean {
  return !calculating && Boolean(preview && preview.items.length > 0);
}

/** 会员行文案：折扣率只在服务端确实给出折扣时展示，普通用户不谎称有折扣。 */
export function memberRateText(preview: MallOrderPreview): string {
  const rate = preview.memberDiscountRate;
  if (!rate || rate >= 1) {
    return preview.memberLevel === 'super' ? '超级会员' : '普通会员';
  }

  const zhe = Math.round(rate * 1000) / 100;

  return `${preview.memberLevel === 'super' ? '超级会员' : '普通会员'} ${Number.isInteger(zhe) ? zhe : zhe.toFixed(1)}折`;
}
