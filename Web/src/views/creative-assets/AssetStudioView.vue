<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, type UploadRequestOptions } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { uploadFile } from '@/api/modules/storage';
import {
  assetCategories, assetLicenses, assetStatusName, createAsset,
  createAssetVersion, getAsset, getMyAssets, publishAsset, updateAsset,
  formatAssetSize, type AssetCategory, type AssetDetail,
  type AssetInput, type AssetLicense, type AssetSummary, type AssetVisibility,
} from '@/api/modules/creative-assets';

const route = useRoute();
const router = useRouter();
const selectedId = ref('');
const loading = ref(true);
const failed = ref(false);
const busy = ref(false);
/** 发布确认框本身也要锁住，连点会导致两次确认与两次发布 */
const confirming = ref(false);
const uploading = ref(false);
const mine = ref<AssetSummary[]>([]);
const pageIndex = ref(1);
const total = ref(0);
const asset = ref<AssetDetail | null>(null);
const changeLog = ref('');

const form = reactive<AssetInput & { category: AssetCategory }>({
  category: 'image',
  title: '',
  description: '',
  tags: '',
  visibility: 'private',
  licenseType: 'proprietary',
});
const savedForm = ref('');
/** 列表与详情共用一页，切换素材得比上一次请求快时会互相覆盖，用票号丢弃旧结果 */
let loadTicket = 0;

function formValue() {
  return JSON.stringify(form);
}
function resetForm() {
  Object.assign(form, {
    category: 'image' as AssetCategory, title: '', description: '', tags: '',
    visibility: 'private' as AssetVisibility, licenseType: 'proprietary' as AssetLicense,
  });
  savedForm.value = formValue();
}
function fillForm(item: AssetDetail) {
  Object.assign(form, {
    category: item.category, title: item.title, description: item.description ?? '',
    tags: item.tags ?? '', visibility: item.visibility, licenseType: item.licenseType,
  });
  savedForm.value = formValue();
}

