<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { useRouter } from 'vue-router';
import PageContainer from '@/components/PageContainer.vue';
import StateLoading from '@/components/StateLoading.vue';
import StateError from '@/components/StateError.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import {
  addAssetProjectItem, createAssetProject, formatAssetSize, getAsset,
  getAssetProject, getMyAssetProjects, getMyAssets, removeAssetProjectItem,
  type AssetDetail, type AssetProject, type AssetSummary,
} from '@/api/modules/creative-assets';

const router = useRouter();
const loading = ref(true);
const failed = ref(false);
const saving = ref(false);
/** 行级在途标记：同一条引用同时只允许一个移除操作，连点会重复提交 */
const actingId = ref('');
const projects = ref<AssetProject[]>([]);
const assets = ref<AssetSummary[]>([]);
const selectedProject = ref<AssetProject | null>(null);
const selectedAsset = ref<AssetDetail | null>(null);
const name = ref('');
const description = ref('');
const assetId = ref('');
const versionId = ref('');
const purpose = ref('');
let assetRequestId = 0;
/** 切换项目得比上一次请求快时会留下迟到响应，用票号丢弃旧结果 */
let loadTicket = 0;

/** silent 用于写成功后回读：不再切骨架屏，回读失败也不把已成功的写操作显示成整页错误 */
async function loadProjects(silent = false) {
  const ticket = ++loadTicket;
  if (!silent) {
    loading.value = true;
    failed.value = false;
  }
  try {
    const [rows, assetPage] = await Promise.all([
      getMyAssetProjects(), getMyAssets({ pageIndex: 1, pageSize: 100 }),
    ]);
    if (ticket !== loadTicket) return;
    projects.value = rows;
    assets.value = assetPage.items;
    if (selectedProject.value) {
      const detail = await getAssetProject(selectedProject.value.id);
      if (ticket !== loadTicket) return;
      selectedProject.value = detail;
    }
  } catch {
    if (ticket !== loadTicket || silent) return;
    failed.value = true;
  } finally {
    if (!silent && ticket === loadTicket) loading.value = false;
  }
}

async function openProject(id: string, silent = false) {
  const ticket = ++loadTicket;
  if (!silent) {
    loading.value = true;
    failed.value = false;
  }
  try {
    const detail = await getAssetProject(id);
    if (ticket !== loadTicket) return;
    selectedProject.value = detail;
  } catch {
    if (ticket !== loadTicket || silent) return;
    failed.value = true;
  } finally {
    if (!silent && ticket === loadTicket) loading.value = false;
  }
}

async function create() {
  if (saving.value) return;
  if (name.value.trim().length < 2) {
    ElMessage.warning('项目名称至少 2 个字');
    return;
  }
  saving.value = true;
  try {
    const result = await createAssetProject(name.value.trim(), description.value.trim() || null);
    name.value = '';
    description.value = '';
    await loadProjects(true);
    await openProject(result.id, true);
    ElMessage.success('创作项目已创建');
  } catch {
    // 失败由统一拦截器提示，本轮不写入成功态
  } finally {
    saving.value = false;
  }
}

async function chooseAsset(id: string) {
  const requestId = ++assetRequestId;
  assetId.value = id;
  selectedAsset.value = null;
  versionId.value = '';
  if (!id) return;
  try {
    const result = await getAsset(id);
    if (requestId !== assetRequestId) return;
    selectedAsset.value = result;
    versionId.value = result.versions[0]?.id ?? '';
  } catch {
    // 失败由统一拦截器提示，保持未选择状态
  }
}

async function linkVersion() {
  if (!selectedProject.value || !assetId.value || !versionId.value || saving.value) return;
  const projectId = selectedProject.value.id;
  saving.value = true;
  try {
    await addAssetProjectItem(projectId, assetId.value, versionId.value, purpose.value.trim());
    selectedProject.value = await getAssetProject(projectId);
    purpose.value = '';
    ElMessage.success('版本已加入项目清单');
  } catch {
    // 失败由统一拦截器提示
  } finally {
    saving.value = false;
  }
}

async function unlink(itemId: string) {
  if (!selectedProject.value || actingId.value) return;
  const projectId = selectedProject.value.id;
  actingId.value = itemId;
  try {
    await removeAssetProjectItem(projectId, itemId);
    selectedProject.value = await getAssetProject(projectId);
    ElMessage.success('已移出项目');
  } catch {
    // 失败由统一拦截器提示
  } finally {
    actingId.value = '';
  }
}

