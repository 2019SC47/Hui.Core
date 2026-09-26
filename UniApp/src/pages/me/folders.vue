<template>
  <view class="folders">
    <view class="folders__note">
      <view class="hui-icon is-xs folders__note-icon hui-icon--collect" />
      <text class="folders__note-text">
        收藏夹是「我的收藏」的二级目录：条目要先在业务侧收藏过才能入夹，从夹里移除不会取消原收藏。
      </text>
    </view>

    <view class="folders__entry" hover-class="hui-press" @tap="toAllFavorites">
      <view class="hui-icon is-sm folders__entry-icon hui-icon--collect" />
      <view class="folders__entry-main">
        <text class="folders__entry-text">全部收藏</text>
        <text class="folders__entry-hint">按收藏时间倒序，在这里把内容收进夹子</text>
      </view>
      <view class="hui-icon is-xs folders__entry-arrow hui-icon--chevron-right" />
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有收藏夹"
      empty-hint="点右下角 + 建第一个收藏夹，再到「我的收藏」里把内容收进来"
      @retry="loadAll"
    >
      <text v-if="list.length" class="folders__summary">
        共 {{ list.length }} 个收藏夹，{{ totalItems }} 条内容
      </text>
      <view class="folders__list">
        <view v-for="folder in list" :key="folder.id" class="item" hover-class="hui-press" @tap="open(folder)">
          <image
            v-if="folder.cover"
            class="item__cover"
            :src="toFileUrl(folder.cover)"
            mode="aspectFill"
          />
          <view v-else class="item__cover item__cover--empty">
            <view class="hui-icon is-md item__cover-icon hui-icon--folder" />
          </view>

          <view class="item__main">
            <text class="item__name hui-ellipsis">{{ folder.name }}</text>
            <text v-if="folder.description" class="item__desc hui-ellipsis">{{ folder.description }}</text>
            <view class="item__tags">
              <text class="hui-chip is-pill">{{ folder.count }} 条</text>
              <text class="hui-chip is-pill item__tag">
                {{ folder.isPublic ? '公开' : '私密' }}
              </text>
              <text class="item__at">{{ atText(folder) }}</text>
            </view>
          </view>

          <view class="item__ops">
            <view class="item__op" hover-class="hui-press" @tap.stop="openEditor(folder)">改名</view>
            <view class="item__op item__op--danger" hover-class="hui-press" @tap.stop="remove(folder)">删除</view>
          </view>
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="openEditor(null)">
      <view class="hui-icon is-md is-inverse hui-icon--plus" />
    </view>

    <view v-if="editorOpen" class="editor">
      <view class="editor__scrim" @tap="closeEditor" />
      <view class="editor__panel">
        <text class="editor__title">{{ editing ? '修改收藏夹' : '新建收藏夹' }}</text>

        <view class="field" :class="{ 'field--active': focused === 'name' }">
          <text class="field__label">名称</text>
          <input
            v-model="nameInput"
            class="field__input"
            maxlength="50"
            placeholder="例如：技术收藏、待读清单"
            placeholder-class="field__placeholder"
            @focus="focused = 'name'"
            @blur="focused = ''"
          />
          <text class="field__counter">{{ nameInput.length }}/50</text>
        </view>

        <view class="field field--area" :class="{ 'field--active': focused === 'description' }">
          <text class="field__label">描述</text>
          <textarea
            v-model="descriptionInput"
            class="field__textarea"
            maxlength="200"
            auto-height
            placeholder="说说这个夹子装什么（可留空）"
            placeholder-class="field__placeholder"
            @focus="focused = 'description'"
            @blur="focused = ''"
          />
          <text class="field__counter">{{ descriptionInput.length }}/200</text>
        </view>

        <view class="public-row" hover-class="hui-press" @tap="isPublicInput = !isPublicInput">
          <view class="public-row__main">
            <text class="public-row__label">公开</text>
            <text class="public-row__hint">服务端会带上公开态，关闭后仍只有自己能看</text>
          </view>
          <view class="toggle" :class="{ 'toggle--on': isPublicInput }">
            <view class="toggle__knob" />
          </view>
        </view>

        <view class="editor__foot">
          <view class="editor__ghost" hover-class="hui-press" @tap="closeEditor">取消</view>
          <view
            class="editor__submit"
            :class="{ 'editor__submit--busy': submitting }"
            hover-class="hui-press-dark"
            @tap="submit"
          >
            {{ submitting ? '保存中…' : '保存' }}
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import {
  createFavoriteFolder,
  deleteFavoriteFolder,
  listFavoriteFolders,
  updateFavoriteFolder,
  type FavoriteFolder,
} from '@/api/recommend';
import { navigateTo } from '@/utils/navigate';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { timeAgo, toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const list = ref<FavoriteFolder[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');

const editorOpen = ref(false);
const editing = ref<FavoriteFolder | null>(null);
const nameInput = ref('');
const descriptionInput = ref('');
const isPublicInput = ref(false);
const submitting = ref(false);
/** 只做视觉焦点态：小程序 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

const totalItems = computed(() => list.value.reduce((sum, folder) => sum + folder.count, 0));

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const folders = await listFavoriteFolders();
    list.value = folders;
    state.value = folders.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

/** 服务端按创建时间排序，最近改过条目会刷新 UpdatedAt，所以有值时展示更新而不是创建。 */
function atText(folder: FavoriteFolder): string {
  return `更新于 ${timeAgo(folder.updatedAt ?? folder.createdAt)}`;
}

function toAllFavorites(): void {
  navigateTo('/pages/me/activity?kind=favorites');
}

function open(folder: FavoriteFolder): void {
  navigateTo(`/pages/me/folder?id=${folder.id}&name=${encodeURIComponent(folder.name)}`);
}

function openEditor(folder: FavoriteFolder | null): void {
  editing.value = folder;
  nameInput.value = folder?.name ?? '';
  descriptionInput.value = folder?.description ?? '';
  isPublicInput.value = folder?.isPublic ?? false;
  editorOpen.value = true;
}

function closeEditor(): void {
  editorOpen.value = false;
  focused.value = '';
}

async function submit(): Promise<void> {
  const name = nameInput.value.trim();
  if (!name) {
    showToast('请输入收藏夹名称');
    return;
  }
  if (submitting.value) {
    return;
  }

  submitting.value = true;
  const input = {
    name,
    description: descriptionInput.value.trim() || undefined,
    isPublic: isPublicInput.value,
  };

  try {
    if (editing.value) {
      await updateFavoriteFolder(editing.value.id, input);
    } else {
      await createFavoriteFolder(input);
    }
    showToast('已保存', 'success');
    closeEditor();
    await loadAll();
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

async function remove(folder: FavoriteFolder): Promise<void> {
  const accepted = await showConfirm(
    folder.count
      ? `删除「${folder.name}」后，夹内 ${folder.count} 条收录记录会一起清掉，收藏本身仍然保留。`
      : `删除「${folder.name}」后无法恢复。`,
    '删除收藏夹'
  );
  if (!accepted) {
    return;
  }

  try {
    await deleteFavoriteFolder(folder.id);
    showToast('已删除', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '删除失败');
  }
}

let loaded = false;

onShow(() => {
  if (!loaded) {
    loaded = true;
    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
    void loadAll();
  }
});
</script>

<style lang="scss" scoped>
.folders {
  min-height: 100vh;
  padding: 0 0 200rpx;
  background: $hui-bg-color-page;

  &__note {
    display: flex;
    align-items: flex-start;
    padding: $hui-spacing-sm $hui-gap-page-x;
    background: $hui-color-primary-light;
  }

  &__note-icon {
    flex-shrink: 0;
    margin-top: 4rpx;
    margin-right: $hui-spacing-xs;
  }

  &__note-text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }

  /* 收藏夹只是二级目录，全部收藏要能从这一页直接回得去 */
  &__entry {
    display: flex;
    align-items: center;
    margin: $hui-spacing-sm $hui-gap-page-x 0;
    padding: $hui-spacing-sm $hui-spacing-base;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
  }

  &__entry-icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__entry-main {
    flex: 1;
    min-width: 0;
  }

  &__entry-text {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__entry-hint {
    display: block;
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__entry-arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__summary {
    display: block;
    padding: $hui-spacing-base $hui-gap-page-x 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__list {
    margin: $hui-spacing-sm $hui-gap-page-x 0;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
    overflow: hidden;
  }
}

.item {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__cover {
    flex-shrink: 0;
    width: 108rpx;
    height: 108rpx;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-sm;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__cover-icon {
    color: $hui-text-color-placeholder;
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__desc {
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__tags {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__tag {
    margin-left: $hui-spacing-xs;
  }

  &__at {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__ops {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__op {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    height: $hui-tap-height;
    padding: 0 0 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    &--danger {
      color: $hui-color-danger;
    }
  }
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(80rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;
}

.editor {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;

  /* 令牌里没有遮罩色，用正文深色 + 透明度压暗背景，不新写字面色值 */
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
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
    box-shadow: $hui-shadow-pop;
  }

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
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
    margin-right: $hui-spacing-base;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;
  }

  &__submit {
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

.field {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm});
  padding: $hui-spacing-sm 0;
  border-bottom: 2rpx solid $hui-border-color;

  &--area {
    align-items: flex-start;
  }

  &--active {
    border-bottom-color: $hui-color-primary;

    .field__label {
      color: $hui-color-primary-text;
    }
  }

  &__label {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-control-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__textarea {
    flex: 1;
    min-width: 0;
    min-height: $hui-control-height;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__counter {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.public-row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm});
  padding: $hui-spacing-sm 0;

  &__main {
    flex: 1;
    min-width: 0;
    padding-right: $hui-spacing-base;
  }

  &__label {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

/*
 * 开关用 view 自绘而不是原生 switch：二态语义要在两端保持一致的令牌配色，
 * 原生组件的着色只能传字面色值。
 */
.toggle {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  width: 88rpx;
  height: 48rpx;
  padding: 4rpx;
  background: $hui-border-color-strong;
  border-radius: $hui-radius-pill;
  box-sizing: border-box;
  transition: background-color 0.2s ease;

  &--on {
    background: $hui-color-primary;
  }

  &__knob {
    width: 40rpx;
    height: 40rpx;
    background: $hui-text-color-inverse;
    border-radius: 50%;
    transition: transform 0.2s ease;
  }

  &--on &__knob {
    transform: translateX(40rpx);
  }
}
</style>
