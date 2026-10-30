<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { useAuthStore } from '@/stores/auth';
import { getMods, modCategories, type ModSummary } from '@/api/modules/mods';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const keyword = ref('');
const category = ref('');
const sortBy = ref('latest');
const pageIndex = ref(1);
const total = ref(0);
const mods = ref<ModSummary[]>([]);
const loading = ref(true);
const failed = ref(false);
let querySequence = 0;

async function load(page = 1) {
  const sequence = ++querySequence;
  failed.value = false;
  loading.value = true;
  try {
    const result = await getMods({
      pageIndex: page, pageSize: 12,
      gameId: typeof route.query.gameId === 'string' ? route.query.gameId : undefined,
      keyword: keyword.value.trim() || undefined,
      category: category.value || undefined, sortBy: sortBy.value,
    });
    if (sequence !== querySequence) return;
    mods.value = result.items;
    total.value = result.totalCount;
    pageIndex.value = page;
  } catch {
    if (sequence !== querySequence) return;
    failed.value = true;
    mods.value = [];
  } finally {
    if (sequence === querySequence) loading.value = false;
  }
}

function categoryName(categoryValue: string) {
  return modCategories.find((item) => item.value === categoryValue)?.label ?? categoryValue;
}

function goStudio() {
  if (auth.isLogin) {
    router.push('/mods/studio');
    return;
  }
  ElMessage.warning('登录后才能发布模组');
  router.push({ path: '/login', query: { redirect: '/mods/studio' } });
}

watch(() => route.query.gameId, () => void load(1));
onMounted(() => void load());
</script>

<template>
  <PageContainer>
    <header class="heading">
      <div>
        <h1>游戏模组社区</h1>
        <p>浏览创作者发布的 Mod，下载前确认支持的游戏版本及版权许可。</p>
      </div>
      <el-button type="primary" @click="goStudio">发布模组</el-button>
    </header>
    <div class="filters">
      <el-input v-model="keyword" placeholder="搜索模组名称、介绍" clearable @keyup.enter="load(1)" @clear="load(1)" />
      <el-select v-model="category" class="filter-select" placeholder="全部类别" clearable @change="load(1)">
        <el-option v-for="item in modCategories" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-select v-model="sortBy" class="filter-select" @change="load(1)">
        <el-option label="最新" value="latest" />
        <el-option label="下载最多" value="downloads" />
        <el-option label="订阅最多" value="subscriptions" />
      </el-select>
      <el-button @click="load(1)">搜索</el-button>
    </div>
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="模组列表加载失败" @retry="load(pageIndex)" />
    <StateEmpty v-else-if="!mods.length" description="暂无符合条件的已发布模组" />
    <template v-else>
      <div class="mod-grid">
        <article v-for="mod in mods" :key="mod.id" class="mod-card" tabindex="0" role="link"
          @click="router.push(`/mods/${mod.id}`)" @keydown.enter="router.push(`/mods/${mod.id}`)">
          <div class="mod-banner">{{ categoryName(mod.category) }}</div>
          <div class="card-body">
            <h2>{{ mod.title }}</h2>
            <p class="subtitle">{{ mod.gameName }} · {{ mod.authorName }}</p>
            <p class="summary">{{ mod.summary || '创作者暂未填写简介' }}</p>
            <div class="stats">
              <span>{{ mod.currentVersionStr ? 'v' + mod.currentVersionStr : '暂无版本' }}</span>
              <span>{{ mod.downloadCount }} 下载 · {{ mod.subscriptionCount }} 订阅</span>
            </div>
          </div>
        </article>
      </div>
      <Pagination v-if="total > 12" :total="total" :page-index="pageIndex" :page-size="12" @change="load" />
    </template>
  </PageContainer>
</template>

<style scoped>
.heading { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:24px; }
h1 { margin:0 0 8px; font-size:24px; }
.heading p, .subtitle, .summary, .stats { color:var(--text-secondary); font-size:13px; }
.heading p { margin:0; }
.filters { display:flex; gap:12px; margin-bottom:22px; }
.filters .el-input { max-width:400px; }
.filter-select { width:150px; flex-shrink:0; }
.mod-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-bottom:24px; }
.mod-card { border:1px solid var(--border-line); background:var(--bg-card); border-radius:8px; overflow:hidden; cursor:pointer; }
.mod-card:hover { border-color:var(--el-color-primary); }
.mod-banner { height:126px; display:grid; place-items:center; color:var(--text-secondary); background:var(--el-fill-color); }
.card-body { padding:16px; }
h2 { font-size:17px; margin:0 0 10px; }
.subtitle { margin:0 0 12px; }
.summary { min-height:40px; line-height:1.6; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.stats { display:flex; justify-content:space-between; gap:12px; }
@media(max-width:900px) { .mod-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:650px) { .mod-grid { grid-template-columns:1fr; }.heading { flex-wrap:wrap; }.filters { flex-wrap:wrap; }.filter-select { width:calc(50% - 8px); } }
</style>
