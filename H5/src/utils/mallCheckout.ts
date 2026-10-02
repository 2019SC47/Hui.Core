import type { AddMallCartInput, MallOrderPreviewDto } from '@/types/shop';

import { formatDateTime, formatDiscount, formatMoney } from '@/utils/format';
import { skuSpecText } from '@/utils/mall';

/** 确认订单页的试算节奏：勾选/改数量后合并成一次请求，避免连续点击打爆 Core */
export const PREVIEW_DEBOUNCE_MS = 300;

/** 构造试算入参只需要这两项，购物车行与结算快照都满足 */
export interface CheckoutRowLike {
  skuId: string;
  quantity: number;
}

/**
 * 试算入参与下单 Items 同形状：只带 skuId 与 quantity，价格与库存判定全在 Core。
 * 重复 skuId 原样提交，由服务端 GroupBy 合并累加，客户端不提前合并，
 * 保证「界面渲染的行集合」与「提交出去的查询」都只有一套口径（服务端返回的行）。
 * 空集合返回 null：Core 的 Items 是 [MinLength(1)]，没有商品就不该发这个请求。
 */
export function buildPreviewItems(rows: readonly CheckoutRowLike[]): AddMallCartInput[] | null {
  if (rows.length === 0) {
    return null;
  }
  return rows.map((row) => ({ skuId: row.skuId, quantity: row.quantity }));
}

/** 商品集合指纹：只有 sku 或数量变了才需要重新试算，改备注、换地址不需要 */
export function previewSignature(rows: readonly CheckoutRowLike[]): string {
  return rows.map((row) => `${row.skuId}:${row.quantity}`).join('|');
}

/** 金额区一行；amount 恒为 Core 返回值，客户端不做任何加减折算 */
export interface PreviewAmountRow {
  label: string;
  amount: number;
  /** cut 是会员优惠行，total 是需要用户确认的最终应付 */
  tone: 'normal' | 'cut' | 'total';
}

/**
 * 金额区行集合。预售只收定金，尾款另按服务端给的窗口支付，
 * 所以这里只列服务端返回的 originalAmount / memberDiscountAmount / totalAmount / payableAmount，
 * 不推算尾款合计。
 */
export function previewAmountRows(preview: MallOrderPreviewDto): PreviewAmountRow[] {
  const rows: PreviewAmountRow[] = [
    { label: '商品原价合计', amount: preview.originalAmount, tone: 'normal' },
  ];

  if (preview.memberDiscountAmount > 0) {
    const discountText = formatDiscount(preview.memberDiscountRate);
    rows.push({
      label: discountText ? `会员优惠（${discountText}）` : '会员优惠',
      amount: preview.memberDiscountAmount,
      tone: 'cut',
    });
  }

  if (preview.saleType === 1) {
    rows.push({ label: '订单合计', amount: preview.totalAmount, tone: 'normal' });
    rows.push({ label: '应付定金', amount: preview.payableAmount, tone: 'total' });
  } else {
    rows.push({ label: '应付金额', amount: preview.payableAmount, tone: 'total' });
  }
  return rows;
}

/** 底部结算条的应付标签 */
export function previewPayableLabel(preview: MallOrderPreviewDto): string {
  return preview.saleType === 1 ? '定金' : '应付';
}

/**
 * 能否提交的唯一判据：必须有可用的试算结果、不在重算、且没落在失败态。
 * 金额不可知时禁止提交，也不允许拿上一组商品的金额去下单。
 */
export function previewSubmittable(
  preview: MallOrderPreviewDto | null,
  loading: boolean,
  failed: boolean,
): boolean {
  return preview !== null && !loading && !failed;
}

/** 商品行展示模型：文本都由 Core 试算值直接格式化，客户端不参与算价 */
export interface PreviewLine {
  skuId: string;
  productName: string;
  cover: string | null;
  specText: string;
  /** 现货显示折后单价；预售本行只收定金，尾款按窗口另付 */
  unitText: string;
  /** 预售每件尾款，取服务端 finalAmount；非预售为空串 */
  finalText: string;
  /** 有优惠时的划线原价，无优惠为空串 */
  originalText: string;
  quantity: number;
  /** Stock - LockedStock 的余量提示，试算不锁库存 */
  availableStock: number;
}

