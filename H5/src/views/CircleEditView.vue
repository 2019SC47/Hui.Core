<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast, type UploaderFileListItem } from 'vant';

import { createCircle, getCircle, updateCircle } from '@/api/modules/circle';
import * as storageApi from '@/api/modules/storage';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { CircleDto } from '@/types/circle';
import { circleAvatarUrl } from '@/utils/circle';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const circleId = typeof route.params.id === 'string' ? route.params.id : '';

const loading = ref(false);
const failed = ref(false);
const saving = ref(false);
const uploadingAvatar = ref(false);
const uploadingCover = ref(false);
const fieldErrors = reactive({ code: '', name: '' });
const avatarItems = ref<UploaderFileListItem[]>([]);
const coverItems = ref<UploaderFileListItem[]>([]);

const form = reactive({
  code: '',
  name: '',
  description: '',
  avatarFileId: '',
  coverFileId: '',
  visibility: 'public',
  joinPolicy: 'open',
});

const circle = ref<CircleDto | null>(null);
const isEdit = computed(() => circleId !== '');
/** Core 的更新授权口径是圈主/管理员；非管理人不给保存入口 */
const canEdit = computed(() => {
  if (!isEdit.value) {
    return true;
  }
  const role = circle.value?.myRole;
  return !!circle.value?.isMember && (role === 'owner' || role === 'admin');
});
const loaded = ref(false);

async function loadDetail() {
  loading.value = true;
  failed.value = false;
  try {
    const detail = await getCircle(circleId);
    circle.value = detail;
    form.code = detail.code;
    form.name = detail.name;
    form.description = detail.description ?? '';
    form.avatarFileId = detail.avatarFileId ?? '';
    form.coverFileId = detail.coverFileId ?? '';
    form.visibility = detail.visibility;
    form.joinPolicy = detail.joinPolicy;
    if (form.avatarFileId) {
      avatarItems.value = [{ url: circleAvatarUrl(form.avatarFileId), status: 'done', message: '' }];
    }
    if (form.coverFileId) {
      coverItems.value = [{ url: circleAvatarUrl(form.coverFileId), status: 'done', message: '' }];
    }
    loaded.value = true;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (circleId) {
    void loadDetail();
  }
});

/** 头像 / 封面都是展示用图片，走公开文件上传，各端 img 才能直接读 */
async function afterRead(item: UploaderFileListItem | UploaderFileListItem[], target: 'avatar' | 'cover') {
  const file = (Array.isArray(item) ? item : [item])[0];
  if (!file?.file) {
    return;
  }
  file.status = 'uploading';
  file.message = '上传中';
  if (target === 'avatar') {
    uploadingAvatar.value = true;
  } else {
    uploadingCover.value = true;
  }
  try {
    const result = await storageApi.uploadImage(file.file);
    file.status = 'done';
    file.message = '';
    file.url = result.contentUrl;
    if (target === 'avatar') {
      form.avatarFileId = result.id;
    } else {
      form.coverFileId = result.id;
    }
  } catch {
    file.status = 'failed';
    file.message = '上传失败';
  } finally {
    if (target === 'avatar') {
      uploadingAvatar.value = false;
    } else {
      uploadingCover.value = false;
    }
  }
}

function clearAvatar() {
  form.avatarFileId = '';
  avatarItems.value = [];
}

function clearCover() {
  form.coverFileId = '';
  coverItems.value = [];
}

/** 对齐 Core NormalizeCode：Trim + 小写 + ^[a-z0-9][a-z0-9_-]{2,63}$ */
function normalizeCode(code: string): string {
  const value = code.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,63}$/.test(value) ? value : '';
}

