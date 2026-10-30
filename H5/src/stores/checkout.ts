import { defineStore } from 'pinia';

import type { MallSaleType } from '@/types/shop';
import { registerUserCacheReset } from '@/utils/userCache';

/**
 * 结算/立即购买带入确认页的商品行快照。
 * 确认页只取 skuId 与 quantity 去调 Core 试算，商品名、价格、定金这些本地字段不再参与展示与提交，
 * 金额与行集合一律以 orders/preview 的返回为准。
 */
export interface CheckoutItem {
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  saleType: MallSaleType;
  price: number;
  memberPrice: number;
  depositAmount: number | null;
  quantity: number;
}

/**
 * 购物车普通组与预售组、商品详情页立即购买都经这里暂存一组同类商品。
 * 只存一次结算的分组（Core 禁止普通/预售混单），确认页读取后下单即清空。
 */
export const useCheckoutStore = defineStore('checkout', {
  state: () => ({
    items: [] as CheckoutItem[],
  }),
  getters: {
    isEmpty: (state) => state.items.length === 0,
    saleType: (state): MallSaleType => (state.items[0]?.saleType === 1 ? 1 : 0),
  },
  actions: {
    start(items: CheckoutItem[]) {
      this.items = items;
    },
    clear() {
      this.items = [];
    },
  },
});

// 结算快照属于上一个账号的购物动作，换号后不能带到确认页
registerUserCacheReset(() => useCheckoutStore().clear());