onMounted(loadProjects);
</script>

<template>
  <PageContainer>
    <header class="heading">
      <div>
        <h1>创作项目</h1>
        <p>按明确的素材版本管理项目引用，上传新版本不会自动替换项目所用文件。</p>
      </div>
      <el-button @click="router.push('/creative-assets/studio')">素材工作区</el-button>
    </header>

    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="创作项目加载失败" @retry="loadProjects" />
    <template v-else>
      <div class="layout">
        <section class="panel">
          <h2>我的项目</h2>
          <StateEmpty v-if="!projects.length" description="还没有创作项目" />
          <button v-for="item in projects" :key="item.id" type="button" class="project-row"
            :class="{ active: item.id === selectedProject?.id }" @click="openProject(item.id)">
            <strong>{{ item.name }}</strong>
          </button>
          <h3>创建新项目</h3>
          <el-input v-model="name" maxlength="200" placeholder="项目名称" />
          <el-input v-model="description" maxlength="1000" type="textarea" :rows="2" placeholder="项目说明（可选）" />
          <el-button type="primary" :loading="saving" @click="create">创建项目</el-button>
        </section>

        <section class="panel">
          <StateEmpty v-if="!selectedProject" description="选择一个项目查看素材版本清单" />
          <template v-else>
            <h2>{{ selectedProject.name }}</h2>
            <p class="secondary">{{ selectedProject.description }}</p>
            <h3>资源清单</h3>
            <StateEmpty v-if="!selectedProject.items.length" description="项目还没有引用素材" />
            <div v-for="item in selectedProject.items" :key="item.id" class="item-row">
              <div>
                <strong>{{ item.assetTitle }} · v{{ item.versionNumber }}</strong>
                <p>{{ item.fileName }} · {{ formatAssetSize(item.fileSize) }} · {{ item.purpose || '未填写用途' }}</p>
              </div>
              <el-button text type="danger" :loading="actingId === item.id" :disabled="actingId !== ''" @click="unlink(item.id)">移除</el-button>
            </div>
            <h3>引用素材版本</h3>
            <p class="secondary">第一批支持从自己的素材中选择文件版本；不会自动切换到最新版本。</p>
            <div class="asset-picker">
              <el-select v-model="assetId" clearable filterable placeholder="选择素材" @change="chooseAsset">
                <el-option v-for="item in assets" :key="item.id" :value="item.id" :label="item.title" />
              </el-select>
              <el-select v-model="versionId" placeholder="选择版本" :disabled="!selectedAsset">
                <el-option v-for="version in selectedAsset?.versions ?? []" :key="version.id" :value="version.id"
                  :label="`v${version.versionNumber} · ${version.fileName}`" />
              </el-select>
            </div>
            <el-input v-model="purpose" maxlength="100" placeholder="资源用途，例如角色立绘" />
            <el-button type="primary" :loading="saving" :disabled="!versionId" @click="linkVersion">加入项目清单</el-button>
          </template>
        </section>
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.heading { display:flex; justify-content:space-between; align-items:center; gap:15px; margin-bottom:24px; }
h1 { margin:0 0 8px; font-size:24px; }
.heading p,.secondary,.item-row p { color:var(--text-secondary); font-size:13px; }
.heading p { margin:0; }
.layout { display:grid; grid-template-columns:minmax(240px,1fr) minmax(0,2fr); gap:18px; align-items:start; }
.panel { border:1px solid var(--border-line); background:var(--bg-card); border-radius:8px; padding:22px; display:flex; flex-direction:column; gap:12px; min-width:0; }
h2 { font-size:18px; margin:0 0 10px; }
h3 { font-size:15px; margin:20px 0 4px; }
.project-row { padding:12px; text-align:left; background:transparent; color:var(--text-primary); border:1px solid var(--border-line); border-radius:6px; cursor:pointer; }
.project-row.active,.project-row:hover { border-color:var(--el-color-primary); }
.item-row { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid var(--border-line); padding:12px 0; gap:14px; }
.item-row p { margin:7px 0 0; }
.asset-picker { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
@media(max-width:760px) { .layout { grid-template-columns:1fr; }.heading { align-items:flex-start; flex-wrap:wrap; }.asset-picker { grid-template-columns:1fr; } }
</style>
