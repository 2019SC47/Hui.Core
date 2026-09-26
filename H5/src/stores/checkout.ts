import { defineStore } from 'pinia';

import type { MallSaleType } from '@/types/shop';

/** 结算/立即购买带入确认页的商品行快照；金额仅供预估，真正结算以 Core 订单返回为准 */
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
