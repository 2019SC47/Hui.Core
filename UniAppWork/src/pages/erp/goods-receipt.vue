<template>
  <view class="grd">
    <state-block :state="state" empty-text="收货单不存在" error-text="加载失败" @retry="load">
      <template v-if="detail">
        <view class="card">
          <view class="card__head">
            <text class="card__no">{{ detail.receiptNo }}</text>
            <text class="card__status" :class="`is-${detail.status.toLowerCase()}`">
              {{ STATUS_TEXT[detail.status] ?? detail.status }}
            </text>
          </view>
          <view class="card__row">
            <text class="card__label">采购订单</text>
            <text class="card__value">{{ detail.orderNo }}</text>
          </view>
          <view class="card__row">
            <text class="card__label">收货仓库</text>
            <text class="card__value">{{ detail.warehouseCode }} {{ detail.warehouseName }}</text>
          </view>
          <view class="card__row">
            <text class="card__label">收货日期</text>
            <text class="card__value">{{ formatTime(detail.receiptDate) }}</text>
          </view>
          <view class="card__row">
            <text class="card__label">创建时间</text>
            <text class="card__value">{{ formatTime(detail.createdAt) }}</text>
          </view>
          <view v-if="detail.status === 'DRAFT'" class="card__tip">
            <text class="card__tip-text">收货确认动作待 Core 员工侧端点落地后开放</text>
          </view>
        </view>

        <view v-for="line in detail.items" :key="line.id" class="line">
          <view class="line__head">
            <text class="line__code">{{ line.materialCode }}</text>
            <text class="line__no">#{{ line.lineNo }}</text>
          </view>
          <text class="line__name hui-ellipsis">{{ line.materialName }}</text>
          <text v-if="line.specification" class="line__spec hui-ellipsis">{{ line.specification }}</text>
          <view class="line__nums">
            <view class="line__num">
              <text class="line__num-value">{{ line.arrivedQty }}</text>
              <text class="line__num-label">到货</text>
            </view>
            <view class="line__num">
              <text class="line__num-value is-ok">{{ line.acceptedQty }}</text>
              <text class="line__num-label">合格</text>
            </view>
            <view class="line__num">
              <text class="line__num-value" :class="{ 'is-bad': line.rejectedQty > 0 }">{{ line.rejectedQty }}</text>
              <text class="line__num-label">拒收</text>
            </view>
            <view class="line__num">
              <text class="line__num-value">{{ line.stockedQty }}</text>
              <text class="line__num-label">已入库</text>
            </view>
          </view>
        </view>
      </template>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { formatTime } from '@/utils/format';
import { getGoodsReceipt, type ErpGoodsReceipt } from '@/api/erp';

type DetailState = 'loading' | 'ready' | 'empty' | 'error';

const STATUS_TEXT: Record<string, string> = {
  DRAFT: '待确认',
  CONFIRMED: '已确认',
};

const detailId = ref('');
const detail = ref<ErpGoodsReceipt | null>(null);
const state = ref<DetailState>('loading');

async function load(): Promise<void> {
  if (!detailId.value) {
    state.value = 'empty';
    return;
  }
  state.value = 'loading';
  try {
    detail.value = await getGoodsReceipt(detailId.value);
    state.value = detail.value ? 'ready' : 'empty';
  } catch {
    state.value = 'error';
  }
}

onLoad((query) => {
  detailId.value = String(query?.id ?? '');
  void load();
});

onPullDownRefresh(async () => {
  try {
    await load();
  } finally {
    uni.stopPullDownRefresh();
  }
});
</script>

<style lang="scss" scoped>
.grd {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.card,
.line {
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  margin-bottom: $hui-spacing-sm;
}

.card__no {
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color;
}

.card__status {
  flex-shrink: 0;
  font-size: $hui-font-size-xs;

  &.is-draft {
    color: $hui-color-warning;
  }

  &.is-confirmed {
    color: $hui-color-success;
  }
}

.card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-xs 0;
}

.card__label {
  flex-shrink: 0;
  font-size: $hui-font-size-sm;
  color: $hui-text-color-secondary;
}

.card__value {
  font-size: $hui-font-size-sm;
  color: $hui-text-color;
  text-align: right;
}

.card__tip {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-xs $hui-spacing-sm;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-lg;
}

.card__tip-text {
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
}

.line__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
}

.line__code {
  font-size: $hui-font-size-sm;
  font-weight: $hui-font-weight-medium;
  color: $hui-color-primary-text;
}

.line__no {
  flex-shrink: 0;
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
}

.line__name {
  display: block;
  margin-top: $hui-spacing-xs;
  font-size: $hui-font-size-md;
  line-height: 44rpx;
  color: $hui-text-color;
}

.line__spec {
  display: block;
  margin-top: 4rpx;
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
}

.line__nums {
  display: flex;
  justify-content: space-between;
  margin-top: $hui-spacing-sm;
  padding-top: $hui-spacing-sm;
  border-top: $hui-hairline;
}

.line__num {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
}

.line__num-value {
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  color: $hui-text-color;

  &.is-ok {
    color: $hui-color-success;
  }

  &.is-bad {
    color: $hui-color-danger;
  }
}

.line__num-label {
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
}
</style>
