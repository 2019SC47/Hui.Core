<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import Pagination from '@/components/Pagination.vue';
import { useAuthStore } from '@/stores/auth';
import { getLiteratureWorks, type LiteratureWork } from '@/api/modules/literature';

const router = useRouter();
const auth = useAuthStore();
const works = ref<LiteratureWork[]>([]);
const keyword = ref('');
const sort = ref('latest');
const page = ref(1);
const total = ref(0);
const loading = ref(true);
const failed = ref(false);

async function load(pageIndex = 1) {
  loading.value = true;
  failed.value = false;
  try {
    const result = await getLiteratureWorks({
      pageIndex,
      pageSize: 12,
      keyword: keyword.value.trim() || undefined,
      sort: sort.value,
    });
    works.value = result.items;
    total.value = result.totalCount;
    page.value = pageIndex;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function openStudio() {
  if (auth.isLogin) {
    router.push('/literature/studio');
    return;
  }
  ElMessage.warning('登录后才能创作小说');
  router.push({ path: '/login', query: { redirect: '/literature/studio' } });
}

onMounted(() => void load());
</script>

<template>
  <PageContainer>
    <header class="heading">
      <div>
        <h1>小说书库</h1>
        <p>按章节连载，在故事里继续相遇。</p>
      </div>
      <div class="actions">
        <el-button v-if="auth.isLogin" @click="router.push('/literature/bookshelf')">我的书架</el-button>
        <el-button type="primary" @click="openStudio">写小说</el-button>
      </div>
    </header>
    <div class="filters">
      <el-input v-model="keyword" placeholder="搜索作品标题或简介" clearable @keyup.enter="load(1)" @clear="load(1)" />
      <el-select v-model="sort" class="sort" @change="load(1)">
        <el-option label="最新" value="latest" />
        <el-option label="最热" value="hot" />
        <el-option label="字数" value="words" />
      </el-select>
      <el-button @click="load(1)">搜索</el-button>
    </div>

    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="作品列表加载失败" @retry="load(page)" />
    <StateEmpty v-else-if="works.length === 0" description="暂时没有符合条件的小说" />
    <template v-else>
      <div class="works">
        <article v-for="work in works" :key="work.id" class="work" tabindex="0"
          @click="router.push(`/literature/works/${work.id}`)"
          @keydown.enter="router.push(`/literature/works/${work.id}`)">
          <div class="cover"><span>小说</span></div>
          <div class="work-content">
            <h2>{{ work.title }}</h2>
            <div class="meta">{{ work.authorName }} · {{ work.categoryName }}</div>
            <p>{{ work.summary || '作者暂未填写作品简介' }}</p>
            <div class="stats">{{ work.chapterCount }} 章 · {{ work.totalWords.toLocaleString() }} 字 · {{ work.viewCount }} 阅读</div>
          </div>
        </article>
      </div>
      <Pagination v-if="total > 12" :total="total" :page-index="page" :page-size="12" @change="load" />
    </template>
  </PageContainer>
</template>

<style scoped>
.heading { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:24px; }
h1 { margin:0 0 8px; font-size:24px; }
.heading p,.meta,.stats { color:var(--text-secondary); font-size:13px; }
.heading p { margin:0; }
.actions { display:flex; gap:8px; }
.filters { display:flex; gap:12px; margin-bottom:20px; }
.sort { max-width:120px; }
.works { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; margin-bottom:24px; }
.work { display:flex; gap:16px; border:1px solid var(--border-line); background:var(--bg-card); padding:16px; border-radius:8px; cursor:pointer; }
.work:hover { border-color:var(--el-color-primary); }
.cover { width:94px; min-width:94px; min-height:128px; border-radius:6px; background:var(--el-fill-color); display:flex; align-items:center; justify-content:center; color:var(--text-secondary); }
.work-content { min-width:0; }
h2 { margin:0 0 8px; font-size:17px; }
.work-content p { line-height:1.6; margin:10px 0; color:var(--text-secondary); overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
@media (max-width:800px) { .works { grid-template-columns:1fr; } .heading { align-items:flex-start; } }
@media (max-width:520px) { .heading { flex-direction:column; } .filters { flex-wrap:wrap; } }
</style>
