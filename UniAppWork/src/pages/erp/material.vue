<template>
  <view class="mat">
    <view class="search">
      <view class="search__box">
        <view class="hui-icon is-xs hui-icon--search" />
        <input
          v-model="code"
          class="search__input"
          placeholder="输入或扫描物料编码"
          confirm-type="search"
          @confirm="search"
        />
        <view v-if="code" class="search__clear" hover-class="hui-press" @tap="clearCode">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
      </view>
      <button class="search__go" hover-class="hui-press" :disabled="searching" @tap="search">
        {{ searching ? '查询中' : '查询' }}
      </button>
      <!-- #ifdef MP-WEIXIN -->
      <button class="search__scan" hover-class="hui-press" @tap="scanCode">
        <view class="hui-icon is-xs hui-icon--scan" />
      </button>
      <!-- #endif -->
    </view>

    <view v-if="searched" class="result">
      <view v-if="state === 'error'" class="miss">
        <text class="miss__title">物料查询失败</text>
        <text class="miss__hint">网络或权限异常，编码「{{ searchedCode }}」未判定为不存在</text>
        <view class="retry__action" hover-class="hui-press" @tap="search">重新查询</view>
      </view>
      <view v-else-if="material" class="card">
        <view class="card__head">
          <text class="card__code">{{ material.code }}</text>
          <text class="card__uom">{{ material.uomName || material.uomCode }}</text>
        </view>
        <text class="card__name">{{ material.name }}</text>
        <text v-if="material.specification" class="card__line">规格：{{ material.specification }}</text>
        <text v-if="material.model" class="card__line">型号：{{ material.model }}</text>
        <view class="card__flags">
          <text class="hui-chip" :class="material.stockManaged ? 'is-outline' : ''">
            {{ material.stockManaged ? '库存管理' : '非库存管理' }}
          </text>
        </view>
      </view>
      <view v-else class="miss">
        <text class="miss__title">未找到物料</text>
        <text class="miss__hint">编码「{{ searchedCode }}」不存在或未启用</text>
      </view>
    </view>
    <view v-else class="lead">
      <text class="lead__text">输入物料编码精确定位物料；微信小程序内可扫码填充。</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { getMaterialByCode, type ErpMaterial } from '@/api/erp';
import { showToast, toastError } from '@/utils/ui';

/** 物料扫码定位的前置形态：Core 未建 barcode 字段，本批按编码精确查询。 */

type SearchState = 'ready' | 'empty' | 'error';

const code = ref('');
const searchedCode = ref('');
const material = ref<ErpMaterial | null>(null);
const searched = ref(false);
const searching = ref(false);
const state = ref<SearchState>('ready');

async function search(): Promise<void> {
  const value = code.value.trim();
  if (!value) {
    showToast('请输入物料编码');
    return;
  }
  if (searching.value) {
    return;
  }
  searching.value = true;
  try {
    material.value = await getMaterialByCode(value);
    state.value = material.value ? 'ready' : 'empty';
  } catch (error) {
    // 请求失败不能当作「物料不存在」，否则断网与无权限会被误报成编码错误
    material.value = null;
    state.value = 'error';
    toastError(error, '物料查询失败');
  } finally {
    searchedCode.value = value;
    searched.value = true;
    searching.value = false;
  }
}

function clearCode(): void {
  code.value = '';
  searched.value = false;
  material.value = null;
  state.value = 'ready';
}

// #ifdef MP-WEIXIN
function scanCode(): void {
  uni.scanCode({
    success: ({ result }) => {
      const value = (result ?? '').trim();
      if (!value) {
        showToast('二维码内容为空');
        return;
      }
      code.value = value;
      void search();
    },
  });
}
// #endif
</script>

<style lang="scss" scoped>
.mat {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.search {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__box {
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

  &__go {
    flex-shrink: 0;
    margin: 0;
    padding: 0 $hui-spacing-base;
    height: $hui-tap-height;
    line-height: $hui-tap-height;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &[disabled] {
      opacity: 0.6;
      color: $hui-text-color-inverse;
      background-color: $hui-color-primary;
    }
  }

  &__scan {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    padding: 0;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-lg;

    &::after {
      border: none;
    }
  }
}

.lead {
  padding: $hui-spacing-lg $hui-gap-page-x 0;
}

.lead__text {
  font-size: $hui-font-size-sm;
  line-height: 44rpx;
  color: $hui-text-color-secondary;
}

.result {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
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
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-medium;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__line {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__flags {
    display: flex;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-sm;
  }
}

.miss {
  padding: $hui-spacing-xl $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  text-align: center;
}

.miss__title {
  display: block;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color;
}

.miss__hint {
  display: block;
  margin-top: $hui-spacing-xs;
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
}

.retry__action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: $hui-tap-height;
  margin-top: $hui-spacing-md;
  padding: 0 $hui-spacing-lg;
  font-size: $hui-font-size-base;
  color: $hui-color-primary;
  background: $hui-bg-color;
  border: 2rpx solid $hui-color-primary-border;
  border-radius: $hui-radius-pill;
}
</style>
