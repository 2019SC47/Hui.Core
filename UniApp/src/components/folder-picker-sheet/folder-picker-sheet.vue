<template>
  <view v-if="open" class="fps">
    <view class="fps__scrim" @tap="close" />
    <view class="fps__panel">
      <text class="fps__title">归入收藏夹</text>
      <text class="fps__hint">勾选要归入的收藏夹，取消勾选即移出；移出不会取消原收藏。</text>

      <state-block v-if="loadState === 'loading'" state="loading" loading-text="加载收藏夹" />
      <state-block
        v-else-if="loadState === 'error'"
        state="error"
        :error-text="loadError"
        retry-text="重新加载"
        @retry="reload"
      />
      <scroll-view v-else-if="folders.length" class="fps__scroll" scroll-y :show-scrollbar="false">
        <view
          v-for="folder in folders"
          :key="folder.id"
          class="fps__item"
          hover-class="hui-press"
          @tap="toggleFolder(folder.id)"
        >
          <text class="fps__name hui-ellipsis">{{ folder.name }}</text>
          <text class="hui-chip is-pill fps__count">{{ folder.count }} 条</text>
          <view class="fps__box" :class="{ 'fps__box--on': selected.has(folder.id) }">
            <view v-if="selected.has(folder.id)" class="fps__tick" />
          </view>
        </view>
      </scroll-view>
      <text v-else class="fps__empty">还没有收藏夹，先去「我的收藏」新建一个。</text>

      <view class="fps__foot">
        <view class="fps__ghost" hover-class="hui-press" @tap="close">取消</view>
        <view
          v-if="folders.length"
          class="fps__save"
          :class="{ 'fps__save--busy': saving }"
          hover-class="hui-press-dark"
          @tap="commit"
        >
          {{ saving ? '保存中' : '保存' }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  addFavoriteFolderItem,
  getFavoriteFolderIdsByContent,
  listFavoriteFolders,
  removeFavoriteFolderItem,
  type FavoriteFolder,
} from '@/api/recommend';
import { buildInitialSelection, diffSelection } from '@/utils/folder-selection';
import { showToast, toastError } from '@/utils/ui';

const props = defineProps<{
  open: boolean;
  /** 收藏入口已按可入夹的内容类型出现，这里只会收到 blog / forum / space / video。 */
  contentType: string;
  contentId: string;
}>();

const emit = defineEmits<{ close: [] }>();

type LoadState = 'loading' | 'ready' | 'error';

const folders = ref<FavoriteFolder[]>([]);
const selected = ref<Set<string>>(new Set());
/** 打开时服务端回显的归属集合，保存时据此算差异，避免把没动的夹重复提交。 */
const initial = ref<Set<string>>(new Set());
const loadState = ref<LoadState>('loading');
const loadError = ref('加载失败');
const saving = ref(false);

async function reload(): Promise<void> {
  loadState.value = 'loading';
  loadError.value = '加载失败';
  try {
    const [folderRows, serverIds] = await Promise.all([
      listFavoriteFolders(),
      getFavoriteFolderIdsByContent(props.contentType, props.contentId),
    ]);
    folders.value = folderRows;
    const checked = buildInitialSelection(folderRows, serverIds);
    initial.value = new Set(checked);
    selected.value = new Set(checked);
    loadState.value = 'ready';
  } catch (error) {
    loadError.value = error instanceof Error && error.message ? error.message : '加载失败';
    loadState.value = 'error';
  }
}

/** 每次重新打开都按服务端最新归属回显，不残留上一次编辑到一半的勾选。 */
watch(
  () => props.open,
  (opened) => {
    if (opened && props.contentId) {
      void reload();
    }
  }
);

function toggleFolder(id: string): void {
  const next = new Set(selected.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  selected.value = next;
}

function close(): void {
  emit('close');
}

/**
 * 逐夹提交差异：加项幂等、移出不判前置，成功才落勾选，失败按服务端原文逐字提示并回退该项，
 * 让界面收敛到真实状态而不在前端预判「必须先收藏」。
 */
async function commit(): Promise<void> {
  if (saving.value) {
    return;
  }

  const orderedIds = folders.value.map((folder) => folder.id);
  const { added, removed } = diffSelection(orderedIds, initial.value, selected.value);
  if (!added.length && !removed.length) {
    close();
    return;
  }

  saving.value = true;
  let changed = 0;
  try {
    for (const id of added) {
      try {
        await addFavoriteFolderItem(id, { contentType: props.contentType, contentId: props.contentId });
        initial.value.add(id);
        changed += 1;
      } catch (error) {
        const next = new Set(selected.value);
        next.delete(id);
        selected.value = next;
        toastError(error, '归入失败');
      }
    }
    for (const id of removed) {
      try {
        await removeFavoriteFolderItem(id, props.contentType, props.contentId);
        initial.value.delete(id);
        changed += 1;
      } catch (error) {
        const next = new Set(selected.value);
        next.add(id);
        selected.value = next;
        toastError(error, '移出失败');
      }
    }
    if (changed) {
      showToast(changed === added.length + removed.length ? '已更新收藏夹归属' : '部分更新，请查看提示', 'success');
    }
    // 全部成功才关闭；有失败时留在浮层里，用户能看到已回退的勾选。
    if (changed === added.length + removed.length) {
      close();
    }
  } finally {
    saving.value = false;
  }
}
</script>

<style lang="scss" scoped>
.fps {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 70;
  display: flex;
  align-items: flex-end;

  /* 令牌里没有遮罩色，沿用其它浮层的正文深色 + 透明度压暗背景 */
  &__scrim {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    background: $hui-text-color;
    opacity: 0.42;
  }

  &__panel {
    position: relative;
    width: 100%;
    max-height: 80vh;
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
    box-shadow: $hui-shadow-pop;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__scroll {
    max-height: 480rpx;
    margin-top: $hui-spacing-sm;
  }

  &__item {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: $hui-spacing-xs 0;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__count {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    margin-right: $hui-spacing-sm;
  }

  &__box {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40rpx;
    height: 40rpx;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-sm;

    &--on {
      background: $hui-color-primary;
      border-color: $hui-color-primary;
    }
  }

  /* 勾选符号用两段旋转的边框画出对勾，避免为一个状态再引入图标资源 */
  &__tick {
    width: 16rpx;
    height: 8rpx;
    margin-top: -6rpx;
    border-left: 3rpx solid $hui-text-color-inverse;
    border-bottom: 3rpx solid $hui-text-color-inverse;
    transform: rotate(-45deg);
  }

  &__empty {
    display: block;
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;
  }

  &__save {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 200rpx;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }
}
</style>
