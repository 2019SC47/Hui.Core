<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  getLiteratureBookshelf, getLiteratureProgress, removeLiteratureBookshelf,
  type LiteratureBookshelfItem,
} from '@/api/modules/literature';

const router = useRouter();
const books = ref<LiteratureBookshelfItem[]>([]);
const loading = ref(true);
const failed = ref(false);
const busyId = ref('');

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    books.value = await getLiteratureBookshelf();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function continueReading(workId: string) {
  const progress = await getLiteratureProgress(workId);
  await router.push(progress ? `/literature/read/${progress.chapterId}` : `/literature/works/${workId}`);
}

async function remove(workId: string) {
  if (busyId.value) return;
  busyId.value = workId;
  try {
    await removeLiteratureBookshelf(workId);
    books.value = books.value.filter((book) => book.workId !== workId);
  } finally {
    busyId.value = '';
  }
}

onMounted(load);
</script>

<template>
  <PageContainer>
    <div class="heading">
      <h1>我的书架</h1>
      <el-button @click="router.push('/literature')">逛逛书库</el-button>
    </div>
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" message="书架加载失败" @retry="load" />
    <StateEmpty v-else-if="books.length === 0" description="书架还是空的" />
    <div v-else class="book-list">
      <article v-for="book in books" :key="book.id" class="book">
        <div class="cover">小说</div>
        <div class="body">
          <h2>{{ book.workTitle }}</h2>
          <p>{{ book.authorName }} · {{ book.categoryName }}</p>
          <p>{{ book.readingChapterTitle ? '上次阅读：' + book.readingChapterTitle : '尚未开始阅读' }}</p>
          <p v-if="book.latestChapterTitle">最新：{{ book.latestChapterTitle }}</p>
        </div>
        <div class="actions">
          <el-button type="primary" @click="continueReading(book.workId)">继续阅读</el-button>
          <el-button @click="router.push(`/literature/works/${book.workId}`)">目录</el-button>
          <el-button :loading="busyId === book.workId" @click="remove(book.workId)">移出书架</el-button>
        </div>
      </article>
    </div>
  </PageContainer>
</template>

<style scoped>
.heading { display:flex; align-items:center; justify-content:space-between; margin-bottom:26px; }
h1 { font-size:24px; margin:0; }
.book-list { display:flex; flex-direction:column; gap:14px; }
.book { display:flex; gap:18px; border:1px solid var(--border-line); border-radius:8px; padding:18px; background:var(--bg-card); }
.cover { width:88px; min-width:88px; min-height:112px; display:grid; place-items:center; border-radius:6px; color:var(--text-secondary); background:var(--el-fill-color); }
.body { flex:1; min-width:0; }
h2 { margin:0 0 10px; font-size:17px; }
p { font-size:13px; color:var(--text-secondary); margin:6px 0; }
.actions { display:flex; flex-direction:column; align-items:stretch; gap:8px; }
.actions .el-button { margin:0; }
@media (max-width:720px) { .book { flex-wrap:wrap; }.actions { width:100%; flex-direction:row; } }
</style>
