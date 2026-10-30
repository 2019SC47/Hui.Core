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
  downloadModVersion, getMod, modCategories, modStatusText,
  subscribeMod, unsubscribeMod, type ModDetail, type ModVersion,
} from '@/api/modules/mods';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const mod = ref<ModDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const subscriptionBusy = ref(false);
const downloadingId = ref('');
const isAuthor = computed(() => auth.isLogin && mod.value?.authorId === auth.userId);
const canDownload = computed(() => mod.value?.status === 1 || (mod.value?.status === 0 && isAuthor.value));
let requestSequence = 0;

function categoryName(value: string) {
  return modCategories.find((item) => item.value === value)?.label ?? value;
}

async function load() {
  const sequence = ++requestSequence;
  loading.value = true;
  failed.value = false;
  try {
    const result = await getMod(String(route.params.id));
    if (sequence !== requestSequence) return;
    mod.value = result;
  } catch {
    if (sequence !== requestSequence) return;
    failed.value = true;
    mod.value = null;
  } finally {
    if (sequence === requestSequence) loading.value = false;
  }
}

async function toggleSubscribe() {
  if (!mod.value || subscriptionBusy.value || mod.value.status !== 1) return;
  if (!auth.isLogin) {
    ElMessage.warning('登录后才能订阅模组');
    await router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  subscriptionBusy.value = true;
  try {
    if (mod.value.isSubscribed) await unsubscribeMod(mod.value.id);
    else await subscribeMod(mod.value.id);
    mod.value.isSubscribed = !mod.value.isSubscribed;
    mod.value.subscriptionCount += mod.value.isSubscribed ? 1 : -1;
    ElMessage.success(mod.value.isSubscribed ? '已订阅该模组' : '已取消订阅');
  } finally {
    subscriptionBusy.value = false;
  }
}

async function download(version: ModVersion) {
  if (!mod.value || !canDownload.value || downloadingId.value) return;
  downloadingId.value = version.id;
  try {
    const blob = await downloadModVersion(mod.value.id, version.id);
    const link = document.createElement('a');
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = version.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    ElMessage.error('文件下载失败');
  } finally {
    downloadingId.value = '';
  }
}

watch(() => route.params.id, load, { immediate: true });
</script>

<template>
  <PageContainer>
    <el-button text @click="router.push('/mods')">返回模组社区</el-button>
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="模组不存在或不可查看" @retry="load" />
    <template v-else-if="mod">
      <section class="hero">
        <div class="cover">{{ categoryName(mod.category) }}</div>
        <div class="intro">
          <h1>{{ mod.title }}</h1>
          <p class="meta">{{ mod.gameName }} · {{ mod.authorName }} · {{ modStatusText(mod.status) }}</p>
          <p class="summary">{{ mod.summary || '暂无模组简介' }}</p>
          <div class="facts">
            <el-tag type="info">{{ mod.license }}</el-tag>
            <el-tag type="info">Mod API {{ mod.apiVersion }}</el-tag>
            <el-tag v-if="mod.currentVersionStr" type="info">最新版本 {{ mod.currentVersionStr }}</el-tag>
          </div>
          <div class="actions">
            <el-button v-if="mod.status === 1 && !isAuthor" type="primary"
              :loading="subscriptionBusy" @click="toggleSubscribe">{{ mod.isSubscribed ? '取消订阅' : '订阅更新' }}</el-button>
            <el-button v-if="isAuthor" @click="router.push(`/mods/studio/${mod.id}`)">管理模组</el-button>
            <el-button @click="router.push(`/game/${mod.gameId}`)">游戏详情</el-button>
          </div>
          <p class="meta">{{ mod.downloadCount }} 次下载 · {{ mod.subscriptionCount }} 人订阅</p>
        </div>
      </section>

      <section class="section">
        <h2>模组说明</h2>
        <p class="body-text">{{ mod.description || '创作者暂未添加详细说明' }}</p>
      </section>
      <section class="section">
        <h2>历史版本</h2>
        <StateEmpty v-if="mod.versions.length === 0" description="尚无已上传的版本" />
        <div v-for="version in mod.versions" :key="version.id" class="version-row">
          <div class="version">
            <strong>{{ version.versionStr }} · {{ version.fileName }}</strong>
            <p class="meta">游戏版本：{{ version.gameVersionRange || '未声明兼容范围' }} · {{ (version.fileSize / 1024).toFixed(1) }} KB</p>
            <p v-if="version.changelog" class="body-text">{{ version.changelog }}</p>
          </div>
          <el-button :loading="downloadingId === version.id" :disabled="!canDownload || version.status !== 1"
            @click="download(version)">{{ canDownload && version.status === 1 ? '下载版本' : '不可下载' }}</el-button>
        </div>
        <p class="hint">兼容范围由作者声明，平台不自动安装或执行上传的内容。下载受后端模组业务权限控制。</p>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.hero { display:flex; gap:26px; padding:22px 0 30px; border-bottom:1px solid var(--border-line); }
.cover { width:170px; height:204px; border-radius:8px; background:var(--el-fill-color); color:var(--text-secondary); flex-shrink:0; display:grid; place-items:center; }
.intro { flex:1; min-width:0; }
h1 { margin:0 0 12px; font-size:25px; }
h2 { font-size:19px; margin:0 0 20px; }
.meta,.hint { font-size:13px; color:var(--text-secondary); }
.summary,.body-text { line-height:1.8; white-space:pre-wrap; overflow-wrap:anywhere; }
.facts,.actions { display:flex; flex-wrap:wrap; gap:10px; margin:16px 0; }
.actions .el-button { margin:0; }
.section { padding:28px 0; border-bottom:1px solid var(--border-line); }
.version-row { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:18px 0; border-top:1px solid var(--border-line); }
.version { flex:1; min-width:0; }
.version strong { overflow-wrap:anywhere; }
.version p { margin:8px 0 0; }
.hint { margin:20px 0 0; }
@media(max-width:650px) { .hero { gap:14px; }.cover { width:90px; height:126px; } .version-row { align-items:flex-start; }.facts { gap:6px; } }
</style>
