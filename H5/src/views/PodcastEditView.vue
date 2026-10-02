<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast, type UploaderFileListItem } from 'vant';

import * as podcastApi from '@/api/modules/podcast';
import * as storageApi from '@/api/modules/storage';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { PodcastCategoryDto } from '@/types/podcast';
import {
  DESCRIPTION_MAX_LENGTH,
  NO_CATEGORY_ID,
  PODCAST_STATUS,
  PODCAST_STATUS_OPTIONS,
  TITLE_MAX_LENGTH,
  UNKNOWN_PODCAST_STATUS,
  optionalText,
  parseStatusQuery,
  validatePodcastForm,
} from '@/utils/podcastAdmin';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const podcastId = typeof route.params.id === 'string' ? route.params.id : '';
/**
 * PodcastDto 不返回 status，而更新是整列覆盖且服务端默认 Draft：
 * 编辑已有专辑时真实状态只能由来源页带（「我的播客」固定已发布），带不过来就是未知，保存前强制确认。
 * 新建没有既有内容可下架，默认草稿是安全的。
 */
const statusFromQuery = parseStatusQuery(route.query.status);

const loading = ref(false);
const failed = ref(false);
const saving = ref(false);
const uploadingCover = ref(false);
const categories = ref<PodcastCategoryDto[]>([]);
const categoriesLoadFailed = ref(false);
const titleError = ref('');
const coverError = ref('');
const statusError = ref('');
const coverItems = ref<UploaderFileListItem[]>([]);

const form = reactive({
  title: '',
  description: '',
  cover: '',
  categoryId: NO_CATEGORY_ID,
  status: podcastId ? statusFromQuery : (PODCAST_STATUS.draft as number),
});

const statusUnknown = computed(() => form.status === UNKNOWN_PODCAST_STATUS);
const statusHint = computed(
  () => PODCAST_STATUS_OPTIONS.find((option) => option.value === form.status)?.hint ?? '',
);

async function loadDetail() {
  loading.value = true;
  failed.value = false;
  try {
    // 更新一次写 CategoryId / Title / Cover / Description / Status 五列，必须先回填整张表单再提交
    const detail = await podcastApi.getPodcast(podcastId);
    form.title = detail.title;
    form.description = detail.description ?? '';
    form.cover = detail.cover ?? '';
    form.categoryId = detail.categoryId ?? NO_CATEGORY_ID;
    if (form.cover) {
      coverItems.value = [{ url: form.cover, status: 'done', message: '' }];
    }
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void podcastApi
    .getCategories()
    .then((list) => {
      categories.value = list;
      // Core 只接受启用中的分类，草稿里的旧 categoryId 要清掉，否则保存被服务端拒
      if (form.categoryId && !list.some((item) => item.id === form.categoryId)) {
        form.categoryId = NO_CATEGORY_ID;
      }
    })
    .catch(() => {
      categoriesLoadFailed.value = true;
    });

  if (podcastId) {
    void loadDetail();
  }
});

async function afterRead(item: UploaderFileListItem | UploaderFileListItem[]) {
  const target = (Array.isArray(item) ? item : [item])[0];
  if (!target?.file) {
    return;
  }
  target.status = 'uploading';
  target.message = '上传中';
  uploadingCover.value = true;
  try {
    // 封面是展示用图片，必须传成公开文件，各端 img 才能直接读
    const result = await storageApi.uploadImage(target.file);
    target.status = 'done';
    target.message = '';
    target.url = result.contentUrl;
    form.cover = result.contentUrl;
    coverError.value = '';
  } catch {
    target.status = 'failed';
    target.message = '上传失败';
  } finally {
    uploadingCover.value = false;
  }
}

function clearCover() {
  form.cover = '';
  coverItems.value = [];
}

function selectCategory(id: string) {
  form.categoryId = form.categoryId === id ? NO_CATEGORY_ID : id;
}

