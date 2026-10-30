<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateLoading from '@/components/StateLoading.vue';
import StateError from '@/components/StateError.vue';
import {
  createLiteratureChapter, createLiteratureVolume, createLiteratureWork,
  getLiteratureChapterDraft, getLiteratureWork, getMyLiteratureWorks,
  publishLiteratureChapter, saveLiteratureDraft, updateLiteratureVolume, updateLiteratureWork,
  type LiteratureChapterSummary, type LiteratureVolume, type LiteratureWork, type LiteratureWorkDetail,
} from '@/api/modules/literature';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const workId = computed(() => String(route.params.workId ?? ''));
const works = ref<LiteratureWork[]>([]);
const work = ref<LiteratureWorkDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const saving = ref(false);
const chapterLoading = ref(false);
const chapterFailed = ref(false);
let chapterRequest = 0;
// 作品列表与作品详情共用票号，切作品/切列表时丢弃先发后到的响应。
let loadTicket = 0;
const chapterId = ref('');
const chapterRevision = ref(0);
const activeVolumeId = ref('');
const volumeTitle = ref('');
const renamingVolumeId = ref('');
const renamingTitle = ref('');
const newChapterTitle = ref('');
const workForm = reactive({ title: '', summary: '', categoryName: 'default' });
const draft = reactive({ title: '', sortOrder: 0, content: '' });
const savedDraft = ref('');
const selectedChapter = computed<LiteratureChapterSummary | undefined>(() =>
  work.value?.volumes.flatMap((volume) => volume.chapters).find((chapter) => chapter.id === chapterId.value));
const isDraftEditable = computed(() => !!selectedChapter.value && chapterRevision.value > 0 && !chapterLoading.value && !chapterFailed.value);
const canPublish = computed(() => isDraftEditable.value && work.value?.status !== 2 && selectedChapter.value?.status !== 2);
const dirty = computed(() => isDraftEditable.value && JSON.stringify(draft) !== savedDraft.value);

async function loadWorks() {
  const request = ++loadTicket;
  loading.value = true;
  failed.value = false;
  try {
    const page = await getMyLiteratureWorks({ pageIndex: 1, pageSize: 100 });
    if (request !== loadTicket) return;
    works.value = page.items;
  } catch {
    if (request === loadTicket) failed.value = true;
  } finally {
    if (request === loadTicket) loading.value = false;
  }
}

async function loadWork(silent = false) {
  const request = ++loadTicket;
  if (!silent) {
    chapterRequest += 1;
    chapterId.value = '';
    chapterRevision.value = 0;
    renamingVolumeId.value = '';
    renamingTitle.value = '';
    chapterLoading.value = false;
    chapterFailed.value = false;
    savedDraft.value = '';
    loading.value = true;
    failed.value = false;
  }
  try {
    const detail = await getLiteratureWork(workId.value);
    if (request !== loadTicket) return;
    if (detail.authorId !== auth.userId) {
      failed.value = true;
      return;
    }
    work.value = detail;
    workForm.title = detail.title;
    workForm.summary = detail.summary ?? '';
    workForm.categoryName = detail.categoryName;
    // 写后静默刷新保留当前分卷，避免新建章节落到别的分卷。
    activeVolumeId.value = detail.volumes.some((volume) => volume.id === activeVolumeId.value)
      ? activeVolumeId.value
      : detail.volumes[0]?.id ?? '';
  } catch {
    if (request === loadTicket && !silent) failed.value = true;
  } finally {
    if (request === loadTicket && !silent) loading.value = false;
  }
}

async function saveWork() {
  if (dirty.value) {
    ElMessage.warning('请先保存当前章节草稿');
    return;
  }
  if (saving.value) return;
  if (!workForm.title.trim()) {
    ElMessage.warning('请填写作品名称');
    return;
  }
  saving.value = true;
  try {
    const input = {
      title: workForm.title.trim(), summary: workForm.summary, categoryName: workForm.categoryName,
      coverFileId: work.value?.coverFileId ?? null,
    };
    if (work.value) {
      await updateLiteratureWork(work.value.id, input);
      await loadWork(true);
      ElMessage.success('作品信息已保存');
    } else {
      const result = await createLiteratureWork(input);
      ElMessage.success('作品创建成功');
      await router.replace(`/literature/studio/${result.id}`);
    }
  } finally {
    saving.value = false;
  }
}

