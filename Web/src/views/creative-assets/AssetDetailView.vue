<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import { useAuthStore } from '@/stores/auth';
import {
  assetCategories, assetLicenses, assetStatusName, downloadAssetVersion,
  formatAssetSize, getAsset, type AssetDetail, type AssetVersion,
} from '@/api/modules/creative-assets';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const asset = ref<AssetDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const downloadingId = ref('');
/** 切换素材得比上一次请求快时会留下迟到响应，用票号丢弃旧结果 */
let loadTicket = 0;
const isOwner = computed(() => auth.isLogin && auth.userId === asset.value?.ownerUserId);
const canDownload = computed(() => asset.value?.status === 1 || isOwner.value);

function categoryName(value: string) {
  return assetCategories.find((item) => item.value === value)?.label ?? value;
}
function licenseName(value: string) {
  return assetLicenses.find((item) => item.value === value)?.label ?? value;
}

async function load() {
  const ticket = ++loadTicket;
  loading.value = true;
  failed.value = false;
  try {
    const detail = await getAsset(String(route.params.id));
    if (ticket !== loadTicket) return;
    asset.value = detail;
  } catch {
    if (ticket !== loadTicket) return;
    asset.value = null;
    failed.value = true;
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

async function download(version: AssetVersion) {
  if (!asset.value || !canDownload.value || downloadingId.value) return;
  downloadingId.value = version.id;
  try {
    const blob = await downloadAssetVersion(asset.value.id, version.id);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = version.fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    ElMessage.error('版本文件下载失败');
  } finally {
    downloadingId.value = '';
  }
}

watch(() => route.params.id, load, { immediate: true });
</script>

<template>
  <PageContainer>
    <el-button text @click="router.push('/creative-assets')">返回素材库</el-button>
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="素材不存在、尚未公开或已下架" @retry="load" />
    <template v-else-if="asset">
      <div class="asset-heading">
        <div class="symbol">{{ categoryName(asset.category) }}</div>
        <div class="heading-content">
          <h1>{{ asset.title }}</h1>
          <div class="meta">创作者 {{ asset.ownerName }} · {{ categoryName(asset.category) }} · {{ assetStatusName(asset.status) }}</div>
          <div class="tags">
            <el-tag type="info">{{ licenseName(asset.licenseType) }}</el-tag>
            <el-tag v-if="asset.visibility === 'private'" type="warning">私有</el-tag>
          </div>
          <p>{{ asset.description || '暂无素材描述' }}</p>
          <el-button v-if="isOwner" @click="router.push(`/creative-assets/studio/${asset.id}`)">编辑我的素材</el-button>
        </div>
      </div>
      <section class="version-panel">
        <div class="section-heading">
          <h2>历史版本</h2>
          <span>{{ asset.versions.length }} 个版本 · {{ asset.downloadCount }} 次下载</span>
        </div>
        <StateEmpty v-if="asset.versions.length === 0" description="作者尚未上传版本" />
        <div v-for="version in asset.versions" :key="version.id" class="version-row">
          <div class="version-info">
            <strong>v{{ version.versionNumber }} · {{ version.fileName }}</strong>
            <span>{{ formatAssetSize(version.fileSize) }} · {{ new Date(version.createdAt).toLocaleDateString() }}</span>
            <p v-if="version.changeLog">{{ version.changeLog }}</p>
          </div>
          <el-button :disabled="!canDownload" :loading="downloadingId === version.id" @click="download(version)">
            {{ canDownload ? '下载版本' : '不可下载' }}
          </el-button>
        </div>
        <p class="notice">下载经素材业务接口授权，许可声明由作者提供；请自行确认使用场景是否符合许可。</p>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.asset-heading { display:flex; gap:26px; padding:25px 0 30px; border-bottom:1px solid var(--border-line); }
.symbol { width:170px; min-height:180px; flex-shrink:0; background:var(--el-fill-color); border-radius:8px; display:grid; place-items:center; color:var(--text-secondary); }
.heading-content { min-width:0; flex:1; }
h1 { margin:0 0 12px; font-size:26px; }
.meta,.section-heading span,.version-info span,.notice { color:var(--text-secondary); font-size:13px; }
.tags { display:flex; gap:8px; margin:16px 0; }
.heading-content p { white-space:pre-wrap; line-height:1.75; }
.version-panel { padding:30px 0; }
.section-heading { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
h2 { margin:0; font-size:20px; }
.version-row { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:20px 0; border-bottom:1px solid var(--border-line); }
.version-info { display:flex; flex-direction:column; gap:7px; min-width:0; overflow-wrap:anywhere; }
.version-info p { margin:0; font-size:13px; white-space:pre-wrap; }
.notice { margin-top:22px; }
@media(max-width:690px) { .asset-heading { gap:14px; } .symbol { width:86px; min-height:115px; }.version-row { align-items:flex-start; } }
</style>
