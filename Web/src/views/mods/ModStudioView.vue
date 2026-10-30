<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, type UploadRequestOptions } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getGames } from '@/api/modules/game';
import { uploadFile } from '@/api/modules/storage';
import type { GameDto } from '@/types/game';
import {
  createMod, createModVersion, getMod, getMyMods, modAllowedExtensions,
  modCategories, modStatusText, publishMod, updateMod,
  type ModCategory, type ModDetail, type ModEditInput, type ModSummary,
} from '@/api/modules/mods';

const route = useRoute();
const router = useRouter();
const modId = computed(() => typeof route.params.id === 'string' ? route.params.id : '');
const editing = computed(() => !!modId.value && modId.value !== 'new');
const loading = ref(true);
const failed = ref(false);
const saving = ref(false);
const uploading = ref(false);
const mods = ref<ModSummary[]>([]);
const games = ref<GameDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const mod = ref<ModDetail | null>(null);
const savedForm = ref('');
const newVersion = reactive({ versionStr: '', gameVersionRange: '', changelog: '' });

const form = reactive({
  gameId: '', modIdentifier: '', title: '', summary: '', description: '',
  cover: '', category: 'data' as ModCategory, tags: '', license: 'CC-BY-4.0',
});
const dirty = computed(() => JSON.stringify(form) !== savedForm.value);
const isHidden = computed(() => mod.value?.status === 2);
const canPublish = computed(() => mod.value?.status === 0 && mod.value.versions.length > 0 && !dirty.value && !saving.value && !uploading.value);

function resetForm() {
  Object.assign(form, {
    gameId: '', modIdentifier: '', title: '', summary: '', description: '',
    cover: '', category: 'data' as ModCategory, tags: '', license: 'CC-BY-4.0',
  });
  savedForm.value = JSON.stringify(form);
}

function fillForm(detail: ModDetail) {
  Object.assign(form, {
    gameId: detail.gameId, modIdentifier: detail.modIdentifier,
    title: detail.title, summary: detail.summary ?? '', description: detail.description ?? '',
    cover: detail.cover ?? '', category: detail.category, tags: detail.tags ?? '',
    license: detail.license,
  });
  savedForm.value = JSON.stringify(form);
}

