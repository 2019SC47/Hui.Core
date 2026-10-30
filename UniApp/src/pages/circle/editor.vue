<template>
  <view class="page">
    <view class="form">
      <view v-if="!isEdit" class="field">
        <text class="field__label">编码</text>
        <input
          v-model="form.code"
          class="field__input"
          :maxlength="64"
          placeholder="如 front-end，小写字母、数字、下划线或短横线"
          placeholder-class="field__placeholder"
        />
        <text class="field__hint">编码用于跨端引用，创建后不可修改。</text>
        <text v-if="codeError" class="field__error">{{ codeError }}</text>
      </view>
      <view v-else class="field">
        <text class="field__label">编码</text>
        <text class="field__code">{{ form.code }}</text>
      </view>

      <view class="field">
        <text class="field__label">名称</text>
        <input
          v-model="form.name"
          class="field__input"
          :maxlength="100"
          placeholder="圈子在页面上显示的名字"
          placeholder-class="field__placeholder"
        />
        <text v-if="nameError" class="field__error">{{ nameError }}</text>
      </view>

      <view class="field">
        <text class="field__label">说明</text>
        <textarea
          v-model="form.description"
          class="field__textarea"
          :maxlength="1000"
          placeholder="一句话说清这个圈子聊什么（选填）"
          placeholder-class="field__placeholder"
          auto-height
        />
      </view>

      <view class="field">
        <text class="field__label">可见性</text>
        <view class="choices">
          <view
            v-for="(text, key) in CIRCLE_VISIBILITY_TEXT"
            :key="key"
            class="choice"
            :class="{ 'choice--on': form.visibility === key }"
            hover-class="hui-press"
            @tap="form.visibility = key"
          >
            {{ text }}
          </view>
        </view>
        <text class="field__hint">公开进公共列表；不公开列出只有链接可见；私有仅成员可见。</text>
      </view>

      <view class="field">
        <text class="field__label">加入方式</text>
        <view class="choices">
          <view
            v-for="(text, key) in CIRCLE_JOIN_POLICY_TEXT"
            :key="key"
            class="choice"
            :class="{ 'choice--on': form.joinPolicy === key }"
            hover-class="hui-press"
            @tap="form.joinPolicy = key"
          >
            {{ text }}
          </view>
        </view>
        <text class="field__hint">需申请审核时，加入申请会送到圈主与管理员的成员管理里。</text>
      </view>

      <view class="field">
        <text class="field__label">头像</text>
        <image v-if="avatarUrl" class="upload__preview--round" :src="avatarUrl" mode="aspectFill" @tap="chooseAvatar" />
        <view v-else class="upload__slot upload__slot--round" hover-class="hui-press" @tap="chooseAvatar">
          <view class="hui-icon is-md hui-icon--plus" />
          <text class="upload__hint">上传头像</text>
        </view>
      </view>

      <view class="field">
        <text class="field__label">封面</text>
        <image v-if="coverUrl" class="upload__preview" :src="coverUrl" mode="aspectFill" @tap="chooseCover" />
        <view v-else class="upload__slot" hover-class="hui-press" @tap="chooseCover">
          <view class="hui-icon is-md hui-icon--plus" />
          <text class="upload__hint">上传封面</text>
        </view>
        <text class="field__hint">{{ uploading ? '图片上传中，传完再保存。' : '不选就落默认样式；更换/移除会一并保存。' }}</text>
      </view>

      <view class="save" hover-class="hui-press" @tap="submit">
        {{ saving ? '保存中…' : '保存' }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createCircle, getCircle, updateCircle, type SaveCircleInput } from '@/api/circle';
import { uploadPublicFile } from '@/api/storage';
import { CIRCLE_JOIN_POLICY_TEXT, CIRCLE_VISIBILITY_TEXT, circleCoverUrl } from '@/utils/circle';
import { toastError } from '@/utils/ui';

const circleId = ref('');
const isEdit = computed(() => circleId.value !== '');

const avatarUrl = computed(() => circleCoverUrl(form.value.avatarFileId));
const coverUrl = computed(() => circleCoverUrl(form.value.coverFileId));

const loading = ref(false);
const saving = ref(false);
const uploading = ref(false);
const codeError = ref('');
const nameError = ref('');
const loaded = ref(false);
const revision = ref(0);
const myRole = ref('');

