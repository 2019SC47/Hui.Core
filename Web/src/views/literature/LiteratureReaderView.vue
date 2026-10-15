<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { useAuthStore } from '@/stores/auth';
import {
  getLiteratureChapter, getLiteratureProgress, saveLiteratureProgress,
  type LiteratureChapterDetail,
} from '@/api/modules/literature';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const chapter = ref<LiteratureChapterDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const syncFailed = ref(false);
const fontSize = ref(Number(localStorage.getItem('aster:literature-font-size') ?? 18));
const position = ref(0);
const paragraphs = computed(() => chapter.value?.content.split(/\r?\n/).filter((line) => line.trim() !== '') ?? []);
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let loadingSequence = 0;

function setFontSize(value: number) {
  fontSize.value = value;
  localStorage.setItem('aster:literature-font-size', String(value));
}

async function persistProgress() {
  if (!auth.isLogin || !chapter.value) return;
  try {
    await saveLiteratureProgress(chapter.value.workId, chapter.value.id, position.value);
    syncFailed.value = false;
  } catch {
    syncFailed.value = true;
  }
}

function onScroll() {
  if (!chapter.value || loading.value) return;
  const elements = document.querySelectorAll<HTMLElement>('.reading-paragraph');
  let lastVisible = 0;
  for (const item of elements) {
    if (item.getBoundingClientRect().top > 180) break;
    lastVisible = Number(item.dataset.position);
  }
  if (lastVisible === position.value) return;
  position.value = lastVisible;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void persistProgress(), 900);
}

async function load() {
  clearTimeout(saveTimer);
  const sequence = ++loadingSequence;
  loading.value = true;
  failed.value = false;
  syncFailed.value = false;
  chapter.value = null;
  try {
    const result = await getLiteratureChapter(String(route.params.id));
    if (sequence !== loadingSequence) return;
    chapter.value = result;
    position.value = 0;
    if (auth.isLogin) {
      try {
        const progress = await getLiteratureProgress(result.workId);
        if (sequence !== loadingSequence) return;
        if (progress?.chapterId === result.id) position.value = progress.position;
      } catch {
        syncFailed.value = true;
      }
    }
    await nextTick();
    if (sequence !== loadingSequence) return;
    document.querySelector<HTMLElement>(`[data-position="${position.value}"]`)?.scrollIntoView();
    if (auth.isLogin && position.value === 0) void persistProgress();
  } catch {
    if (sequence === loadingSequence) failed.value = true;
  } finally {
    if (sequence === loadingSequence) loading.value = false;
  }
}

async function navigate(nextId: string | null) {
  if (!nextId) return;
  clearTimeout(saveTimer);
  await persistProgress();
  await router.push(`/literature/read/${nextId}`);
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }));
onBeforeRouteLeave(async () => {
  clearTimeout(saveTimer);
  await persistProgress();
});
onBeforeUnmount(() => {
  clearTimeout(saveTimer);
  window.removeEventListener('scroll', onScroll);
});
watch(() => route.params.id, load, { immediate: true });
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="6" />
    <StateError v-else-if="failed" message="章节不存在、尚未发布或已下架" @retry="load" />
    <article v-else-if="chapter" class="reader">
      <div class="reader-nav">
        <el-button text @click="router.push(`/literature/works/${chapter.workId}`)">返回目录</el-button>
        <span>{{ chapter.workTitle }} · {{ chapter.volumeTitle }}</span>
        <div class="font-actions">
          <el-button size="small" :disabled="fontSize <= 15" @click="setFontSize(fontSize - 1)">A−</el-button>
          <el-button size="small" :disabled="fontSize >= 25" @click="setFontSize(fontSize + 1)">A+</el-button>
        </div>
      </div>
      <header>
        <h1>{{ chapter.title }}</h1>
        <p>{{ chapter.wordCount }} 字</p>
      </header>
      <div class="reading-text" :style="{ fontSize: fontSize + 'px' }">
        <p v-for="(paragraph, index) in paragraphs" :key="index" class="reading-paragraph" :data-position="index">
          {{ paragraph }}
        </p>
      </div>
      <div class="reader-footer">
        <el-button :disabled="!chapter.prevChapterId" @click="navigate(chapter.prevChapterId)">上一章</el-button>
        <el-button type="primary" :disabled="!chapter.nextChapterId" @click="navigate(chapter.nextChapterId)">
          {{ chapter.nextChapterId ? '下一章' : '已到最新章节' }}
        </el-button>
      </div>
      <p v-if="auth.isLogin" class="progress-tip">
        已阅读至第 {{ Math.min(position + 1, paragraphs.length) }} / {{ paragraphs.length }} 段。
        <el-button v-if="syncFailed" type="danger" text @click="persistProgress">进度同步失败，点击重试</el-button>
        <span v-else>阅读位置自动同步。</span>
      </p>
    </article>
  </PageContainer>
</template>

<style scoped>
.reader { max-width:860px; margin:0 auto; }
.reader-nav { display:flex; align-items:center; justify-content:space-between; gap:12px; color:var(--text-secondary); font-size:13px; }
.font-actions { display:flex; gap:4px; }
header { text-align:center; padding:30px 0 38px; }
h1 { font-size:28px; margin:0 0 12px; }
header p,.progress-tip { font-size:13px; color:var(--text-secondary); }
.reading-text { line-height:2.05; white-space:pre-wrap; overflow-wrap:anywhere; color:var(--text-primary); }
.reading-paragraph { text-indent:2em; margin:0 0 1.15em; }
.reader-footer { margin-top:42px; padding:24px 0; border-top:1px solid var(--border-line); display:flex; justify-content:space-between; }
.progress-tip { text-align:center; }
@media (max-width:620px) { .reader-nav { flex-wrap:wrap; } header { padding:24px 0; } }
</style>
