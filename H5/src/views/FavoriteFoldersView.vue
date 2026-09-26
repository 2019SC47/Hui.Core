<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { showConfirmDialog, showToast } from 'vant';

import * as activityApi from '@/api/modules/activity';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { FavoriteFolderDto } from '@/types/activity';

const goBack = useNavBack();
const folders = ref<FavoriteFolderDto[]>([]);
const loading = ref(true);
const error = ref(false);
const editorVisible = ref(false);
const saving = ref(false);
const editingId = ref<string>();
const form = reactive({ name: '', description: '', isPublic: false });

async function load(): Promise<void> {
  loading.value = true;
  error.value = false;
  try {
    folders.value = await activityApi.getFavoriteFolders();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function openEditor(folder?: FavoriteFolderDto): void {
  editingId.value = folder?.id;
  form.name = folder?.name ?? '';
  form.description = folder?.description ?? '';
  form.isPublic = folder?.isPublic ?? false;
  editorVisible.value = true;
}

async function save(): Promise<void> {
  const name = form.name.trim();
  if (!name) return void showToast('请输入收藏夹名称');
  saving.value = true;
  try {
    const input = { name, description: form.description.trim(), isPublic: form.isPublic };
    if (editingId.value) await activityApi.updateFavoriteFolder(editingId.value, input);
    else await activityApi.createFavoriteFolder(input);
    editorVisible.value = false;
    await load();
    showToast('保存成功');
  } finally {
    saving.value = false;
  }
}

async function remove(folder: FavoriteFolderDto): Promise<void> {
  try {
    await showConfirmDialog({ title: '删除收藏夹', message: `确定删除“${folder.name}”？不会取消原内容收藏。` });
  } catch {
    return;
  }
  await activityApi.deleteFavoriteFolder(folder.id);
  folders.value = folders.value.filter((item) => item.id !== folder.id);
  showToast('已删除');
}

onMounted(load);
</script>

<template>
  <div class="folder-page">
    <van-nav-bar title="收藏夹" left-arrow fixed placeholder @click-left="goBack">
      <template #right><button class="nav-action" @click="openEditor()">新建</button></template>
    </van-nav-bar>

    <main class="folder-body">
      <StateBlock :loading="loading" :error="error" :empty="!loading && !error && folders.length === 0" empty-text="还没有收藏夹" @retry="load">
        <div class="folder-list">
          <div v-for="folder in folders" :key="folder.id" class="folder-row">
            <router-link class="folder-link" :to="{ name: 'favorite-folder-detail', params: { id: folder.id } }">
              <van-image v-if="folder.cover" class="folder-cover" :src="folder.cover" fit="cover" />
              <div v-else class="folder-cover folder-cover--empty"><van-icon name="star-o" /></div>
              <div class="folder-main">
                <div class="folder-title"><strong>{{ folder.name }}</strong><span v-if="folder.isPublic" class="chip">公开</span></div>
                <p>{{ folder.description || '未填写说明' }}</p>
                <span>{{ folder.count }} 条收藏</span>
              </div>
              <van-icon name="arrow" class="folder-arrow" />
            </router-link>
            <div class="folder-actions">
              <button @click="openEditor(folder)">编辑</button>
              <button class="danger" @click="remove(folder)">删除</button>
            </div>
          </div>
        </div>
      </StateBlock>
    </main>

    <van-popup v-model:show="editorVisible" position="bottom" round safe-area-inset-bottom>
      <div class="editor">
        <h2>{{ editingId ? '编辑收藏夹' : '新建收藏夹' }}</h2>
        <van-field v-model="form.name" label="名称" maxlength="100" placeholder="收藏夹名称" />
        <van-field v-model="form.description" label="说明" maxlength="500" type="textarea" rows="2" placeholder="可选" />
        <van-cell title="公开收藏夹"><template #right-icon><van-switch v-model="form.isPublic" size="20" /></template></van-cell>
        <div class="editor-actions">
          <van-button block @click="editorVisible = false">取消</van-button>
          <van-button block type="primary" :loading="saving" @click="save">保存</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.folder-page { min-height: 100%; background: var(--h5-bg); }
.folder-body { padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom); }
.folder-list { overflow: hidden; border: 1px solid var(--h5-border); border-radius: var(--h5-radius-card); background: var(--h5-card); }
.folder-row + .folder-row { border-top: 1px solid var(--h5-hairline); }
.folder-link { display: flex; align-items: center; gap: 12px; padding: 14px 16px 10px; color: inherit; text-decoration: none; }
.folder-cover { width: 64px; height: 48px; flex: none; border-radius: 6px; background: var(--h5-fill); }
.folder-cover--empty { display: flex; align-items: center; justify-content: center; color: var(--h5-text-tertiary); }
.folder-main { min-width: 0; flex: 1; }
.folder-title { display: flex; align-items: center; gap: 8px; }
.folder-main p { margin: 4px 0; overflow: hidden; color: var(--h5-text-secondary); font-size: 13px; white-space: nowrap; text-overflow: ellipsis; }
.folder-main > span { color: var(--h5-text-tertiary); font-size: 12px; }
.folder-arrow { color: var(--h5-text-tertiary); }
.folder-actions { display: flex; justify-content: flex-end; gap: 16px; padding: 0 16px 10px; }
.folder-actions button, .nav-action { border: 0; background: none; color: var(--h5-text-secondary); font: inherit; }
.folder-actions .danger { color: var(--h5-danger); }
.editor { padding: 20px 16px; }
.editor h2 { margin: 0 0 12px; font-size: 18px; }
.editor-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
</style>