async function loadMine() {
  const ticket = ++loadTicket;
  loading.value = true;
  failed.value = false;
  try {
    const result = await getMyAssets({ pageIndex: pageIndex.value, pageSize: 20 });
    if (ticket !== loadTicket) return;
    mine.value = result.items;
    total.value = result.totalCount;
  } catch {
    if (ticket !== loadTicket) return;
    failed.value = true;
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

/** silent 用于写成功后回读：不再切骨架屏，回读失败也不把已成功的写操作显示成整页错误 */
async function loadSelected(id: string, silent = false) {
  const ticket = ++loadTicket;
  if (!silent) {
    loading.value = true;
    failed.value = false;
  }
  try {
    const detail = await getAsset(id);
    if (ticket !== loadTicket) return;
    selectedId.value = id;
    asset.value = detail;
    fillForm(detail);
  } catch {
    if (ticket !== loadTicket || silent) return;
    failed.value = true;
    asset.value = null;
  } finally {
    if (!silent && ticket === loadTicket) loading.value = false;
  }
}

async function switchTo(id: string) {
  if (formValue() !== savedForm.value) {
    try {
      await ElMessageBox.confirm('素材信息尚未保存，确定切换吗？', '未保存的修改', { type: 'warning' });
    } catch { return; }
  }
  await router.push(id ? `/creative-assets/studio/${id}` : '/creative-assets/studio');
}

async function save() {
  if (busy.value) return;
  if (form.title.trim().length < 2) {
    ElMessage.warning('素材名称至少需要 2 个字');
    return;
  }
  busy.value = true;
  try {
    const payload: AssetInput = {
      title: form.title.trim(),
      description: form.description?.trim() || null,
      tags: form.tags?.trim() || null,
      visibility: form.visibility,
      licenseType: form.licenseType,
    };
    if (asset.value) {
      await updateAsset(asset.value.id, payload);
      await loadSelected(asset.value.id, true);
      ElMessage.success('素材已保存');
    } else {
      const created = await createAsset({ ...payload, category: form.category });
      ElMessage.success('素材已创建，请上传第一个版本');
      savedForm.value = formValue();
      await router.replace(`/creative-assets/studio/${created.id}`);
    }
  } catch {
    // 失败由统一拦截器提示，本轮不写入成功态
  } finally {
    busy.value = false;
  }
}

async function uploadVersion(options: UploadRequestOptions) {
  if (!asset.value || uploading.value) return;
  if (formValue() !== savedForm.value) {
    ElMessage.warning('请先保存素材信息，再上传版本');
    return;
  }
  uploading.value = true;
  try {
    const stored = await uploadFile(options.file, false);
    await createAssetVersion(asset.value.id, stored.id, changeLog.value.trim());
    options.onSuccess({});
    changeLog.value = '';
    ElMessage.success('版本上传成功');
    await loadSelected(asset.value.id, true);
  } catch (error) {
    options.onError(error as Parameters<typeof options.onError>[0]);
  } finally {
    uploading.value = false;
  }
}

async function publish() {
  if (!asset.value || busy.value || confirming.value || !asset.value.versions.length || asset.value.status !== 0) return;
  if (formValue() !== savedForm.value) {
    ElMessage.warning('请先保存素材信息，再发布');
    return;
  }
  const assetId = asset.value.id;
  confirming.value = true;
  try {
    await ElMessageBox.confirm(
      asset.value.visibility === 'public'
        ? '将以当前许可发布素材，对其他用户开放查看和下载。确认拥有所需授权？'
        : '发布后仍保持私有，仅本人可访问。确定发布？',
      '确认发布',
      { type: 'warning' },
    );
  } catch {
    return;
  } finally {
    confirming.value = false;
  }
  busy.value = true;
  try {
    await publishAsset(assetId);
    await loadSelected(assetId, true);
    ElMessage.success('素材已发布');
  } catch {
    // 失败由统一拦截器提示
  } finally {
    busy.value = false;
  }
}

watch(() => route.params.id, (id) => {
  if (id === 'new') {
    selectedId.value = 'new';
    asset.value = null;
    resetForm();
    failed.value = false;
    loading.value = false;
  } else if (typeof id === 'string' && id) {
    void loadSelected(id);
  } else {
    selectedId.value = '';
    asset.value = null;
    resetForm();
    void loadMine();
  }
}, { immediate: true });

onBeforeRouteLeave(async () => {
  if (busy.value || uploading.value) return false;
  if (formValue() === savedForm.value) return true;
  try {
    await ElMessageBox.confirm('素材信息尚未保存，确定离开？', '未保存的修改', { type: 'warning' });
    return true;
  } catch { return false; }
});
</script>

<template>
  <PageContainer>
    <header class="page-head">
      <div><h1>素材工作区</h1><p>素材版本独立保留，文件统一以私有方式上传至 Storage。</p></div>
      <div class="header-actions">
        <el-button @click="router.push('/creative-assets/projects')">创作项目</el-button>
        <el-button @click="router.push('/creative-assets')">前往素材库</el-button>
      </div>
    </header>
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="工作区加载失败" @retry="selectedId ? loadSelected(selectedId) : loadMine()" />
    <template v-else>
      <div v-if="!selectedId" class="panel">
        <h2>我的素材</h2>
        <div class="section-head"><span>已创建 {{ total }} 个素材</span><el-button type="primary" @click="switchTo('new')">创建新素材</el-button></div>
        <StateEmpty v-if="mine.length === 0" description="还没有上传过素材" />
        <button v-for="item in mine" :key="item.id" type="button" class="asset-row" @click="switchTo(item.id)">
          <strong>{{ item.title }}</strong>
          <span>{{ assetStatusName(item.status) }} · v{{ item.latestVersionNumber }} · {{ item.visibility === 'public' ? '公开' : '私有' }}</span>
        </button>
        <Pagination v-if="total > 20" :total="total" :page-index="pageIndex" :page-size="20"
          @change="(value: number) => { pageIndex = value; loadMine(); }" />
      </div>

      <div v-else class="panel">
        <div class="section-head">
          <h2>{{ asset ? '编辑素材' : '创建素材' }}</h2>
          <el-button :disabled="busy || uploading" @click="switchTo('')">返回我的素材</el-button>
        </div>
        <div v-if="asset" class="status-line">
          <el-tag>{{ assetStatusName(asset.status) }}</el-tag>
          <span>{{ asset.versions.length }} 个版本</span>
        </div>
        <el-form label-position="top">
          <el-form-item label="素材名称" required>
            <el-input v-model="form.title" maxlength="200" show-word-limit placeholder="至少 2 个字" />
          </el-form-item>
          <el-form-item label="类型" required>
            <el-select v-model="form.category" :disabled="!!asset">
              <el-option v-for="item in assetCategories" :key="item.value" :value="item.value" :label="item.label" />
            </el-select>
          </el-form-item>
          <el-form-item label="描述">
            <el-input v-model="form.description" type="textarea" :rows="3" maxlength="2000" show-word-limit />
          </el-form-item>
          <el-form-item label="标签">
            <el-input v-model="form.tags" maxlength="500" placeholder="可使用逗号分隔" />
          </el-form-item>
          <div class="form-grid">
            <el-form-item label="可见范围" required>
              <el-select v-model="form.visibility">
                <el-option label="私有" value="private" />
                <el-option label="公开" value="public" />
              </el-select>
            </el-form-item>
            <el-form-item label="素材许可" required>
              <el-select v-model="form.licenseType">
                <el-option v-for="item in assetLicenses" :key="item.value" :value="item.value" :label="item.label" />
              </el-select>
            </el-form-item>
          </div>
          <p class="tip">请只上传原创或拥有再分发权利的内容。公开范围与许可修改需要保存后才生效。</p>
          <el-button :loading="busy" type="primary" @click="save">{{ asset ? '保存素材信息' : '创建素材' }}</el-button>
        </el-form>
      </div>

      <section v-if="asset" class="panel">
        <h2>上传新版本</h2>
        <p class="tip">已有版本不会被替换。这里使用 Storage 私有上传，再绑定素材版本。</p>
        <el-input v-model="changeLog" maxlength="1000" placeholder="本次版本说明（可选）" />
        <el-upload :show-file-list="false" :http-request="uploadVersion" :disabled="uploading || asset.status === 2">
          <el-button :loading="uploading" :disabled="asset.status === 2">选择文件并上传</el-button>
        </el-upload>
        <div v-if="asset.status === 0" class="publish-row">
          <el-button type="primary" :disabled="!asset.versions.length || uploading || confirming" :loading="busy" @click="publish">
            发布素材
          </el-button>
          <span class="tip">必须先上传至少一个版本</span>
        </div>
        <h3>历史版本</h3>
        <StateEmpty v-if="!asset.versions.length" description="尚未上传文件" />
        <div v-for="version in asset.versions" :key="version.id" class="version-row">
          <strong>v{{ version.versionNumber }} · {{ version.fileName }}</strong>
          <span>{{ formatAssetSize(version.fileSize) }} · {{ version.changeLog || '无更新说明' }}</span>
        </div>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.page-head,.section-head { display:flex; align-items:center; justify-content:space-between; gap:14px; }
.page-head { margin-bottom:24px; }
h1 { margin:0 0 8px; font-size:24px; }
.page-head p,.tip,.status-line,.section-head span { color:var(--text-secondary); font-size:13px; }
.page-head p { margin:0; }
.header-actions { display:flex; flex-wrap:wrap; gap:8px; }
.header-actions .el-button { margin:0; }
.panel { max-width:900px; border:1px solid var(--border-line); border-radius:8px; background:var(--bg-card); padding:24px; margin-bottom:18px; }
h2 { font-size:18px; margin:0 0 18px; }
h3 { font-size:16px; margin:24px 0 14px; }
.status-line { display:flex; align-items:center; gap:12px; margin-bottom:18px; }
.form-grid { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
.asset-row,.version-row { display:flex; justify-content:space-between; align-items:center; width:100%; gap:15px; padding:14px 8px; border:0; border-bottom:1px solid var(--border-line); text-align:left; background:transparent; color:var(--text-primary); }
.asset-row { cursor:pointer; }
.asset-row:hover { color:var(--el-color-primary); }
.asset-row span,.version-row span { color:var(--text-secondary); font-size:12px; }
.publish-row { display:flex; align-items:center; gap:14px; margin-top:18px; }
@media (max-width:680px) { .page-head { align-items:flex-start; flex-wrap:wrap; }.form-grid { grid-template-columns:1fr; }.asset-row,.version-row { align-items:flex-start; flex-direction:column; } }
</style>