async function submit() {
  if (saving.value || uploadingCover.value) {
    if (uploadingCover.value) {
      showToast('封面还在上传');
    }
    return;
  }

  titleError.value = '';
  coverError.value = '';
  statusError.value = '';
  const issue = validatePodcastForm({ title: form.title, cover: form.cover, status: form.status });
  if (issue) {
    if (issue.field === 'title') {
      titleError.value = issue.message;
    } else if (issue.field === 'cover') {
      coverError.value = issue.message;
    } else {
      statusError.value = issue.message;
    }
    return;
  }

  if (
    form.status === PODCAST_STATUS.published &&
    !(await showConfirmDialog({
      title: '确认发布',
      message: '发布后所有人都能搜到、播放并订阅这张专辑。',
    }).catch(() => false))
  ) {
    return;
  }

  saving.value = true;
  try {
    // save 端点是 Task<Guid>：200 + 裸 GUID 字符串，新建与更新都返回专辑 Id
    const id = await podcastApi.savePodcast({
      id: podcastId || undefined,
      title: form.title.trim(),
      cover: optionalText(form.cover),
      description: optionalText(form.description),
      categoryId: form.categoryId || undefined,
      status: form.status,
    });

    showToast('保存成功');
    if (podcastId) {
      goBack();
    } else {
      // Core 没有草稿专辑列表，新建后直接进单集管理继续维护，否则离开就找不回来
      await router.replace({ name: 'podcast-episodes', params: { id }, query: { status: String(form.status) } });
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="write-page">
    <van-nav-bar :title="podcastId ? '编辑专辑' : '新建专辑'" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading" :error="failed" :empty="false" @retry="loadDetail">
      <div class="write-body">
        <van-field
          v-model="form.title"
          label="标题"
          placeholder="一句话说清这张专辑"
          :maxlength="TITLE_MAX_LENGTH"
          show-word-limit
          :error-message="titleError"
        />
        <van-field
          v-model="form.description"
          label="简介"
          type="textarea"
          rows="3"
          autosize
          :maxlength="DESCRIPTION_MAX_LENGTH"
          placeholder="介绍这张专辑聊什么（选填）"
        />

        <div class="write-block">
          <p class="write-label">封面</p>
          <van-uploader v-model="coverItems" :max-count="1" :after-read="afterRead" @removed="clearCover" />
          <p class="write-hint">封面上传成公开文件后才能被所有端直接读到。</p>
          <p v-if="coverError" class="write-error">{{ coverError }}</p>
        </div>

        <div class="write-block">
          <p class="write-label">分类</p>
          <div v-if="categories.length" class="write-cats">
            <button
              v-for="cat in categories"
              :key="cat.id"
              type="button"
              class="chip write-cat"
              :class="{ 'chip--accent': form.categoryId === cat.id }"
              @click="selectCategory(cat.id)"
            >
              {{ cat.name }}
            </button>
          </div>
          <p class="write-hint">
            {{ categoriesLoadFailed ? '分类没加载出来，可以先保存，之后再来补选。' : form.categoryId ? '再点一次取消' : '不选即未分类' }}
          </p>
        </div>

        <div class="write-block">
          <p class="write-label">状态</p>
          <van-radio-group v-model="form.status" direction="horizontal">
            <van-radio v-for="option in PODCAST_STATUS_OPTIONS" :key="option.value" :name="option.value">
              {{ option.label }}
            </van-radio>
          </van-radio-group>
          <p v-if="statusError" class="write-error">{{ statusError }}</p>
          <p v-else-if="statusHint" class="write-hint">{{ statusHint }}</p>
          <p v-if="statusUnknown" class="write-hint">这张专辑现在的状态读不回来，保存前确认一次是存草稿还是发布。</p>
        </div>

        <div class="write-actions">
          <van-button round type="primary" block :loading="saving" @click="submit">保存</van-button>
        </div>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.write-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.write-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.write-block {
  padding: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.write-label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.write-hint {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.write-error {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-danger);
  font-size: 13px;
}

.write-cats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
}

.write-cat {
  min-height: 32px;
  padding: 0 var(--h5-gap-md);
  border: 0;
  font-size: 13px;
}

.write-actions {
  display: flex;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.write-actions .van-button {
  flex: 1;
  height: 40px;
}
</style>
