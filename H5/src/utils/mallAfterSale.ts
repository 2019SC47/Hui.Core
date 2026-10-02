import { ORDER_STATUS_TEXT } from '@/utils/mall';

import type { MallAfterSaleDto, MallAfterSaleStatus, MallAfterSaleType } from '@/types/shop';

/** 售后状态文案与类型推导全部对齐 Core /api/v1/mall 用户端契约，不在页面里散落判断 */

/** Core CreateMallAfterSaleInput.Reason 为 [Required, StringLength(500)] */
export const AFTER_SALE_REASON_MAX = 500;

const AFTER_SALE_STATUS_TEXT: Record<number, string> = {
  0: '待处理',
  1: '已通过',
  2: '已拒绝',
  3: '已退款',
  4: '已取消',
};

/**
 * 语义色：待处理需要用户关注，已通过等待商家退款，已退款为正向终态；
 * 已拒绝与已取消都是无需再动作的终态，统一用弱色，不与成功/待办抢注意力。
 */
const AFTER_SALE_STATUS_CLASS: Record<number, string> = {
  0: 'badge--state-warn',
  1: 'badge--state-doing',
  2: 'badge--state-muted',
  3: 'badge--state-done',
  4: 'badge--state-muted',
};

export function afterSaleStatusText(status: number): string {
  return AFTER_SALE_STATUS_TEXT[status] ?? '未知状态';
}

export function afterSaleStatusClass(status: number): string {
  return AFTER_SALE_STATUS_CLASS[status] ?? 'badge--state-muted';
}

/** 类型由 Core 按订单状态推导写入，客户端只展示：0 仅退款、1 退货退款 */
export function afterSaleTypeText(type: number): string {
  return type === 1 ? '退货退款' : '仅退款';
}

/** 申请阶段的推导口径与 MallService.CreateAfterSaleAsync 一致：已发货/已完成走退货退款 */
export function deriveAfterSaleType(orderStatus: number): MallAfterSaleType {
  return orderStatus === 3 || orderStatus === 4 ? 1 : 0;
}

type OrderRefundSource = { orderStatus: number; paidAmount?: number | null; refundedAmount?: number | null };

/** Core 用 paidAmount - refundedAmount 作为全额退款口径；缺字段按 0，且绝不为负 */
export function refundableAmount(order: OrderRefundSource): number {
  const paid = order.paidAmount ?? 0;
  const refunded = order.refundedAmount ?? 0;
  return Math.max(0, paid - refunded);
}

/** 服务端只允许待付尾款/待发货/已发货/已完成申请，待付款、已取消、已退款一律拒绝 */
export function canApplyAfterSale(order: OrderRefundSource): boolean {
  return (
    (order.orderStatus === 1 || order.orderStatus === 2 || order.orderStatus === 3 || order.orderStatus === 4) &&
    refundableAmount(order) > 0
  );
}

/** 同单存在待处理或已通过的售后即为「处理中」，服务端不允许重复提交 */
export function activeAfterSaleStatus(status: MallAfterSaleStatus | null | undefined): boolean {
  return status === 0 || status === 1;
}

/** 取消走 Status 0 → 4 的条件更新，管理员已通过就再也撤不了 */
export function canCancelAfterSale(status: number): boolean {
  return status === 0;
}

/** Core 落库时 Reason.Trim()，前端同口径校验；返回错误文案，空串表示通过 */
export function validateAfterSaleReason(reason: string): string {
  if (!reason.trim()) {
    return '请填写售后原因';
  }
  if (reason.length > AFTER_SALE_REASON_MAX) {
    return `售后原因不能超过 ${AFTER_SALE_REASON_MAX} 字`;
  }
  return '';
}

/** 只说明服务端已实现的动作：待处理可取消、通过后由商家发起退款、拒绝或取消后可重新申请 */
export function afterSaleStatusHint(status: number): string {
  switch (status) {
    case 0:
      return '等待管理员审核，审核通过前可以取消本次申请。';
    case 1:
      return '管理员已审核通过，等待商家执行退款；通过后无法再取消本次申请。';
    case 2:
      return '管理员已拒绝本次申请，可回到订单重新发起售后。';
    case 3:
      return '退款已完成，余额支付部分退回账户余额，其它支付渠道以退款流水为准。';
    case 4:
      return '本次申请已取消，可回到订单重新发起售后。';
    default:
      return '';
  }
}

export interface AfterSaleTimelineNode {
  key: string;
  label: string;
  time: string;
}

type AfterSaleTimelineSource = {
  status: number;
  createdAt: string;
  handledAt?: string | null;
  refundedAt?: string | null;
  canceledAt?: string | null;
};

/** 只渲染服务端已写入的时间节点，缺失的一律不补，避免编造处理进度 */
export function afterSaleTimelineNodes(afterSale: AfterSaleTimelineSource): AfterSaleTimelineNode[] {
  const nodes: AfterSaleTimelineNode[] = [{ key: 'created', label: '提交申请', time: afterSale.createdAt }];
  if (afterSale.handledAt) {
    nodes.push({
      key: 'handled',
      label: afterSale.status === 2 ? '审核拒绝' : '审核通过',
      time: afterSale.handledAt,
    });
  }
  if (afterSale.refundedAt) {
    nodes.push({ key: 'refunded', label: '退款完成', time: afterSale.refundedAt });
  }
  if (afterSale.canceledAt) {
    nodes.push({ key: 'canceled', label: '取消申请', time: afterSale.canceledAt });
  }
  return nodes;
}

/** 退款流水渠道取自 MallPayment.Provider，只出现过 balance / simulated 两种 */
export function refundProviderText(provider: string): string {
  if (provider === 'balance') {
    return '余额';
  }
  if (provider === 'simulated') {
    return '模拟支付';
  }
  return provider;
}

/**
 * 售后单携带的订单当前状态文案。这里不复用 orderStatusText：那条兜底是「未知状态」，
 * 而摘要位上的未知值应当整段不显示，而不是替服务端编一个状态名。
 */
export function afterSaleOrderStatusText(orderStatus: number): string {
  return ORDER_STATUS_TEXT[orderStatus] ?? '';
}

/**
 * 商品摘要：服务端只内联首件名称 / 封面 + 条目数 + 合计件数，列表不下发订单项明细。
 * itemCount 为 0 表示订单项缺失（此时名称与封面同为 null），整行不渲染而不是写「未知商品」。
 */
export function afterSaleItemSummary(sale: Pick<MallAfterSaleDto, 'itemCount' | 'totalQuantity'>): string {
  if (!sale.itemCount) {
    return '';
  }

  const quantity = `共 ${sale.totalQuantity} 件`;

  return sale.itemCount > 1 ? `${sale.itemCount} 种商品 · ${quantity}` : quantity;
}
