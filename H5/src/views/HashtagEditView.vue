<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast, type UploaderFileListItem } from 'vant';

import { createTopic, getTopic, updateTopic } from '@/api/modules/topic';
import * as storageApi from '@/api/modules/storage';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useAuthStore } from '@/stores/auth';
import type { TopicDto } from '@/types/topic';
import {
  TOPIC_DESCRIPTION_MAX_LENGTH,
  TOPIC_NAME_MAX_LENGTH,
  normalizeTopicCode,
  topicCoverUrl,
  validateTopicForm,
  type TopicFormField,
} from '@/utils/topic';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();

const topicId = typeof route.params.id === 'string' ? route.params.id : '';

const loading = ref(false);
const failed = ref(false);
const saving = ref(false);
const uploadingCover = ref(false);
const fieldErrors = reactive<Record<TopicFormField, string>>({ code: '', name: '', description: '' });
const coverItems = ref<UploaderFileListItem[]>([]);

const form = reactive({
  code: '',
  name: '',
  description: '',
  coverFileId: '',
});

const topic = ref<TopicDto | null>(null);
const isEdit = computed(() => topicId !== '');
/** Core 的 PUT 只认创建人，别人连改的资格都没有 */
const canEdit = computed(() => !topicId || (!!topic.value && topic.value.creatorUserId === auth.userId));
/** 编辑态回填出来的原值：描述清空要真的写回服务端，封面不带即清掉 */
const loaded = ref(false);

async function loadDetail() {
  loading.value = true;
  failed.value = false;
  try {
    const detail = await getTopic(topicId);
    topic.value = detail;
    form.code = detail.code;
    form.name = detail.name;
    form.description = detail.description ?? '';
    form.coverFileId = detail.coverFileId ?? '';
    if (form.coverFileId) {
      coverItems.value = [
        { url: topicCoverUrl(form.coverFileId), status: 'done', message: '' },
      ];
    }
    loaded.value = true;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (topicId) {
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
    form.coverFileId = result.id;
  } catch {
    target.status = 'failed';
    target.message = '上传失败';
  } finally {
    uploadingCover.value = false;
  }
}

function clearCover() {
  form.coverFileId = '';
  coverItems.value = [];
}

function clearErrors() {
  fieldErrors.code = '';
  fieldErrors.name = '';
  fieldErrors.description = '';
}

async function submit() {
  if (saving.value || uploadingCover.value || !canEdit.value) {
    if (uploadingCover.value) {
      showToast('封面还在上传');
    }
    return;
  }

  clearErrors();
  const issue = validateTopicForm({
    // Core 建码前先 Trim().ToLowerInvariant()，这里按同一口径校验，避免大小写差异误判
    code: topicId ? form.code : normalizeTopicCode(form.code),
    name: form.name,
    description: form.description,
  });
  if (issue) {
    fieldErrors[issue.field] = issue.message;
    return;
  }

  const description = form.description.trim();
  saving.value = true;
  try {
    if (topicId) {
      // 更新整行覆盖：编码改不了，封面不带就等于清掉
      await updateTopic(topicId, {
        name: form.name.trim(),
        description: description || undefined,
        coverFileId: form.coverFileId || undefined,
        expectedRevision: topic.value?.revision ?? 0,
      });
      showToast('保存成功');
      goBack();
      return;
    }
    const id = await createTopic({
      code: normalizeTopicCode(form.code),
      name: form.name.trim(),
      description: description || undefined,
      coverFileId: form.coverFileId || undefined,
    });
    showToast('话题已创建');
    await router.replace({ name: 'hashtag-detail', params: { id } });
  } catch {
    // 编码重复、版本变化等由请求层给出服务端原文
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="te-page">
    <van-nav-bar :title="isEdit ? '编辑话题' : '创建话题'" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading" :error="failed" :empty="false" @retry="loadDetail" empty-text="该话题不存在或已被删除">
      <div v-if="!isEdit || loaded" class="te-body card">
        <van-field
          v-if="!isEdit"
          v-model="form.code"
          label="编码"
          placeholder="如 ai-dev，小写字母、数字、下划线或短横线"
          :maxlength="64"
          :error-message="fieldErrors.code"
          @update:model-value="fieldErrors.code = ''"
        />
        <p v-if="!isEdit" class="te-hint">编码用于跨端引用，创建后不可修改。</p>

        <div v-else class="te-code-row">
          <span class="te-label">编码</span>
          <span class="te-code num">#{{ form.code }}</span>
        </div>

        <van-field
          v-model="form.name"
          label="名称"
          placeholder="话题在页面上显示的名字"
          :maxlength="TOPIC_NAME_MAX_LENGTH"
          show-word-limit
          :error-message="fieldErrors.name"
          @update:model-value="fieldErrors.name = ''"
        />
        <van-field
          v-model="form.description"
          label="说明"
          type="textarea"
          rows="3"
          autosize
          :maxlength="TOPIC_DESCRIPTION_MAX_LENGTH"
          placeholder="一句话说清这个话题收什么内容（选填）"
          :error-message="fieldErrors.description"
          @update:model-value="fieldErrors.description = ''"
        />

        <div class="te-block">
          <p class="te-label">封面</p>
          <van-uploader
            v-model="coverItems"
            :max-count="1"
            :after-read="afterRead"
            @removed="clearCover"
          />
          <p class="te-hint">
            {{ uploadingCover ? '封面上传中，传完再保存。' : '不选封面就落默认样式；移除封面会一并保存。' }}
          </p>
        </div>

        <p v-if="isEdit && !canEdit" class="te-note">这个话题由别人创建，只有创建人能修改。</p>

        <div v-if="!isEdit || canEdit" class="te-actions">
          <van-button round type="primary" block :loading="saving" @click="submit">保存</van-button>
        </div>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.te-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.te-body {
  padding: var(--h5-gap-sm) var(--h5-gap-md) var(--h5-gap-lg);
}

.te-block {
  padding: var(--h5-gap-md) 0 0;
}

.te-label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.te-code-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 44px;
  padding: var(--h5-gap-xs) 0;
}

.te-code {
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.te-hint {
  margin: var(--h5-gap-sm) 0 0;
  padding-left: var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.te-note {
  margin: var(--h5-gap-lg) 0 0;
  padding: var(--h5-gap-md);
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.te-actions {
  margin-top: var(--h5-gap-xl);
}
</style>
