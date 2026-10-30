import { ORDER_STATUS, type MallOrder } from '@/api/mall';

/**
 * 订单支付窗口判定。关单与尾款超期仍由服务端 Job 推进，
 * 这里只负责在截止时间到达后停止发起支付并给出可读提示。
 */

export interface OrderPayWindow {
  /** 已过支付截止 */
  closed: boolean;
  /** 尾款窗口尚未开始 */
  notStarted: boolean;
}

type PayWindowSource = Pick<MallOrder, 'orderStatus' | 'expireAt' | 'finalPayStartAt' | 'finalPayEndAt'>;

/** 待付款看 expireAt；Core 付定金后把 expireAt 改写成尾款截止时间，缺失时才退到订单级尾款窗口。 */
function orderPayDeadline(order: PayWindowSource): string | null {
  if (order.orderStatus === ORDER_STATUS.pendingFinal) {
    return order.expireAt ?? order.finalPayEndAt;
  }

  return order.orderStatus === ORDER_STATUS.pendingPayment ? order.expireAt : null;
}

/**
 * 距截止还剩多少秒；非待付款阶段或时间串非法时返回 null。
 * 停留期间要随计时器传入 now，不能在这里读 Date.now()，否则按钮不会跟着时间切换。
 */
export function orderPayRemainingSeconds(order: PayWindowSource, now: number): number | null {
  const deadline = orderPayDeadline(order);
  if (!deadline) {
    return null;
  }

  const time = Date.parse(deadline);
  if (!Number.isFinite(time)) {
    return null;
  }

  return (time - now) / 1000;
}

/** 时间串非法时按无约束处理，不把订单卡死；真实状态仍由服务端校验兜底。 */
export function resolveOrderPayWindow(order: PayWindowSource, now: number): OrderPayWindow {
  if (order.orderStatus !== ORDER_STATUS.pendingPayment && order.orderStatus !== ORDER_STATUS.pendingFinal) {
    return { closed: false, notStarted: false };
  }

  const remaining = orderPayRemainingSeconds(order, now);
  const start = order.finalPayStartAt ? Date.parse(order.finalPayStartAt) : Number.NaN;

  return {
    closed: remaining != null && remaining <= 0,
    notStarted:
      order.orderStatus === ORDER_STATUS.pendingFinal &&
      Number.isFinite(start) &&
      now < start,
  };
}

/** 归零后的行内提示：订单状态仍以服务端为准，这里不谎称已关闭。 */
export function orderPayClosedTip(orderStatus: number): string {
  if (orderStatus === ORDER_STATUS.pendingFinal) {
    return '尾款支付已截止，等待系统关闭';
  }

  return orderStatus === ORDER_STATUS.pendingPayment ? '支付已超时，等待系统关闭' : '';
}

/** 支付按钮文案：截止与未开放都必须显式说出来，不能继续显示「支付」。 */
export function orderPayActionText(orderStatus: number, window: OrderPayWindow): string {
  if (orderStatus === ORDER_STATUS.pendingFinal) {
    if (window.closed) {
      return '尾款已截止';
    }

    return window.notStarted ? '尾款未开放' : '支付尾款';
  }

  if (orderStatus !== ORDER_STATUS.pendingPayment) {
    return '';
  }

  return window.closed ? '支付已截止' : '支付';
}
