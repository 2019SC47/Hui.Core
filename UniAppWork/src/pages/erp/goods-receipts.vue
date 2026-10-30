<template>
  <view class="gr">
    <view class="bar">
      <picker class="bar__picker" mode="selector" :range="warehouseLabels" @change="onWarehouseChange">
        <view class="bar__field hui-row-line">
          <text class="bar__field-text hui-ellipsis">{{ currentWarehouseLabel }}</text>
          <view class="hui-icon is-xs hui-icon--chevron-down" />
        </view>
      </picker>
      <picker class="bar__picker" mode="selector" :range="statusLabels" @change="onStatusChange">
        <view class="bar__field hui-row-line">
          <text class="bar__field-text">{{ currentStatusLabel }}</text>
          <view class="hui-icon is-xs hui-icon--chevron-down" />
        </view>
      </picker>
    </view>

    <view v-if="warehousesLoadError" class="retry" hover-class="hui-press" @tap="loadWarehouses">
      <view class="hui-icon is-xs hui-icon--refresh" />
      <text class="retry__text">仓库列表加载失败，点击重试</text>
    </view>

    <state-block
      :state="list.state.value"
      empty-text="暂无收货单"
      empty-hint="确认后的收货单会出现在这里"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openDetail(row)"
        >
          <view class="card__head">
            <text class="card__no">{{ row.receiptNo }}</text>
            <text class="card__status" :class="`is-${row.status.toLowerCase()}`">
              {{ STATUS_TEXT[row.status] ?? row.status }}
            </text>
          </view>
          <text class="card__order hui-ellipsis">采购订单 {{ row.orderNo }}</text>
          <view class="card__meta">
            <text class="hui-ellipsis">{{ row.warehouseCode }} {{ row.warehouseName }}</text>
            <text class="card__time">{{ formatTime(row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { navigateTo } from '@/utils/navigate';
import { formatTime } from '@/utils/format';
import { listGoodsReceipts, listWarehouses, type ErpGoodsReceipt, type ErpWarehouse } from '@/api/erp';
import { toastError } from '@/utils/ui';

/** 收货单列表：仓库与状态过滤；确认/过账等动作待 Core 动作端点落地后接入。 */

const STATUS_VALUES = ['', 'DRAFT', 'CONFIRMED'] as const;

const STATUS_TEXT: Record<string, string> = {
  DRAFT: '待确认',
  CONFIRMED: '已确认',
};

const statusLabels = ['全部状态', ...Object.values(STATUS_TEXT)];
const warehouseLabels = computed(() =>
  ['全部仓库', ...warehouses.value.map((item) => `${item.code} ${item.name}`)]
);

const warehouses = ref<ErpWarehouse[]>([]);
const warehouseId = ref('');
const status = ref('');
const warehousesLoaded = ref(false);
const warehousesLoadError = ref(false);

const currentWarehouseLabel = computed(() => {
  if (!warehouseId.value) {
    return '全部仓库';
  }
  const found = warehouses.value.find((item) => item.id === warehouseId.value);
  return found ? `${found.code} ${found.name}` : '全部仓库';
});
const currentStatusLabel = computed(() => statusLabels[STATUS_VALUES.indexOf(status.value as never)] ?? '全部状态');

const list = usePagedList((pageIndex, pageSize) =>
  listGoodsReceipts({
    warehouseId: warehouseId.value || undefined,
    status: status.value || undefined,
    pageIndex,
    pageSize,
  })
);

async function loadWarehouses(): Promise<void> {
  try {
    warehouses.value = await listWarehouses();
    warehousesLoadError.value = false;
  } catch (error) {
    warehousesLoadError.value = true;
    toastError(error, '仓库列表加载失败');
  } finally {
    warehousesLoaded.value = true;
  }
}

function onWarehouseChange(event: { detail: { value: number | string } }): void {
  const index = Number(event.detail.value);
  warehouseId.value = index === 0 ? '' : warehouses.value[index - 1].id;
  void reload();
}

function onStatusChange(event: { detail: { value: number | string } }): void {
  status.value = STATUS_VALUES[Number(event.detail.value)] ?? '';
  void reload();
}

function openDetail(row: ErpGoodsReceipt): void {
  navigateTo(`/pages/erp/goods-receipt?id=${row.id}`);
}

function reload(): Promise<void> {
  return list.loadQuiet(true);
}

onShow(() => {
  if (!warehousesLoaded.value) {
    void loadWarehouses();
  }
  void reload();
});

onPullDownRefresh(async () => {
  try {
    await loadWarehouses();
    await reload();
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void list.loadMore();
});
</script>

<style lang="scss" scoped>
.gr {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.retry {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-color-warning-light;

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-color-warning;
  }
}

.bar {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__picker {
    flex: 1;
    min-width: 0;
  }

  &__field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-xs;
    padding: 0 $hui-spacing-sm;
    height: $hui-tap-height;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-lg;
  }

  &__field-text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__no {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__status {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;

    &.is-draft {
      color: $hui-color-warning;
    }

    &.is-confirmed {
      color: $hui-color-success;
    }
  }

  &__order {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    flex-shrink: 0;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
