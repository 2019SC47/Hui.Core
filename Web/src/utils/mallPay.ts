import type { MallOrderDto } from '@/types/mall';

/**
 * 订单支付窗口的前端判定。真实关单仍由服务端 Job 推进，
 * 这里只负责在截止时间到达后停止发起支付并给出可读提示。
 */

/** 待付款与待付尾款共用 expireAt；Core 付定金后把它改写成尾款截止时间 */
export function orderPayDeadline(
  order: Pick<MallOrderDto, 'orderStatus' | 'expireAt'>,
): string | null {
  return order.orderStatus === 0 || order.orderStatus === 1 ? order.expireAt : null;
}

/**
 * 停留期间跨过截止点时按钮要立刻切换，所以 now 必须由调用方随计时器传入，
 * 不能在这里直接读 Date.now()。时间串非法时按未截止处理，不把订单卡死。
 */
export function isPayClosed(
  order: Pick<MallOrderDto, 'orderStatus' | 'expireAt'>,
  now: number,
): boolean {
  const deadline = orderPayDeadline(order);
  if (!deadline) {
    return false;
  }
  const time = new Date(deadline).getTime();
  return Number.isFinite(time) && time <= now;
}

/** 归零后的行内提示：订单状态仍以服务端为准，这里不谎称已关闭 */
export function payClosedTip(orderStatus: number): string {
  if (orderStatus === 1) {
    return '尾款支付已截止，等待系统关闭';
  }
  return orderStatus === 0 ? '支付已超时，等待系统关闭' : '';
}

export function payActionText(orderStatus: number, closed: boolean): string {
  if (!closed) {
    return orderStatus === 1 ? '支付尾款' : '余额支付';
  }
  return orderStatus === 1 ? '尾款已截止' : '支付已截止';
}
