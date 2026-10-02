import {
  AFTER_SALE_STATUS,
  AFTER_SALE_TYPE,
  ORDER_STATUS,
  ORDER_STATUS_TEXT,
  type MallAfterSale,
  type MallAfterSaleDetail,
  type MallOrder,
} from '@/api/mall';

/**
 * 商城售后纯函数：文案、语义色、资格判定与时间线构造。
 * 口径与服务端 MallService 保持一致，页面不重复写业务判断。
 */

/** 可申请售后的订单状态：待付尾款 / 待发货 / 已发货 / 已完成。 */
const APPLYABLE_ORDER_STATUSES: number[] = [
  ORDER_STATUS.pendingFinal,
  ORDER_STATUS.pendingShipment,
  ORDER_STATUS.shipped,
  ORDER_STATUS.completed,
];

/** 服务端按订单状态推导售后类型：已发货 / 已完成 → 退货退款，待付尾款 / 待发货 → 仅退款。 */
const RETURN_REFUND_ORDER_STATUSES: number[] = [ORDER_STATUS.shipped, ORDER_STATUS.completed];

/** 状态 0/1 视为处理中，服务端凭此拒绝重复申请。 */
const ACTIVE_AFTER_SALE_STATUSES: number[] = [AFTER_SALE_STATUS.pending, AFTER_SALE_STATUS.approved];

export const AFTER_SALE_TYPE_TEXT: Record<number, string> = {
  [AFTER_SALE_TYPE.refund]: '仅退款',
  [AFTER_SALE_TYPE.returnRefund]: '退货退款',
};

export const AFTER_SALE_STATUS_TEXT: Record<number, string> = {
  [AFTER_SALE_STATUS.pending]: '待处理',
  [AFTER_SALE_STATUS.approved]: '已通过',
  [AFTER_SALE_STATUS.rejected]: '已拒绝',
  [AFTER_SALE_STATUS.refunded]: '已退款',
  [AFTER_SALE_STATUS.canceled]: '已取消',
};

export function afterSaleTypeText(type: number): string {
  return AFTER_SALE_TYPE_TEXT[type] ?? '未知类型';
}

export function afterSaleStatusText(status: number): string {
  return AFTER_SALE_STATUS_TEXT[status] ?? '未知状态';
}

/** 详情页状态带下方的一句话说明，只描述当前状态，不承诺未经服务端验证的行为。 */
export const AFTER_SALE_STATUS_HINT: Record<number, string> = {
  [AFTER_SALE_STATUS.pending]: '等待管理员处理，处理完成前可以取消申请。',
  [AFTER_SALE_STATUS.approved]: '售后申请已通过，等待管理员执行退款；此状态已无法取消。',
  [AFTER_SALE_STATUS.rejected]: '很抱歉，本次售后申请未通过，可查看管理员备注。',
  [AFTER_SALE_STATUS.refunded]: '退款已完成，余额支付部分退回账户余额，其它支付渠道以退款流水为准。',
  [AFTER_SALE_STATUS.canceled]: '售后申请已取消，如需售后可在订单页重新发起。',
};

export function afterSaleStatusHint(status: number): string {
  return AFTER_SALE_STATUS_HINT[status] ?? '';
}

/** 订单列表的售后标记：「仅退款·待处理」，无售后返回空串。 */
export function afterSaleMarkText(order: MallOrder): string {
  if (order.afterSaleStatus == null) {
    return '';
  }

  const typePart = order.afterSaleType != null ? `${afterSaleTypeText(order.afterSaleType)}·` : '';

  return `${typePart}${afterSaleStatusText(order.afterSaleStatus)}`;
}

/**
 * 状态语义色对应的 hui-chip 修饰类：待处理提醒、进行中强调、结果用成功/危险/中性灰。
 * is-ok / is-danger 由页面局部定义（浅底深字，与全局 is-warn / is-top 同一重量）。
 */
export function afterSaleStatusChipClass(status: number): string {
  switch (status) {
    case AFTER_SALE_STATUS.pending:
      return 'is-warn';
    case AFTER_SALE_STATUS.approved:
      return 'is-accent';
    case AFTER_SALE_STATUS.rejected:
      return 'is-danger';
    case AFTER_SALE_STATUS.refunded:
      return 'is-ok';
    default:
      return 'is-outline';
  }
}

/** 可退金额 = 实付 - 已退，服务端同口径强制全额退款，客户端不能改。 */
export function refundableAmount(order: MallOrder): number {
  return order.paidAmount - order.refundedAmount;
}

/** 该订单是否有处理中的售后（最新一条为待处理/已通过）。 */
export function hasActiveAfterSale(order: MallOrder): boolean {
  return order.afterSaleStatus != null && ACTIVE_AFTER_SALE_STATUSES.includes(order.afterSaleStatus);
}

/**
 * 入口可见性：状态可申请、可退金额大于 0 且没有处理中的售后才给「申请售后」；
 * 三个条件都由服务端兜底校验，这里只决定展示，不承诺提交必成。
 */
export function canApplyAfterSale(order: MallOrder): boolean {
  if (!APPLYABLE_ORDER_STATUSES.includes(order.orderStatus)) {
    return false;
  }

  return refundableAmount(order) > 0 && !hasActiveAfterSale(order);
}

/** 申请弹层里只读展示的推导类型；状态不可申请时为 null。 */
export function deriveAfterSaleType(orderStatus: number): number | null {
  if (!APPLYABLE_ORDER_STATUSES.includes(orderStatus)) {
    return null;
  }

  return RETURN_REFUND_ORDER_STATUSES.includes(orderStatus) ? AFTER_SALE_TYPE.returnRefund : AFTER_SALE_TYPE.refund;
}

export interface AfterSaleTimelineNode {
  label: string;
  time: string;
}

/** 进度时间线只收录有值的时间节点，缺失的环节不编造。 */
export function afterSaleTimeline(detail: MallAfterSaleDetail): AfterSaleTimelineNode[] {
  const nodes: AfterSaleTimelineNode[] = [
    { label: '提交申请', time: detail.createdAt },
    { label: '管理员处理', time: detail.handledAt ?? '' },
    { label: '退款完成', time: detail.refundedAt ?? '' },
    { label: '申请取消', time: detail.canceledAt ?? '' },
  ].filter((node) => Boolean(node.time && !Number.isNaN(Date.parse(node.time))));

  return nodes.sort((left, right) => Date.parse(left.time) - Date.parse(right.time));
}

/** 与服务端 [Required, StringLength(500)] 同口径；返回空串表示通过。 */
export function validateAfterSaleReason(reason: string): string {
  if (!reason.trim()) {
    return '请填写申请原因';
  }

  if (reason.length > 500) {
    return '申请原因不能超过 500 字';
  }

  return '';
}

/** 售后单携带的订单当前状态文案；服务端下发的是 short，未知值不编造文案。 */
export function afterSaleOrderStatusText(orderStatus: number): string {
  return ORDER_STATUS_TEXT[orderStatus] ?? '';
}

/**
 * 商品摘要行：服务端只内联首件名称 / 封面 + 条目数 + 合计件数，列表接口不下发订单项明细。
 * itemCount 为 0 表示订单项缺失（此时名称与封面也是 null），整行不渲染而不是写「未知商品」。
 */
export function afterSaleItemSummary(sale: Pick<MallAfterSale, 'itemCount' | 'totalQuantity'>): string {
  if (!sale.itemCount) {
    return '';
  }

  const quantity = `共 ${sale.totalQuantity} 件`;

  return sale.itemCount > 1 ? `${sale.itemCount} 种商品 · ${quantity}` : quantity;
}