async function addVolume() {
  if (dirty.value) {
    ElMessage.warning('请先保存当前章节草稿');
    return;
  }
  if (!work.value || !volumeTitle.value.trim() || saving.value) return;
  saving.value = true;
  try {
    const sortOrder = Math.max(0, ...work.value.volumes.map((item) => item.sortOrder)) + 1;
    await createLiteratureVolume(work.value.id, volumeTitle.value.trim(), sortOrder);
    volumeTitle.value = '';
    await loadWork(true);
    ElMessage.success('分卷已添加');
  } finally {
    saving.value = false;
  }
}

function beginRenameVolume(volume: LiteratureVolume) {
  if (dirty.value) {
    ElMessage.warning('请先保存当前章节草稿');
    return;
  }
  if (saving.value) return;
  renamingVolumeId.value = volume.id;
  renamingTitle.value = volume.title;
}

async function saveVolumeName() {
  if (dirty.value) {
    ElMessage.warning('请先保存当前章节草稿');
    return;
  }
  const volume = work.value?.volumes.find((item) => item.id === renamingVolumeId.value);
  if (!volume || saving.value) return;
  const title = renamingTitle.value.trim();
  if (!title) {
    ElMessage.warning('请填写分卷名称');
    return;
  }
  saving.value = true;
  try {
    await updateLiteratureVolume(volume.id, title, volume.sortOrder);
    renamingVolumeId.value = '';
    renamingTitle.value = '';
    await loadWork(true);
    ElMessage.success('分卷名称已保存');
  } finally {
    saving.value = false;
  }
}

async function moveVolume(volume: LiteratureVolume, direction: -1 | 1) {
  if (dirty.value) {
    ElMessage.warning('请先保存当前章节草稿');
    return;
  }
  if (renamingVolumeId.value) {
    ElMessage.warning('请先保存或取消分卷改名');
    return;
  }
  if (!work.value || saving.value) return;
  const volumes = work.value.volumes;
  const index = volumes.findIndex((item) => item.id === volume.id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= volumes.length) return;
  const ordered = volumes.slice();
  const [moved] = ordered.splice(index, 1);
  if (!moved) return;
  ordered.splice(target, 0, moved);
  const changes = ordered.flatMap((item, position) => {
    const sortOrder = position + 1;
    return item.sortOrder === sortOrder ? [] : [{ id: item.id, title: item.title, sortOrder }];
  });
  if (changes.length === 0) return;
  saving.value = true;
  try {
    for (const change of changes) {
      await updateLiteratureVolume(change.id, change.title, change.sortOrder);
    }
    await loadWork(true);
    ElMessage.success('分卷顺序已保存');
  } finally {
    saving.value = false;
  }
}

async function addChapter() {
  if (dirty.value) {
    ElMessage.warning('请先保存当前章节草稿');
    return;
  }
  if (!work.value || !activeVolumeId.value || !newChapterTitle.value.trim() || saving.value) return;
  saving.value = true;
  let createdId = '';
  try {
    const volume = work.value.volumes.find((item) => item.id === activeVolumeId.value);
    const sortOrder = Math.max(0, ...(volume?.chapters.map((chapter) => chapter.sortOrder) ?? [])) + 1;
    const result = await createLiteratureChapter(
      work.value.id, activeVolumeId.value, newChapterTitle.value.trim(), sortOrder,
    );
    createdId = result.id;
    newChapterTitle.value = '';
    await loadWork(true);
  } finally {
    saving.value = false;
  }
  await selectChapter(createdId);
  ElMessage.success('草稿章节已创建');
}

async function selectChapter(id: string) {
  if (saving.value || chapterLoading.value) return;
  if (dirty.value) {
    try {
      await ElMessageBox.confirm('当前章节有尚未保存的内容，确定切换吗？', '未保存的草稿', { type: 'warning' });
    } catch {
      return;
    }
  }
  const chapter = work.value?.volumes.flatMap((volume) => volume.chapters).find((item) => item.id === id);
  if (!chapter) return;
  chapterId.value = id;
  chapterRevision.value = 0;
  chapterFailed.value = false;
  const request = ++chapterRequest;
  chapterLoading.value = true;
  try {
    const detail = await getLiteratureChapterDraft(id);
    if (request !== chapterRequest) return;
    draft.title = detail.title;
    draft.sortOrder = detail.sortOrder;
    draft.content = detail.draftContent;
    chapterRevision.value = detail.revision;
    savedDraft.value = JSON.stringify(draft);
  } catch {
    if (request === chapterRequest) chapterFailed.value = true;
  } finally {
    if (request === chapterRequest) chapterLoading.value = false;
  }
}