async function submit() {
  if (saving.value || uploadingAvatar.value || uploadingCover.value || !canEdit.value) {
    if (uploadingAvatar.value || uploadingCover.value) {
      showToast('图片还在上传，传完再保存');
    }
    return;
  }
  fieldErrors.code = '';
  fieldErrors.name = '';

  const normalizedCode = normalizeCode(form.code);
  if (!isEdit.value && !normalizedCode) {
    fieldErrors.code = '编码仅支持 3-64 位小写字母、数字、下划线和短横线';
    return;
  }
  if (!form.name.trim()) {
    fieldErrors.name = '请填写圈子名称';
    return;
  }

  saving.value = true;
  try {
    if (circleId) {
      // 更新整行覆盖：描述与图片不带就等于清掉
      await updateCircle(circleId, {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        avatarFileId: form.avatarFileId || undefined,
        coverFileId: form.coverFileId || undefined,
        visibility: form.visibility,
        joinPolicy: form.joinPolicy,
        expectedRevision: circle.value?.revision ?? 0,
      });
      showToast('圈子已保存');
      await router.replace({ name: 'circle-detail', params: { id: circleId } });
      return;
    }
    const id = await createCircle({
      code: normalizedCode,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      avatarFileId: form.avatarFileId || undefined,
      coverFileId: form.coverFileId || undefined,
      visibility: form.visibility,
      joinPolicy: form.joinPolicy,
    });
    showToast('圈子已创建');
    await router.replace({ name: 'circle-detail', params: { id } });
  } catch {
    // 编码重复、版本变化等由请求层给出服务端原文
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="ce-page">
    <van-nav-bar :title="isEdit ? '编辑圈子' : '创建圈子'" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading" :error="failed" :empty="false" empty-text="该圈子不存在或已被关闭" @retry="loadDetail">
      <div v-if="!isEdit || loaded" class="ce-body card">
        <van-field
          v-if="!isEdit"
          v-model="form.code"
          label="编码"
          placeholder="如 front-end，小写字母、数字、下划线或短横线"
          :maxlength="64"
          :error-message="fieldErrors.code"
          @update:model-value="fieldErrors.code = ''"
        />
        <p v-if="!isEdit" class="ce-hint">编码用于跨端引用，创建后不可修改。</p>

        <div v-else class="ce-code-row">
          <span class="ce-label">编码</span>
          <span class="ce-code num">{{ form.code }}</span>
        </div>

        <van-field
          v-model="form.name"
          label="名称"
          placeholder="圈子在页面上显示的名字"
          :maxlength="100"
          show-word-limit
          :readonly="!canEdit"
          :error-message="fieldErrors.name"
          @update:model-value="fieldErrors.name = ''"
        />
        <van-field
          v-model="form.description"
          label="说明"
          type="textarea"
          rows="3"
          autosize
          :maxlength="1000"
          :readonly="!canEdit"
          placeholder="一句话说清这个圈子聊什么（选填）"
        />

        <div class="ce-block">
          <p class="ce-label">可见性</p>
          <van-radio-group v-model="form.visibility" direction="horizontal" :disabled="!canEdit">
            <van-radio name="public">公开</van-radio>
            <van-radio name="unlisted">不公开列出</van-radio>
            <van-radio name="private">私有</van-radio>
          </van-radio-group>
          <p class="ce-hint">公开进公共列表；不公开列出只有链接可见；私有仅成员可见。</p>
        </div>

        <div class="ce-block">
          <p class="ce-label">加入方式</p>
          <van-radio-group v-model="form.joinPolicy" direction="horizontal" :disabled="!canEdit">
            <van-radio name="open">直接加入</van-radio>
            <van-radio name="application">需申请审核</van-radio>
            <van-radio name="invite">仅受邀</van-radio>
          </van-radio-group>
          <p class="ce-hint">需申请审核时，加入申请会送到圈主与管理员的成员管理里。</p>
        </div>

        <div class="ce-block">
          <p class="ce-label">头像</p>
          <van-uploader
            v-model="avatarItems"
            :max-count="1"
            :disabled="!canEdit"
            :after-read="(item) => afterRead(item, 'avatar')"
            @removed="clearAvatar"
          />
        </div>

        <div class="ce-block">
          <p class="ce-label">封面</p>
          <van-uploader
            v-model="coverItems"
            :max-count="1"
            :disabled="!canEdit"
            :after-read="(item) => afterRead(item, 'cover')"
            @removed="clearCover"
          />
          <p class="ce-hint">
            {{ uploadingAvatar || uploadingCover ? '图片上传中，传完再保存。' : '不选就落默认样式；移除会一并保存。' }}
          </p>
        </div>

        <p v-if="isEdit && !canEdit" class="ce-note">这个圈子由别人创建，只有圈主与管理员能修改。</p>

        <div v-if="!isEdit || canEdit" class="ce-actions">
          <van-button round type="primary" block :loading="saving" @click="submit">保存</van-button>
        </div>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.ce-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.ce-body {
  padding: var(--h5-gap-sm) var(--h5-gap-md) var(--h5-gap-lg);
}

.ce-block {
  padding: var(--h5-gap-md) 0 0;
}

.ce-label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.ce-code-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 44px;
  padding: var(--h5-gap-xs) 0;
}

.ce-code {
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.ce-hint {
  margin: var(--h5-gap-sm) 0 0;
  padding-left: var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.ce-note {
  margin: var(--h5-gap-lg) 0 0;
  padding: var(--h5-gap-md);
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.ce-actions {
  margin-top: var(--h5-gap-xl);
}
</style>
