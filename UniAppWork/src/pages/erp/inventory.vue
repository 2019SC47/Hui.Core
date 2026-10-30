<template>
  <view class="inv">
    <view class="bar">
      <picker class="bar__picker" mode="selector" :range="warehouseLabels" @change="onWarehouseChange">
        <view class="bar__warehouse hui-row-line">
          <text class="bar__warehouse-name hui-ellipsis">{{ currentWarehouseLabel }}</text>
          <view class="hui-icon is-xs hui-icon--chevron-down" />
        </view>
      </picker>
      <view class="bar__search">
        <view class="hui-icon is-xs hui-icon--search" />
        <input
          v-model="keyword"
          class="bar__input"
          placeholder="物料编码 / 名称"
          confirm-type="search"
          @confirm="reload"
        />
        <view v-if="keyword" class="bar__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
      </view>
      <!-- #ifdef MP-WEIXIN -->
      <view class="bar__scan" hover-class="hui-press" @tap="scanCode">
        <view class="hui-icon is-xs hui-icon--scan" />
      </view>
      <!-- #endif -->
    </view>

    <view v-if="warehousesLoadError" class="retry" hover-class="hui-press" @tap="loadWarehouses">
      <view class="hui-icon is-xs hui-icon--refresh" />
      <text class="retry__text">仓库列表加载失败，点击重试</text>
    </view>

    <state-block
      :state="list.state.value"
      empty-text="该仓库暂无库存"
      :empty-hint="emptyHint"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view v-for="row in list.items.value" :key="row.materialId" class="card" hover-class="hui-press">
          <view class="card__head">
            <text class="card__code">{{ row.materialCode }}</text>
            <text class="card__uom">{{ row.uomName || row.uomCode }}</text>
          </view>
          <text class="card__name hui-ellipsis">{{ row.materialName }}</text>
          <text v-if="row.specification" class="card__spec hui-ellipsis">{{ row.specification }}</text>
          <view class="card__nums">
            <view class="card__num">
              <text class="card__num-value">{{ row.availableQty }}</text>
              <text class="card__num-label">可用</text>
            </view>
            <view class="card__num">
              <text class="card__num-value">{{ row.onHandQty }}</text>
              <text class="card__num-label">在手</text>
            </view>
            <view class="card__num">
              <text class="card__num-value">{{ row.reservedQty }}</text>
              <text class="card__num-label">预留</text>
            </view>
          </view>
          <text class="card__time">更新于 {{ formatTime(row.updatedAt) }}</text>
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
import { computed, ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { listInventory, listWarehouses, type ErpWarehouse } from '@/api/erp';
import { toastError, showToast } from '@/utils/ui';

/** 库存查询：仓库维度由服务端按 manager_user_id 裁剪，无仓库时给明确提示不报错。 */

const warehouses = ref<ErpWarehouse[]>([]);
const warehouseId = ref('');
const keyword = ref('');
const warehousesLoaded = ref(false);
const warehousesLoadError = ref(false);

const warehouseLabels = computed(() => warehouses.value.map((item) => `${item.code} ${item.name}`));
const currentWarehouseLabel = computed(() => {
  const found = warehouses.value.find((item) => item.id === warehouseId.value);
  return found ? `${found.code} ${found.name}` : '选择仓库';
});
const emptyHint = computed(() => {
  // 仓库列表拉取失败时列表本就为空，不能把网络失败说成"没有被授权管理的仓库"。
  if (warehousesLoadError.value) {
    return '仓库列表加载失败，点击上方重试';
  }
  return warehouses.value.length ? '换个关键词试试' : '当前账号没有被授权管理的 ERP 仓库';
});

const list = usePagedList((pageIndex, pageSize) => {
  if (!warehouseId.value) {
    return Promise.resolve({ items: [], totalCount: 0, pageIndex, pageSize });
  }
  return listInventory({
    warehouseId: warehouseId.value,
    keyword: keyword.value.trim() || undefined,
    pageIndex,
    pageSize,
  });
});

async function loadWarehouses(): Promise<void> {
  try {
    const rows = await listWarehouses();
    warehouses.value = rows;
    warehousesLoadError.value = false;
    if (rows.length && !rows.some((item) => item.id === warehouseId.value)) {
      warehouseId.value = rows[0].id;
    }
  } catch (error) {
    warehousesLoadError.value = true;
    toastError(error, '仓库列表加载失败');
  } finally {
    warehousesLoaded.value = true;
  }
}

function onWarehouseChange(event: { detail: { value: number | string } }): void {
  const index = Number(event.detail.value);
  const found = warehouses.value[index];
  if (!found || found.id === warehouseId.value) {
    return;
  }
  warehouseId.value = found.id;
}

function clearKeyword(): void {
  keyword.value = '';
  void reload();
}

// #ifdef MP-WEIXIN
/** 现场扫码：Core 无独立条码字段，按物料编码精确查询库存。 */
function scanCode(): void {
  uni.scanCode({
    success: ({ result }) => {
      const value = (result ?? '').trim();
      if (!value) {
        showToast('二维码内容为空');
        return;
      }
      keyword.value = value;
      void reload();
    },
  });
}
// #endif

function reload(): Promise<void> {
  return list.loadQuiet(true);
}

watch(warehouseId, () => {
  if (warehousesLoaded.value) {
    void reload();
  }
});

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
.inv {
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
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__picker {
    flex-shrink: 0;
    max-width: 40%;
  }

  &__warehouse {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
    padding: 0 $hui-spacing-sm;
    height: $hui-tap-height;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-lg;
  }

  &__warehouse-name {
    max-width: 220rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__search {
    display: flex;
    flex: 1;
    align-items: center;
    gap: $hui-spacing-xs;
    padding: 0 $hui-spacing-sm;
    height: $hui-tap-height;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-lg;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__clear {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48rpx;
    height: 48rpx;
  }

  &__scan {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: $hui-tap-height;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-lg;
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

  &__code {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &__uom {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__name {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-md;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__spec {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__nums {
    display: flex;
    gap: $hui-spacing-lg;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__num {
    display: flex;
    flex-direction: column;
    gap: 2rpx;
  }

  &__num-value {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__num-label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
