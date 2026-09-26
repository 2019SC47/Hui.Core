<template>
  <view class="groups">
    <view class="groups__note">
      <view class="hui-icon is-xs groups__note-icon hui-icon--users" />
      <text class="groups__note-text">
        分组只用来归类好友：排序值越小越靠前，名称不能重复；删除分组会把组内好友变成未分组。
      </text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有分组"
      empty-hint="点右下角 + 新建第一个分组，再到好友的「更多」里设置分组"
      @retry="loadAll"
    >
      <text v-if="ungroupedCount" class="groups__stat">{{ ungroupedCount }} 位好友还没有分组</text>
      <view class="groups__list">
        <view v-for="(group, index) in list" :key="group.id" class="row">
          <view class="row__index">{{ index + 1 }}</view>
          <view class="row__main">
            <text class="row__name hui-ellipsis">{{ group.name }}</text>
            <view class="row__tags">
              <text class="hui-chip is-pill">{{ friendCount(group.id) }} 位好友</text>
              <text class="hui-chip is-pill row__tag">排序 {{ group.sort }}</text>
            </view>
          </view>
          <view class="row__op" hover-class="hui-press" @tap="openEditor(group)">改名</view>
          <view class="row__op row__op--danger" hover-class="hui-press" @tap="remove(group)">删除</view>
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="openEditor(null)">
      <view class="hui-icon is-md is-inverse hui-icon--plus" />
    </view>

    <view v-if="editorOpen" class="editor">
      <view class="editor__scrim" @tap="closeEditor" />
      <view class="editor__panel">
        <text class="editor__title">{{ editing ? '修改分组' : '新建分组' }}</text>

        <view class="field" :class="{ 'field--active': focused === 'name' }">
          <text class="field__label">名称</text>
          <input
            v-model="nameInput"
            class="field__input"
            maxlength="20"
            placeholder="例如：家人、同事"
            placeholder-class="field__placeholder"
            @focus="focused = 'name'"
            @blur="focused = ''"
          />
        </view>

        <view class="field" :class="{ 'field--active': focused === 'sort' }">
          <text class="field__label">排序</text>
          <input
            v-model="sortInput"
            class="field__input"
            type="number"
            placeholder="0"
            placeholder-class="field__placeholder"
            @focus="focused = 'sort'"
            @blur="focused = ''"
          />
          <text class="field__hint">越小越靠前</text>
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
  deleteContactGroup,
  listContactGroups,
  listFriends,
  saveContactGroup,
  type ContactGroup,
  type Friend,
} from '@/api/social';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const friends = ref<Friend[]>([]);
const list = ref<ContactGroup[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');

const editorOpen = ref(false);
const editing = ref<ContactGroup | null>(null);
const nameInput = ref('');
const sortInput = ref('0');
const submitting = ref(false);
/** 只做视觉焦点态：小程序 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

/**
 * 组内好友数与未分组人数按已加载的好友全量统计：
 * `/groups` 不返回 friendCount，好友页改走分页后也只有这里能拿到完整名单。
 */
const countByGroup = computed(() => {
  const counts = new Map<string, number>();
  friends.value.forEach((friend) => {
    if (friend.groupId) {
      counts.set(friend.groupId, (counts.get(friend.groupId) ?? 0) + 1);
    }
  });

  return counts;
});

const ungroupedCount = computed(() => {
  const known = new Set(list.value.map((group) => group.id));

  return friends.value.filter((friend) => !friend.groupId || !known.has(friend.groupId)).length;
});

function friendCount(groupId: string): number {
  return countByGroup.value.get(groupId) ?? 0;
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const [groups, rows] = await Promise.all([listContactGroups(), listFriends()]);
    list.value = groups;
    friends.value = rows;
    state.value = groups.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function openEditor(group: ContactGroup | null): void {
  editing.value = group;
  nameInput.value = group?.name ?? '';
  sortInput.value = String(group ? group.sort : nextSort());
  editorOpen.value = true;
}

function closeEditor(): void {
  editorOpen.value = false;
  focused.value = '';
}

/** 新建默认排到最后，避免和已有分组挤在同一个排序值上。 */
function nextSort(): number {
  return list.value.reduce((max, group) => Math.max(max, group.sort), 0) + 10;
}

async function submit(): Promise<void> {
  const name = nameInput.value.trim();
  if (!name) {
    showToast('请输入分组名称');
    return;
  }
  if (submitting.value) {
    return;
  }

  submitting.value = true;
  try {
    // 排序值现在可省略（不传即保留原值），本面板始终展示排序，所以照常提交用户改后的数。
    await saveContactGroup({
      id: editing.value?.id,
      name,
      sort: Number(sortInput.value) || 0,
    });
    showToast('已保存', 'success');
    closeEditor();
    await loadAll();
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

async function remove(group: ContactGroup): Promise<void> {
  const count = friendCount(group.id);
  const accepted = await showConfirm(
    count
      ? `删除「${group.name}」后，组内 ${count} 位好友会变成未分组，好友关系不受影响。`
      : `删除「${group.name}」后无法恢复。`,
    '删除分组'
  );
  if (!accepted) {
    return;
  }

  try {
    await deleteContactGroup(group.id);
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
.groups {
  min-height: 100vh;
  padding-bottom: 200rpx;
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

  &__stat {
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

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__index {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-row-dense;
    height: $hui-row-dense;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    border-radius: 50%;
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

  &__tags {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__tag {
    margin-left: $hui-spacing-xs;
  }

  &__op {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    flex-shrink: 0;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;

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
    margin-top: $hui-spacing-base;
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
  border-bottom: 2rpx solid $hui-border-color;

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

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__hint {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
