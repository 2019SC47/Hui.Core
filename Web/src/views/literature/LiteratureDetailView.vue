<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateLoading from '@/components/StateLoading.vue';
import StateError from '@/components/StateError.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import { useAuthStore } from '@/stores/auth';
import {
  addLiteratureBookshelf, getLiteratureWork, removeLiteratureBookshelf,
  type LiteratureWorkDetail,
} from '@/api/modules/literature';
import LiteratureCommentSection from './components/LiteratureCommentSection.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const work = ref<LiteratureWorkDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const saving = ref(false);
const isAuthor = computed(() => auth.isLogin && auth.userId === work.value?.authorId);
const chapters = computed(() => work.value?.volumes.flatMap((volume) =>
  volume.chapters.filter((chapter) => chapter.status === 1)) ?? []);
const firstChapter = computed(() => chapters.value[0]?.id);
const resumeChapter = computed(() => chapters.value.some((chapter) => chapter.id === work.value?.readingChapterId)
  ? work.value?.readingChapterId : firstChapter.value);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    work.value = await getLiteratureWork(String(route.params.id));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function toggleBookshelf() {
  if (!work.value || saving.value) return;
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    await router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  saving.value = true;
  try {
    if (work.value.inBookshelf) await removeLiteratureBookshelf(work.value.id);
    else await addLiteratureBookshelf(work.value.id);
    work.value.inBookshelf = !work.value.inBookshelf;
    ElMessage.success(work.value.inBookshelf ? '已加入书架' : '已移出书架');
  } finally {
    saving.value = false;
  }
}

watch(() => route.params.id, load, { immediate: true });
</script>

<template>
  <PageContainer>
    <el-button text @click="router.push('/literature')">返回书库</el-button>
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="作品不存在或暂未公开" @retry="load" />
    <template v-else-if="work">
      <div class="overview">
        <div class="cover">小说</div>
        <div class="intro">
          <h1>{{ work.title }}</h1>
          <p class="meta">作者 {{ work.authorName }} · {{ work.categoryName }}</p>
          <p class="summary">{{ work.summary || '作者暂未填写简介' }}</p>
          <p class="meta">{{ work.chapterCount }} 章 · {{ work.totalWords.toLocaleString() }} 字 · {{ work.favoriteCount }} 人收藏</p>
          <div class="actions">
            <el-button type="primary" :disabled="!resumeChapter"
              @click="router.push(`/literature/read/${resumeChapter}`)">
              {{ work.readingChapterId && resumeChapter === work.readingChapterId ? '继续阅读' : '开始阅读' }}
            </el-button>
            <el-button :loading="saving" @click="toggleBookshelf">{{ work.inBookshelf ? '移出书架' : '加入书架' }}</el-button>
            <el-button v-if="isAuthor" @click="router.push(`/literature/studio/${work.id}`)">管理作品</el-button>
          </div>
        </div>
      </div>
      <section class="catalogue">
        <h2>章节目录</h2>
        <StateEmpty v-if="!chapters.length" description="暂无已发布章节" />
        <div v-for="volume in work.volumes" :key="volume.id" class="volume">
          <h3>{{ volume.title }}</h3>
          <div class="chapter-list">
            <button v-for="chapter in volume.chapters.filter((item) => item.status === 1)"
              :key="chapter.id" type="button" class="chapter"
              @click="router.push(`/literature/read/${chapter.id}`)">
              <span>{{ chapter.title }}</span><small>{{ chapter.wordCount }} 字</small>
            </button>
          </div>
        </div>
      </section>
      <LiteratureCommentSection
        :work-id="work.id"
        title="书友评论"
        @comment-added="load"
      />
    </template>
  </PageContainer>
</template>

<style scoped>
.overview { display:flex; gap:30px; padding:20px 0 32px; border-bottom:1px solid var(--border-line); }
.cover { width:166px; height:222px; flex-shrink:0; display:grid; place-items:center; border-radius:8px; background:var(--el-fill-color); color:var(--text-secondary); }
.intro { flex:1; min-width:0; }
h1 { font-size:26px; margin:0 0 12px; }
.meta { color:var(--text-secondary); font-size:13px; }
.summary { line-height:1.8; white-space:pre-wrap; }
.actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:20px; }
.catalogue { padding:24px 0; }
h2 { font-size:20px; margin:0 0 24px; }
h3 { font-size:16px; padding-bottom:12px; border-bottom:1px solid var(--border-line); }
.volume { margin-bottom:26px; }
.chapter-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 22px; }
.chapter { border:0; background:transparent; color:var(--text-primary); cursor:pointer; display:flex; justify-content:space-between; text-align:left; padding:12px 0; gap:14px; }
.chapter:hover { color:var(--el-color-primary); }
.chapter small { flex-shrink:0; color:var(--text-secondary); }
@media (max-width:700px) { .overview { gap:16px; }.cover { width:100px; height:140px; }.chapter-list { grid-template-columns:1fr; } }
</style>