async function loadMine() {
  loading.value = true;
  failed.value = false;
  try {
    const result = await getMyMods({ pageIndex: pageIndex.value, pageSize: 20 });
    mods.value = result.items;
    total.value = result.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadMod(id: string) {
  loading.value = true;
  failed.value = false;
  try {
    const detail = await getMod(id);
    mod.value = detail;
    fillForm(detail);
  } catch {
    failed.value = true;
    mod.value = null;
  } finally {
    loading.value = false;
  }
}

async function loadGames() {
  const result = await getGames({ pageIndex: 1, pageSize: 100 });
  games.value = result.items;
}

async function loadRoute() {
  if (!modId.value) {
    mod.value = null;
    resetForm();
    await loadMine();
  } else if (modId.value === 'new') {
    mod.value = null;
    resetForm();
    loading.value = true;
    failed.value = false;
    try {
      await loadGames();
    } catch {
      failed.value = true;
    } finally {
      loading.value = false;
    }
  } else {
    await loadMod(modId.value);
  }
}

async function save() {
  if (saving.value || uploading.value) return;
  if (!form.title.trim() || !form.license.trim() || (!editing.value && (!form.gameId || !form.modIdentifier.trim()))) {
    ElMessage.warning('请填写游戏、模组标识、标题和许可');
    return;
  }
  saving.value = true;
  try {
    const input: ModEditInput = {
      title: form.title.trim(), summary: form.summary || null, description: form.description || null,
      cover: form.cover || null, category: form.category, tags: form.tags || null,
      license: form.license.trim(),
    };
    if (mod.value) {
      await updateMod(mod.value.id, input);
      await loadMod(mod.value.id);
      ElMessage.success('模组资料已保存');
    } else {
      const id = await createMod({ ...input, gameId: form.gameId, modIdentifier: form.modIdentifier.trim() });
      savedForm.value = JSON.stringify(form);
      ElMessage.success('模组已创建，请上传第一个版本');
      await router.replace(`/mods/studio/${id}`);
    }
  } finally {
    saving.value = false;
  }
}

async function uploadVersion(options: UploadRequestOptions) {
  if (!mod.value || uploading.value || saving.value || isHidden.value) return;
  if (dirty.value) {
    ElMessage.warning('请先保存模组资料');
    return;
  }
  const extension = options.file.name.substring(options.file.name.lastIndexOf('.')).toLowerCase();
  if (!modAllowedExtensions.includes(extension)) {
    ElMessage.warning('只允许 ZIP、JSON、PNG、JPG 文件');
    options.onError(new Error('文件格式不支持') as Parameters<typeof options.onError>[0]);
    return;
  }
  if (!newVersion.versionStr.trim()) {
    ElMessage.warning('请填写版本号');
    options.onError(new Error('版本号不能为空') as Parameters<typeof options.onError>[0]);
    return;
  }
  uploading.value = true;
  try {
    const file = await uploadFile(options.file, false);
    await createModVersion(mod.value.id, {
      versionStr: newVersion.versionStr.trim(),
      gameVersionRange: newVersion.gameVersionRange.trim() || null,
      storageFileId: file.id,
      changelog: newVersion.changelog.trim() || null,
    });
    options.onSuccess({});
    newVersion.versionStr = '';
    newVersion.gameVersionRange = '';
    newVersion.changelog = '';
    await loadMod(mod.value.id);
    ElMessage.success('新版本已创建');
  } catch (error) {
    options.onError(error as Parameters<typeof options.onError>[0]);
  } finally {
    uploading.value = false;
  }
}

async function publish() {
  if (!mod.value || !canPublish.value) return;
  try {
    await ElMessageBox.confirm('确认拥有模组文件的分发权，并公开当前版本？', '发布模组', { type: 'warning' });
  } catch { return; }
  saving.value = true;
  try {
    await publishMod(mod.value.id);
    await loadMod(mod.value.id);
    ElMessage.success('模组已发布');
  } finally {
    saving.value = false;
  }
}

async function confirmLeave() {
  if (saving.value || uploading.value) return false;
  if (!dirty.value) return true;
  try {
    await ElMessageBox.confirm('模组资料尚未保存，确定离开？', '未保存的修改', { type: 'warning' });
    return true;
  } catch { return false; }
}

watch(modId, () => void loadRoute(), { immediate: true });
onBeforeRouteLeave(confirmLeave);
onBeforeRouteUpdate(confirmLeave);
</script>

<template>
  <PageContainer>
    <header class="heading">
      <div>
        <h1>模组创作台</h1>
        <p>模组包只上传为私有文件，通过模组版本接口管理发布和下载。</p>
      </div>
      <el-button @click="router.push('/mods')">返回模组社区</el-button>
    </header>
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" message="模组工作区加载失败" @retry="loadRoute" />
    <template v-else-if="!modId">
      <div class="panel">
        <div class="panel-heading"><h2>我的模组</h2><el-button type="primary" @click="router.push('/mods/studio/new')">创建模组</el-button></div>
        <StateEmpty v-if="!mods.length" description="你还没有创建模组" />
        <button v-for="item in mods" :key="item.id" type="button" class="mod-row"
          @click="router.push(`/mods/studio/${item.id}`)">
          <strong>{{ item.title }}</strong><span>{{ modStatusText(item.status) }} · {{ item.gameName }}</span>
        </button>
        <Pagination v-if="total > 20" :total="total" :page-index="pageIndex" :page-size="20"
          @change="(index: number) => { pageIndex = index; loadMine(); }" />
      </div>
    </template>
    <template v-else>
      <div class="panel">
        <div class="panel-heading">
          <h2>{{ mod ? '编辑模组' : '创建模组' }}</h2>
          <el-tag v-if="mod" type="info">{{ modStatusText(mod.status) }}</el-tag>
        </div>
        <el-form label-position="top">
          <div class="two-columns">
            <el-form-item label="关联游戏" required>
              <el-select v-model="form.gameId" :disabled="!!mod" filterable placeholder="选择关联游戏">
                <el-option v-for="game in games" :key="game.id" :value="game.id" :label="game.name" />
                <el-option v-if="mod" :value="mod.gameId" :label="mod.gameName" />
              </el-select>
            </el-form-item>
            <el-form-item label="模组唯一标识" required>
              <el-input v-model="form.modIdentifier" :disabled="!!mod" maxlength="64" placeholder="例如 projecteve.visual_pack" />
            </el-form-item>
          </div>
          <el-form-item label="名称" required>
            <el-input v-model="form.title" maxlength="200" />
          </el-form-item>
          <el-form-item label="简介">
            <el-input v-model="form.summary" maxlength="500" />
          </el-form-item>
          <el-form-item label="详细说明">
            <el-input v-model="form.description" type="textarea" :rows="4" />
          </el-form-item>
          <div class="two-columns">
            <el-form-item label="类型">
              <el-select v-model="form.category">
                <el-option v-for="item in modCategories" :key="item.value" :value="item.value" :label="item.label" />
              </el-select>
            </el-form-item>
            <el-form-item label="许可声明" required>
              <el-input v-model="form.license" maxlength="64" placeholder="例如 CC-BY-4.0" />
            </el-form-item>
          </div>
          <el-form-item label="标签">
            <el-input v-model="form.tags" maxlength="500" />
          </el-form-item>
          <p class="hint">请仅发布原创或具有再分发权利的素材。平台不会执行上传脚本或自动安装模组。</p>
          <el-button type="primary" :loading="saving" :disabled="uploading || isHidden" @click="save">
            {{ mod ? '保存资料' : '创建模组' }}
          </el-button>
        </el-form>
      </div>

      <div v-if="mod" class="panel">
        <h2>新增版本</h2>
        <p class="hint">格式只允许 ZIP、JSON、PNG、JPG。上传前请确认文件内容符合安全要求；格式校验不能替代服务端安全检查。</p>
        <div class="two-columns">
          <el-input v-model="newVersion.versionStr" maxlength="32" placeholder="版本号，例如 1.0.0" />
          <el-input v-model="newVersion.gameVersionRange" maxlength="64" placeholder="兼容游戏版本，例如 0.1.x（仅为声明）" />
        </div>
        <el-input v-model="newVersion.changelog" type="textarea" :rows="2" placeholder="版本更新说明" />
        <el-upload :show-file-list="false" :http-request="uploadVersion"
          :disabled="uploading || saving || isHidden" accept=".zip,.json,.png,.jpg,.jpeg">
          <el-button :loading="uploading" :disabled="isHidden">选择文件并创建版本</el-button>
        </el-upload>
        <div v-if="mod.status === 0" class="publish">
          <el-button type="primary" :disabled="!canPublish" :loading="saving" @click="publish">发布模组</el-button>
          <span class="hint">至少需要一个版本，且资料已经保存。</span>
        </div>
        <h3>版本历史</h3>
        <StateEmpty v-if="!mod.versions.length" description="暂无版本" />
        <div v-for="version in mod.versions" :key="version.id" class="version-row">
          <strong>{{ version.versionStr }} · {{ version.fileName }}</strong>
          <span>{{ version.gameVersionRange || '未声明兼容范围' }} · {{ version.changelog || '无更新说明' }}</span>
        </div>
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.heading,.panel-heading { display:flex; align-items:center; justify-content:space-between; gap:16px; }
.heading { margin-bottom:24px; }
h1 { font-size:24px; margin:0 0 8px; }
.heading p,.hint,.mod-row span,.version-row span { color:var(--text-secondary); font-size:13px; }
.heading p { margin:0; }
.panel { max-width:920px; border:1px solid var(--border-line); background:var(--bg-card); border-radius:8px; padding:24px; margin-bottom:18px; display:flex; flex-direction:column; gap:14px; }
h2 { margin:0 0 8px; font-size:19px; }
h3 { margin:20px 0 4px; font-size:16px; }
.two-columns { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.mod-row,.version-row { border:0; border-bottom:1px solid var(--border-line); width:100%; display:flex; justify-content:space-between; gap:16px; padding:14px 8px; background:transparent; color:var(--text-primary); text-align:left; }
.mod-row { cursor:pointer; }
.mod-row:hover { color:var(--el-color-primary); }
.publish { display:flex; align-items:center; gap:12px; margin:16px 0; }
@media(max-width:680px) { .heading,.panel-heading { align-items:flex-start; flex-wrap:wrap; }.two-columns { grid-template-columns:1fr; }.mod-row,.version-row { flex-direction:column; } }
</style>
