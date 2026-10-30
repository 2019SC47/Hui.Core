<template>
  <view class="erp">
    <view class="hui-cover">
      <view class="hui-cover__row">
        <text class="hui-cover__title">仓储查询</text>
        <text class="hui-cover__sub">Hui ERP</text>
      </view>
      <text class="hui-cover__sub">库存、物料与收货单移动查询</text>
    </view>

    <view class="hui-sheet erp__sheet">
      <view class="tiles hui-tile-grid">
        <view
          v-for="entry in ENTRIES"
          :key="entry.label"
          class="hui-tile"
          hover-class="hui-press"
          @tap="openEntry(entry)"
        >
          <view class="hui-magnet">
            <view class="hui-icon" :class="`hui-icon--primary-${entry.icon}`" />
          </view>
          <text class="hui-tile__label">{{ entry.label }}</text>
        </view>
      </view>
      <text class="erp__hint">现场扫码收发货、盘点等写入口随 UW5 批次接入</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';

/** ERP 聚合入口：本批只收拢只读查询（库存 / 物料 / 收货单），金额与来源仍由服务端裁决。 */

interface ErpEntry {
  label: string;
  icon: string;
  url: string;
}

const ENTRIES: ErpEntry[] = [
  { label: '库存查询', icon: 'folder', url: '/pages/erp/inventory' },
  { label: '物料查询', icon: 'scan', url: '/pages/erp/material' },
  { label: '收货单', icon: 'doc', url: '/pages/erp/goods-receipts' },
];

function openEntry(entry: ErpEntry): void {
  if (requireLogin()) {
    navigateTo(entry.url);
  }
}
</script>

<style lang="scss" scoped>
.erp {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__sheet {
    padding: $hui-spacing-base;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
  }
}

.tiles {
  margin-top: $hui-spacing-base;
}
</style>