const form = ref({
  code: '',
  name: '',
  description: '',
  avatarFileId: '',
  coverFileId: '',
  visibility: 'public',
  joinPolicy: 'open',
});

/** 对齐 Core NormalizeCode：Trim + 小写 + ^[a-z0-9][a-z0-9_-]{2,63}$ */
function normalizeCode(code: string): string {
  const value = code.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,63}$/.test(value) ? value : '';
}

onLoad((options) => {
  circleId.value = String(options?.id || '');
  if (!circleId.value) {
    return;
  }
  loading.value = true;
  getCircle(circleId.value)
    .then((detail) => {
      form.value = {
        code: detail.code,
        name: detail.name,
        description: detail.description ?? '',
        avatarFileId: detail.avatarFileId ?? '',
        coverFileId: detail.coverFileId ?? '',
        visibility: detail.visibility,
        joinPolicy: detail.joinPolicy,
      };
      revision.value = detail.revision;
      myRole.value = detail.myRole ?? '';
      loaded.value = true;
    })
    .catch(() => {
      uni.showToast({ title: '该圈子不存在或已被关闭', icon: 'none' });
      setTimeout(() => navigateBack(), 900);
    })
    .finally(() => {
      loading.value = false;
    });
});

function chooseImage(): Promise<string | null> {
  return new Promise((resolve) => {
    uni.chooseImage({
      count: 1,
      success: (res) => resolve(res.tempFilePaths[0] ?? null),
      fail: () => resolve(null),
    });
  });
}

/** 头像与封面都是展示用图片，走公开文件上传，各端 image 才能直接读 */
async function pickAndUpload(target: 'avatar' | 'cover'): Promise<void> {
  if (uploading.value) {
    return;
  }
  const filePath = await chooseImage();
  if (!filePath) {
    return;
  }
  uploading.value = true;
  uni.showLoading({ title: '上传中' });
  let failure: unknown = null;
  try {
    const file = await uploadPublicFile(filePath);
    if (target === 'avatar') {
      form.value.avatarFileId = file.id;
    } else {
      form.value.coverFileId = file.id;
    }
  } catch (error) {
    failure = error;
  } finally {
    uni.hideLoading();
    uploading.value = false;
  }
  if (failure) {
    toastError(failure, '图片上传失败，请重试');
  }
}

function chooseAvatar(): void {
  void pickAndUpload('avatar');
}

function chooseCover(): void {
  void pickAndUpload('cover');
}

async function submit(): Promise<void> {
  if (saving.value || uploading.value) {
    uni.showToast({ title: '图片还在上传，传完再保存', icon: 'none' });
    return;
  }
  codeError.value = '';
  nameError.value = '';

  const normalizedCode = normalizeCode(form.value.code);
  if (!isEdit.value && !normalizedCode) {
    codeError.value = '编码仅支持 3-64 位小写字母、数字、下划线和短横线';
    return;
  }
  if (!form.value.name.trim()) {
    nameError.value = '请填写圈子名称';
    return;
  }

  saving.value = true;
  uni.showLoading({ title: '保存中' });
  let failure: unknown = null;
  try {
    const input: SaveCircleInput = {
      name: form.value.name.trim(),
      description: form.value.description.trim() || undefined,
      avatarFileId: form.value.avatarFileId || undefined,
      coverFileId: form.value.coverFileId || undefined,
      visibility: form.value.visibility,
      joinPolicy: form.value.joinPolicy,
    };
    if (isEdit.value) {
      await updateCircle(circleId.value, { ...input, expectedRevision: revision.value });
      uni.showToast({ title: '圈子已保存', icon: 'none' });
      setTimeout(() => navigateBack(), 600);
      return;
    }
    const id = await createCircle({ ...input, code: normalizedCode });
    uni.showToast({ title: '圈子已创建', icon: 'none' });
    setTimeout(() => {
      uni.redirectTo({ url: `/pages/circle/detail?id=${id}` });
    }, 600);
  } catch (error) {
    failure = error;
  } finally {
    uni.hideLoading();
    saving.value = false;
  }
  if (failure) {
    toastError(failure, '保存失败，请稍后重试');
  }
}

function navigateBack(): void {
  uni.navigateBack();
}
</script>
