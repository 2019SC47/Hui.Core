<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { ContactGroupDto } from '@/types/social';
import { GROUP_NAME_MAX, groupFormError, nextGroupSort } from '@/utils/social';

const router = useRouter();
const goBack = useNavBack();

const groups = ref<ContactGroupDto[]>([]);
const ungroupedCount = ref(0);
const loading = ref(true);
const error = ref(false);
const loaded = ref(false);

const editor = reactive({
  visible: false,
  id: '',
  name: '',
  sort: '0',
  saving: false,
  /** 校验错误靠近字段显示，不只弹 Toast（UI 规范第 7 节） */
  nameError: '',
});

async function loadAll(): Promise<void> {
  loading.value = true;
  error.value = false;
  try {
    // 组内计数与未分组计数都来自 groups/summary，不拉好友列表自己数
    const summary = await socialApi.getGroupSummary();
    groups.value = summary.groups;
    ungroupedCount.value = summary.ungroupedCount;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
    loaded.value = true;
  }
}

onMounted(loadAll);

function openCreate(): void {
  editor.id = '';
  editor.name = '';
  editor.sort = String(nextGroupSort(groups.value));
  editor.nameError = '';
  editor.visible = true;
}

function openRename(group: ContactGroupDto): void {
  editor.id = group.id;
  editor.name = group.name;
  editor.sort = String(group.sort);
  editor.nameError = '';
  editor.visible = true;
}

async function submit(): Promise<void> {
  editor.nameError = groupFormError(editor.name, groups.value, editor.id || null);
  if (editor.nameError) {
    return;
  }
  if (editor.saving) {
    return;
  }
  editor.saving = true;
  try {
    // sort 现在可省略（不传即保留原值），本面板始终展示排序，照常提交用户改后的数
    await socialApi.saveGroup({
      id: editor.id || undefined,
      name: editor.name.trim(),
      sort: Number(editor.sort) || 0,
    });
    showToast('已保存');
    editor.visible = false;
    await loadAll();
  } catch {
    // 重名等后端裁决失败由 http 拦截器 toast 服务端文案
  } finally {
    editor.saving = false;
  }
}

async function remove(group: ContactGroupDto): Promise<void> {
  try {
    await showConfirmDialog({
      title: '删除分组',
      message: group.friendCount
        ? `删除「${group.name}」后，组内 ${group.friendCount} 位好友会变成未分组，好友关系不受影响。`
        : `删除「${group.name}」后无法恢复。`,
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  try {
    await socialApi.deleteGroup(group.id);
    showToast('已删除');
    await loadAll();
  } catch {
    // 失败提示由 http 拦截器统一 toast
  }
}

function toUngrouped(): void {
  void router.push({ name: 'social-friends', query: { group: 'ungrouped' } });
}
</script>

<template>
  <div class="groups-page">
    <van-nav-bar title="联系人分组" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="openCreate">新建</span>
      </template>
    </van-nav-bar>

    <div class="groups-note">
      <van-icon name="info-o" size="14" class="groups-note-icon" />
      <p>分组只用来归类好友：排序值越小越靠前，名称不能重复；删除分组会把组内好友变成未分组。</p>
    </div>

    <StateBlock
      :loading="loading"
      :error="error"
      :empty="!error && loaded && !groups.length && !ungroupedCount"
      empty-text="还没有分组，点右上角「新建」建第一个"
      @retry="loadAll"
    >
      <button v-if="ungroupedCount" type="button" class="groups-stat" @click="toUngrouped">
        {{ ungroupedCount }} 位好友还没有分组
        <van-icon name="arrow" class="groups-stat-arrow" />
      </button>
      <div class="groups-list">
        <div v-for="group in groups" :key="group.id" class="group-row">
          <div class="group-main">
            <p class="group-name">{{ group.name }}</p>
            <p class="group-meta">
              {{ group.friendCount }} 位好友<span v-if="group.friendCount === 0"> · 空分组</span>
              <span class="group-dot">·</span>
              <span class="num">排序 {{ group.sort }}</span>
            </p>
          </div>
          <button type="button" class="group-op" @click="openRename(group)">改名</button>
          <button type="button" class="group-op group-op--danger" @click="remove(group)">删除</button>
        </div>
      </div>
    </StateBlock>

    <van-popup v-model:show="editor.visible" position="bottom" round safe-area-inset-bottom>
      <div class="groups-editor">
        <h2>{{ editor.id ? '修改分组' : '新建分组' }}</h2>
        <van-field
          v-model="editor.name"
          label="名称"
          :maxlength="GROUP_NAME_MAX"
          :error-message="editor.nameError"
          placeholder="例如：家人、同事"
        />
        <van-field v-model="editor.sort" label="排序" type="digit" placeholder="0">
          <template #extra><span class="groups-sort-hint">越小越靠前</span></template>
        </van-field>
        <div class="groups-editor-actions">
          <van-button block :disabled="editor.saving" @click="editor.visible = false">取消</van-button>
          <van-button block type="primary" :loading="editor.saving" @click="submit">保存</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.groups-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

.nav-action {
  font-size: 14px;
  color: var(--h5-text-secondary);
}

.groups-note {
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  background: var(--h5-primary-soft);
}

.groups-note p {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.groups-note-icon {
  margin-top: 2px;
  color: var(--h5-primary);
}

.groups-stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: calc(100% - 2 * var(--h5-gap-lg));
  min-height: 44px;
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: 0 var(--h5-gap-md);
  border: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: var(--h5-primary);
  font-size: 13px;
  text-align: left;
}

.groups-stat:active {
  background: var(--h5-fill);
}

.groups-stat-arrow {
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.groups-list {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.group-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-height: 64px;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

.group-row + .group-row {
  border-top: 1px solid var(--h5-hairline);
}

.group-main {
  flex: 1;
  min-width: 0;
}

.group-name {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-meta {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.group-dot {
  margin: 0 var(--h5-gap-xs);
}

.group-op {
  flex: none;
  height: 44px;
  padding: 0 var(--h5-gap-sm);
  border: 0;
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.group-op:active {
  color: var(--h5-text);
}

.group-op--danger {
  color: #ee0a24;
}

.groups-editor {
  padding: var(--h5-gap-lg);
}

.groups-editor h2 {
  margin: 0 0 var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.groups-editor :deep(.van-cell-group),
.groups-editor :deep(.van-field) {
  padding: var(--h5-gap-sm) 0;
}

.groups-sort-hint {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.groups-editor-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-lg);
}

.groups-editor-actions .van-button {
  height: 44px;
}
</style>
