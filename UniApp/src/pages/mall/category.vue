<template>
  <view class="page">
    <view class="rail">
      <scroll-view class="rail__side" scroll-y :show-scrollbar="false">
        <view
          v-for="cat in parentCategories"
          :key="cat.id || 'all'"
          class="rail__side-item hui-row-line"
          :class="{ 'is-on': activeParentId === cat.id }"
          hover-class="hui-press"
          @tap="selectParent(cat.id)"
        >
          {{ cat.name || '全部' }}
        </view>
      </scroll-view>

      <view class="rail__main">
        <scroll-view v-if="children.length" class="sub" scroll-x :show-scrollbar="false">
          <view class="sub__inner">
            <view
              class="sub__item hui-chip is-pill"
              :class="{ 'is-on': activeChildId === '' }"
              hover-class="hui-press"
              @tap="selectChild('')"
            >
              全部
            </view>
            <view
              v-for="cat in children"
              :key="cat.id"
              class="sub__item hui-chip is-pill"
              :class="{ 'is-on': activeChildId === cat.id }"
              hover-class="hui-press"
              @tap="selectChild(cat.id)"
            >
              {{ cat.name }}
            </view>
          </view>
        </scroll-view>

        <state-block
          :state="state"
          :error-text="errorText"
          empty-text="该分类下暂无在售商品"
          @retry="reload"
        >
          <view class="grid">
            <view class="grid__inner">
              <mall-product-card v-for="product in items" :key="product.id" class="grid__item" :product="product" />
            </view>
            <view v-if="loadingMore" class="grid__hint">加载中...</view>
            <view v-else-if="finished && items.length" class="grid__hint">没有更多了</view>
          </view>
        </state-block>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listCategories, listProducts, type MallCategory, type MallProduct } from '@/api/mall';
import { usePagedList } from '@/composables/use-paged-list';
import { toastError } from '@/utils/ui';

const categories = ref<MallCategory[]>([]);
const activeParentId = ref('');
const activeChildId = ref('');

/** 「全部」占位项没有 id，用空串参与选中比较。 */
const parentCategories = computed<MallCategory[]>(() => [
  { id: '', parentId: null, name: '全部', icon: null, sort: 0 },
  ...categories.value.filter((cat) => !cat.parentId),
]);

const children = computed(() =>
  activeParentId.value ? categories.value.filter((cat) => cat.parentId === activeParentId.value) : []
);

/** 选中子分类时按子分类查，否则按父分类查。 */
const queryCategoryId = computed(() => activeChildId.value || (activeParentId.value || undefined));

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList<MallProduct>((pageIndex, pageSize) =>
  listProducts({ pageIndex, pageSize, categoryId: queryCategoryId.value })
);

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function selectParent(categoryId: string): void {
  if (activeParentId.value === categoryId) {
    return;
  }

  activeParentId.value = categoryId;
  activeChildId.value = '';
  void reload();
}

function selectChild(categoryId: string): void {
  if (activeChildId.value === categoryId) {
    return;
  }

  activeChildId.value = categoryId;
  void reload();
}

/** 首页分类入口可能直接带子分类进来，先归位到它的父级。 */
function applyPreset(categoryId: string): void {
  const target = categories.value.find((cat) => cat.id === categoryId);
  if (!target) {
    return;
  }

  if (target.parentId) {
    activeParentId.value = target.parentId;
    activeChildId.value = target.id;
  } else {
    activeParentId.value = target.id;
  }
}

const presetId = ref('');

onLoad((query) => {
  presetId.value = query?.categoryId ?? '';
});

onShow(async () => {
  if (!categories.value.length) {
    try {
      categories.value = await listCategories();
    } catch {
      /* 分类拿不到时仍展示全部商品，不让侧栏阻塞列表 */
    }
  }

  if (presetId.value) {
    applyPreset(presetId.value);
    presetId.value = '';
  }

  void reload();
});

onPullDownRefresh(async () => {
  void reload();
  uni.stopPullDownRefresh();
});

/** 外层页面触底走右列分页，保持和其它列表页一致的加载手感。 */
onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.rail {
  display: flex;

  &__side {
    flex-shrink: 0;
    width: 176rpx;
    /* 侧栏自身占满一屏并内部滚动，右侧商品列表跟随页面滚动 */
    height: 100vh;
    background: $hui-bg-color;
  }

  &__side-item {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    &.is-on {
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary-text;
      background: $hui-bg-color-page;
    }
  }

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
}

.sub {
  flex-shrink: 0;
  background: $hui-bg-color-page;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    align-items: center;
    padding: $hui-spacing-sm;
  }

  &__item {
    flex-shrink: 0;
    height: 64rpx;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-xs;
  }
}

.grid {
  flex: 1;
  padding-bottom: $hui-spacing-xl;

  &__inner {
    display: flex;
    flex-wrap: wrap;
    padding: 0 $hui-spacing-sm;
    gap: $hui-spacing-sm;
  }

  &__item {
    width: calc(50% - #{$hui-spacing-sm} / 2);
    background: $hui-bg-color;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