async function saveDraft(): Promise<boolean> {
  if (!chapterId.value || !isDraftEditable.value || saving.value) return false;
  if (!draft.title.trim()) {
    ElMessage.warning('请填写章节名称');
    return false;
  }
  saving.value = true;
  const submittedDraft = JSON.stringify(draft);
  try {
    await saveLiteratureDraft(chapterId.value, {
      title: draft.title.trim(), sortOrder: draft.sortOrder,
      content: draft.content, expectedRevision: chapterRevision.value,
    });
    chapterRevision.value += 1;
    savedDraft.value = submittedDraft;
    ElMessage.success('章节草稿已保存');
    return true;
  } catch {
    return false;
  } finally {
    saving.value = false;
  }
}

async function publishChapter() {
  if (saving.value || !chapterId.value || !canPublish.value) return;
  if (!draft.content.trim()) {
    ElMessage.warning('正文不能为空');
    return;
  }
  if (dirty.value && !await saveDraft()) return;
  saving.value = true;
  try {
    await publishLiteratureChapter(chapterId.value, chapterRevision.value);
    // 发布同样会让服务端修订号加一，本地不同步会导致下一次保存被判为修订冲突。
    chapterRevision.value += 1;
    ElMessage.success('章节已发布');
    await loadWork(true);
  } finally {
    saving.value = false;
  }
}

watch(workId, (id) => {
  if (id) void loadWork();
  else {
    work.value = null;
    workForm.title = '';
    workForm.summary = '';
    workForm.categoryName = 'default';
    void loadWorks();
  }
}, { immediate: true });

async function confirmLeave() {
  if (saving.value) {
    ElMessage.warning('正在保存，请稍后再离开');
    return false;
  }
  if (!dirty.value) {
    chapterRequest += 1;
    return true;
  }
  try {
    await ElMessageBox.confirm('草稿尚未保存，确定离开吗？', '未保存的草稿', { type: 'warning' });
    chapterRequest += 1;
    return true;
  } catch {
    return false;
  }
}

onBeforeRouteLeave(confirmLeave);
onBeforeRouteUpdate(confirmLeave);
</script>

