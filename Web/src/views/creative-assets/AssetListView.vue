<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { useAuthStore } from '@/stores/auth';
import {
  assetCategories as defaultCategories,
  assetLicenses as defaultLicenses,
  getPublicAssets,
  getAssetCategories,
  getAssetLicenses,
  type AssetSummary,
} from '@/api/modules/creative-assets';

const router = useRouter();
const auth = useAuthStore();
const keyword = ref('');
const category = ref('');
const license = ref('');
const pageIndex = ref(1);
const total = ref(0);
const assets = ref<AssetSummary[]>([]);
const loading = ref(true);
const failed = ref(false);
const dynamicCategories = ref<{ value: string; label: string }[]>(defaultCategories);
const dynamicLicenses = ref<{ value: string; label: string }[]>(defaultLicenses);
let queryId = 0;

async function loadMeta() {
  try {
    const [cats, lics] = await Promise.all([getAssetCategories(), getAssetLicenses()]);
    if (Array.isArray(cats) && cats.length) {
      dynamicCategories.value = cats.map((c) => ({
        value: c,
        label: defaultCategories.find((dc) => dc.value === c)?.label ?? c,
      }));
    }
    if (Array.isArray(lics) && lics.length) {
      dynamicLicenses.value = lics.map((l) => ({
        value: l,
        label: defaultLicenses.find((dl) => dl.value === l)?.label ?? l,
      }));
    }
  } catch {
    // 保留默认回退配置
  }
}

async function load(index = 1) {
  const current = ++queryId;
  loading.value = true;
  failed.value = false;
  try {
    const page = await getPublicAssets({
      pageIndex: index, pageSize: 12, keyword: keyword.value.trim() || undefined,
      category: category.value || undefined, licenseType: license.value || undefined,
    });
    if (current !== queryId) return;
    assets.value = page.items;
    total.value = page.totalCount;
    pageIndex.value = index;
  } catch {
    if (current !== queryId) return;
    failed.value = true;
    assets.value = [];
  } finally {
    if (current === queryId) loading.value = false;
  }
}

function openStudio() {
  if (auth.isLogin) {
    router.push('/creative-assets/studio');
    return;
  }
  ElMessage.warning('请先登录');
  router.push({ path: '/login', query: { redirect: '/creative-assets/studio' } });
}

function categoryName(value: string) {
  return dynamicCategories.value.find((item) => item.value === value)?.label ?? value;
}

onMounted(() => {
  void loadMeta();
  void load();
});
</script>

<template>
  <PageContainer>
    <div class="heading">
      <div>
        <h1>创作素材</h1>
        <p>发现创作者共享的图片、声音与游戏素材。使用前请阅读每项许可。</p>
      </div>
      <el-button type="primary" @click="openStudio">管理我的素材</el-button>
    </div>
    <div class="filters">
      <el-input v-model="keyword" clearable placeholder="搜索素材名称、标签" @keyup.enter="load(1)" @clear="load(1)" />
      <el-select v-model="category" class="filter-select" placeholder="全部类型" clearable @change="load(1)">
        <el-option v-for="item in dynamicCategories" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-select v-model="license" class="filter-select" placeholder="全部许可" clearable @change="load(1)">
        <el-option v-for="item in dynamicLicenses" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-button @click="load(1)">搜索</el-button>
    </div>
    <StateLoading v-if="loading" :rows="6" />
    <StateError v-else-if="failed" message="素材列表加载失败" @retry="load(pageIndex)" />
    <StateEmpty v-else-if="assets.length === 0" description="暂时没有符合条件的素材" />
    <template v-else>
      <div class="asset-grid">
        <article v-for="asset in assets" :key="asset.id" class="asset-card" tabindex="0" role="link"
          @click="router.push(`/creative-assets/${asset.id}`)"
          @keydown.enter="router.push(`/creative-assets/${asset.id}`)">
          <div class="asset-preview">{{ categoryName(asset.category) }}</div>
          <div class="asset-info">
            <h2>{{ asset.title }}</h2>
            <p class="description">{{ asset.description || '暂无描述' }}</p>
            <p class="meta">{{ asset.ownerName }} · {{ asset.licenseType }}</p>
            <p class="meta">v{{ asset.latestVersionNumber }} · {{ asset.downloadCount }} 次下载</p>
          </div>
        </article>
      </div>
      <Pagination v-if="total > 12" :total="total" :page-index="pageIndex" :page-size="12" @change="load" />
    </template>
  </PageContainer>
</template>

<style scoped>
.heading { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:22px; }
h1 { margin:0 0 7px; font-size:24px; }
.heading p { color:var(--text-secondary); font-size:13px; margin:0; }
.filters { display:flex; align-items:center; gap:10px; margin-bottom:22px; }
.filters .el-input { max-width:360px; }
.filter-select { width:146px; flex-shrink:0; }
.asset-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-bottom:24px; }
.asset-card { border:1px solid var(--border-line); border-radius:8px; overflow:hidden; background:var(--bg-card); cursor:pointer; }
.asset-card:hover { border-color:var(--el-color-primary); }
.asset-preview { min-height:130px; background:var(--el-fill-color); color:var(--text-secondary); display:grid; place-items:center; font-size:15px; }
.asset-info { padding:16px; }
h2 { margin:0 0 10px; font-size:17px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.description { color:var(--text-secondary); line-height:1.6; min-height:44px; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
.meta { font-size:12px; color:var(--text-secondary); margin:8px 0 0; }
@media (max-width:900px) { .asset-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:680px) { .heading { align-items:flex-start; flex-direction:column; }.filters { flex-wrap:wrap; }.asset-grid { grid-template-columns:1fr; }.filter-select { width:calc(50% - 6px); } }
</style>