export function previewLines(preview: MallOrderPreviewDto): PreviewLine[] {
  const isPresale = preview.saleType === 1;
  return preview.items.map((item) => ({
    skuId: item.skuId,
    productName: item.productName,
    cover: item.cover,
    specText: skuSpecText({ skuName: item.skuName, specValuesJson: item.specJson }),
    unitText: isPresale
      ? `定金 ¥${formatMoney(item.depositAmount ?? 0)}`
      : `¥${formatMoney(item.payUnitPrice)}`,
    finalText: isPresale && item.finalAmount !== null ? `尾款 ¥${formatMoney(item.finalAmount)}/件` : '',
    originalText: item.discountAmount > 0 ? `¥${formatMoney(item.originalUnitPrice)}` : '',
    quantity: item.quantity,
    availableStock: item.availableStock,
  }));
}

/** 会员等级标签：只透出 Core 判定的结果，未到期与折扣率都由服务端说了算 */
export function previewMemberLevelText(preview: MallOrderPreviewDto): string {
  return preview.memberLevel === 'super' ? '超级会员' : '普通会员';
}

/**
 * 预售尾款窗口：Core 取多行尾款开始时间的最大值与结束时间的最小值（交集），
 * 因此界面必须用订单级的 finalPayStartAt / finalPayEndAt，不能用第一行 SKU 的时间。
 */
export function previewFinalWindowText(preview: MallOrderPreviewDto): string {
  const start = preview.finalPayStartAt ? formatDateTime(preview.finalPayStartAt) : '';
  const end = preview.finalPayEndAt ? formatDateTime(preview.finalPayEndAt) : '';
  if (start && end) {
    return `${start} 至 ${end}`;
  }
  if (end) {
    return `截止 ${end}`;
  }
  return start ? `${start} 起开放` : '';
}

export interface PreviewSchedulerOptions<T> {
  /** 发起一次试算；调用方负责按当前商品集合构造入参 */
  load: () => Promise<T>;
  /** 只有最新一次试算的成功结果会走到这里 */
  applied: (value: T) => void;
  /** 只有最新一次试算的失败会走到这里 */
  failed: (error: unknown) => void;
  debounceMs?: number;
}

export interface PreviewScheduler {
  /** 商品集合变化：立即作废在途结果，防抖窗口结束后发一次请求 */
  schedule(): void;
  /** 跳过防抖立即试算（进页首刷与「重新试算」按钮） */
  refresh(): void;
  /** 离开页面：取消待触发定时器并作废在途结果 */
  dispose(): void;
}

/**
 * 试算调度器：界面只接受「最后一次」试算的结果。
 * 防抖负责把连续的勾选/改数量合并成一次请求；序号负责让先发后到的旧响应写不回金额区，
 * 否则用户看到的金额和将要提交的商品可能对不上。
 */
export function createPreviewScheduler<T>(options: PreviewSchedulerOptions<T>): PreviewScheduler {
  const delay = options.debounceMs ?? PREVIEW_DEBOUNCE_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let sequence = 0;

  async function execute(current: number): Promise<void> {
    try {
      const value = await options.load();
      if (current !== sequence) {
        return;
      }
      options.applied(value);
    } catch (error) {
      if (current !== sequence) {
        return;
      }
      options.failed(error);
    }
  }

  function cancelPending(): void {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  return {
    schedule() {
      // 序号先行：商品集合已变，在途的旧结果即使马上回来也不能再写回界面
      sequence += 1;
      cancelPending();
      timer = setTimeout(() => {
        timer = null;
        void execute(sequence);
      }, delay);
    },
    refresh() {
      sequence += 1;
      cancelPending();
      void execute(sequence);
    },
    dispose() {
      sequence += 1;
      cancelPending();
    },
  };
}