<template>
  <PageContainer>
    <div class="topbar">
      <div>
        <h1>小说创作台</h1>
        <p>作品与章节分开保存，发布后读者才会看到正文。</p>
      </div>
      <el-button @click="router.push('/literature')">前往书库</el-button>
    </div>
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" description="作品加载失败或无权访问" @retry="workId ? loadWork() : loadWorks()" />
    <template v-else-if="!workId">
      <div class="panel">
        <h2>创建新作品</h2>
        <el-input v-model="workForm.title" maxlength="200" placeholder="小说标题" />
        <el-input v-model="workForm.summary" type="textarea" :rows="3" maxlength="2000" placeholder="作品简介" />
        <el-input v-model="workForm.categoryName" maxlength="64" placeholder="分类" />
        <el-button type="primary" :loading="saving" @click="saveWork">创建作品</el-button>
      </div>
      <div class="panel">
        <h2>我的作品</h2>
        <StateEmpty v-if="!works.length" description="还没有创建小说" />
        <button v-for="item in works" :key="item.id" class="work-entry" type="button"
          @click="router.push(`/literature/studio/${item.id}`)">
          <span>{{ item.title }}</span>
          <span>{{ item.status === 1 ? '已发布' : item.status === 2 ? '已下架' : '草稿' }} · {{ item.chapterCount }} 章</span>
        </button>
      </div>
    </template>
    <template v-else-if="work">
      <div class="panel">
        <div class="section-head"><h2>作品信息</h2><el-button @click="router.push('/literature/studio')">返回我的作品</el-button></div>
        <el-input v-model="workForm.title" maxlength="200" placeholder="作品标题" />
        <el-input v-model="workForm.summary" type="textarea" :rows="3" maxlength="2000" placeholder="简介" />
        <el-input v-model="workForm.categoryName" maxlength="64" placeholder="分类" />
        <div><el-button :loading="saving" type="primary" @click="saveWork">保存作品信息</el-button></div>
      </div>
      <div class="editor-grid">
        <div class="panel">
          <h2>分卷与章节</h2>
          <div v-for="(volume, index) in work.volumes" :key="volume.id" class="volume">
            <div class="volume-head">
              <h3>{{ volume.title }}</h3>
              <div class="volume-actions">
                <el-button :disabled="saving || index === 0" @click="moveVolume(volume, -1)">上移</el-button>
                <el-button :disabled="saving || index === work.volumes.length - 1" @click="moveVolume(volume, 1)">下移</el-button>
                <el-button :disabled="saving" @click="beginRenameVolume(volume)">改名</el-button>
              </div>
            </div>
            <div v-if="renamingVolumeId === volume.id" class="add-row">
              <el-input v-model="renamingTitle" maxlength="100" placeholder="分卷名称" />
              <el-button :loading="saving" @click="saveVolumeName">保存名称</el-button>
              <el-button :disabled="saving" @click="renamingVolumeId = ''">取消</el-button>
            </div>
            <button v-for="chapter in volume.chapters" :key="chapter.id" type="button"
              class="chapter-entry" :class="{ selected: chapter.id === chapterId }" :disabled="saving || chapterLoading" @click="selectChapter(chapter.id)">
              <span>{{ chapter.title }}</span>
              <small>{{ chapter.status === 0 ? '草稿' : chapter.status === 1 ? '已发布' : '已下架' }}</small>
            </button>
          </div>
          <div class="add-row">
            <el-input v-model="volumeTitle" maxlength="100" placeholder="新分卷名称" />
            <el-button :loading="saving" @click="addVolume">添加分卷</el-button>
          </div>
          <div class="add-row">
            <el-select v-model="activeVolumeId" placeholder="选择分卷">
              <el-option v-for="volume in work.volumes" :key="volume.id" :value="volume.id" :label="volume.title" />
            </el-select>
            <el-input v-model="newChapterTitle" maxlength="200" placeholder="新章节名称" />
            <el-button :loading="saving" @click="addChapter">创建草稿</el-button>
          </div>
        </div>
        <div class="panel">
          <h2>章节编辑</h2>
          <StateLoading v-if="chapterLoading" :rows="3" />
          <StateError v-else-if="chapterFailed" description="章节草稿加载失败，请重试" @retry="selectChapter(chapterId)" />
          <StateEmpty v-else-if="!chapterId" description="选择章节开始编辑" />
          <template v-else-if="isDraftEditable">
            <p v-if="!canPublish" class="draft-note">内容已下架，仍可保存草稿；恢复上架后才能发布。</p>
            <p v-else-if="selectedChapter?.status === 1" class="draft-note">正在编辑草稿，保存不会替换读者看到的正文；发布后更新。</p>
            <el-input v-model="draft.title" :disabled="saving" maxlength="200" placeholder="章节标题" />
            <el-input v-model="draft.content" :disabled="saving" type="textarea" :rows="16" placeholder="章节正文" />
            <div class="editor-actions">
              <span>{{ draft.content.length }} 字 {{ dirty ? '· 未保存' : '· 已保存' }}</span>
              <el-button :loading="saving" @click="saveDraft()">保存草稿</el-button>
              <el-button type="primary" :disabled="!canPublish" :loading="saving" @click="publishChapter">{{ selectedChapter?.status === 1 ? '更新发布' : '发布章节' }}</el-button>
            </div>
          </template>
        </div>
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.topbar,.section-head { display:flex; justify-content:space-between; align-items:center; gap:14px; }
.topbar { margin-bottom:24px; }
h1 { font-size:24px; margin:0 0 8px; }
.topbar p { margin:0; color:var(--text-secondary); font-size:13px; }
h2 { margin:0 0 18px; font-size:18px; }
h3 { font-size:15px; margin:0; }
.volume-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin:14px 0; }
.volume-head h3 { min-width:0; }
.volume-actions { display:flex; flex-wrap:wrap; gap:8px; }
.panel { padding:22px; background:var(--bg-card); border:1px solid var(--border-line); border-radius:8px; margin-bottom:18px; display:flex; flex-direction:column; gap:12px; min-width:0; }
.editor-grid { display:grid; grid-template-columns:minmax(270px,1fr) minmax(0,2fr); gap:18px; align-items:start; }
.chapter-entry,.work-entry { background:none; border:0; padding:10px; color:var(--text-primary); display:flex; justify-content:space-between; gap:12px; text-align:left; cursor:pointer; border-radius:5px; }
.chapter-entry:hover,.chapter-entry.selected,.work-entry:hover { background:var(--el-fill-color-light); }
.chapter-entry small,.work-entry span:last-child,.editor-actions span { color:var(--text-secondary); font-size:12px; }
.volume { border-top:1px solid var(--border-line); padding-top:6px; display:flex; flex-direction:column; }
.add-row { display:flex; gap:8px; }
.editor-actions { display:flex; align-items:center; justify-content:flex-end; gap:8px; }
.editor-actions span { margin-right:auto; }
.draft-note { color:var(--text-secondary); font-size:13px; line-height:1.7; margin:0; }
.chapter-entry:disabled { cursor:default; opacity:.6; }
@media (max-width:800px) { .editor-grid { grid-template-columns:1fr; } }
@media (max-width:520px) { .add-row,.topbar { flex-wrap:wrap; } }
</style>
