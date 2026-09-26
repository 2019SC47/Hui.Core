<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showToast, type UploaderFileListItem } from 'vant';

import * as storageApi from '@/api/modules/storage';
import * as userApi from '@/api/modules/user';
import { useNavBack } from '@/composables/useNavBack';
import { useProfileStore } from '@/stores/profile';

const goBack = useNavBack();
const profileStore = useProfileStore();

const loading = ref(false);
const saving = ref(false);
const avatar = ref('');
const nickname = ref('');
const name = ref('');
/** null 表示未设置；Core 的 Range(1,2) 不接受 0，取消选择要下发 null 而不是 0 */
const gender = ref<number | null>(null);
const birthday = ref('');
const bio = ref('');
const language = ref('');
const dateOpen = ref(false);
const dateValue = ref<string[]>([]);
const avatarItems = ref<UploaderFileListItem[]>([]);

const genderOptions: { value: number | null; label: string }[] = [
  { value: 1, label: '男' },
  { value: 2, label: '女' },
  { value: null, label: '不设置' },
];

onMounted(async () => {
  loading.value = true;
  try {
    await profileStore.load(true);
    const profile = profileStore.profile;
    if (!profile) {
      return;
    }
    avatar.value = profile.avatar ?? '';
    nickname.value = profile.nickname ?? '';
    name.value = profile.name ?? '';
    gender.value = profile.gender === 1 || profile.gender === 2 ? profile.gender : null;
    birthday.value = profile.birthday?.slice(0, 10) ?? '';
    bio.value = profile.bio ?? '';
    language.value = profile.language ?? '';
    if (avatar.value) {
      avatarItems.value = [{ url: avatar.value, status: 'done', message: '' }];
    }
  } catch {
    showToast('资料读取失败，请稍后再试');
  } finally {
    loading.value = false;
  }
});

/** 头像走公开 Storage 文件，img 标签带不上 Authorization 头 */
async function afterRead(item: UploaderFileListItem | UploaderFileListItem[]) {
  const target = (Array.isArray(item) ? item : [item])[0];
  if (!target?.file) {
    return;
  }
  target.status = 'uploading';
  target.message = '上传中';
  try {
    const result = await storageApi.uploadImage(target.file);
    target.status = 'done';
    target.message = '';
    target.url = result.contentUrl;
    avatar.value = result.contentUrl;
  } catch {
    target.status = 'failed';
    target.message = '上传失败';
  }
}

function openDate() {
  const current = birthday.value.split('-');
  dateValue.value = current.length === 3 ? current : [];
  dateOpen.value = true;
}

function onDateConfirm({ selectedValues }: { selectedValues: string[] }) {
  birthday.value = selectedValues.join('-');
  dateOpen.value = false;
}

async function save() {
  if (!nickname.value.trim()) {
    showToast('昵称不能为空');
    return;
  }
  if (avatarItems.value.some((item) => item.status === 'uploading')) {
    showToast('头像还在上传');
    return;
  }
  saving.value = true;
  try {
    await userApi.updateProfile({
      nickname: nickname.value.trim(),
      name: name.value.trim(),
      avatar: avatar.value,
      gender: gender.value,
      birthday: birthday.value || null,
      bio: bio.value.trim(),
      language: language.value.trim(),
    });
    await profileStore.load(true).catch(() => undefined);
    showToast('已保存');
    goBack();
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="form-page">
    <van-nav-bar title="编辑资料" left-arrow fixed placeholder @click-left="goBack" />

    <div class="form-body">
      <div class="form-block">
        <p class="form-label">头像</p>
        <div class="form-avatar-row">
          <van-uploader v-model="avatarItems" :max-count="1" :after-read="afterRead" @removed="avatar = ''" />
          <span v-if="loading" class="form-hint">资料读取中…</span>
        </div>
      </div>

      <van-field v-model="nickname" label="昵称" placeholder="别人怎么称呼你" maxlength="100" />
      <van-field v-model="name" label="名字" placeholder="通讯录里的实名" maxlength="100" />
      <van-field label="性别">
        <template #input>
          <div class="form-gender">
            <button
              v-for="option in genderOptions"
              :key="option.label"
              type="button"
              class="chip form-gender-chip"
              :class="{ 'chip--accent': gender === option.value }"
              @click="gender = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </template>
      </van-field>
      <van-field
        :model-value="birthday"
        label="生日"
        placeholder="选择日期"
        readonly
        is-link
        @click="openDate"
      />
      <van-field
        v-model="bio"
        label="简介"
        type="textarea"
        rows="3"
        autosize
        placeholder="一句话介绍自己"
        maxlength="500"
        show-word-limit
      />
      <van-field v-model="language" label="语言" placeholder="如 zh-CN，留空用系统默认" maxlength="20" />

      <div class="form-actions">
        <van-button round block type="primary" :loading="saving" @click="save">保存</van-button>
      </div>
    </div>

    <van-popup v-model:show="dateOpen" position="bottom" round>
      <van-date-picker
        v-model="dateValue"
        title="生日"
        :min-date="new Date(1900, 0, 1)"
        :max-date="new Date()"
        @cancel="dateOpen = false"
        @confirm="onDateConfirm"
      />
    </van-popup>
  </div>
</template>

<style scoped>
.form-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.form-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.form-block {
  padding: var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.form-label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.form-avatar-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.form-hint {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.form-gender {
  display: flex;
  gap: var(--h5-gap-sm);
}

.form-gender-chip {
  min-height: 32px;
  padding: 3px 14px;
  border: 0;
  font-size: 13px;
  line-height: 20px;
}

.form-gender-chip:active {
  opacity: 0.7;
}

.form-actions {
  padding: var(--h5-gap-md);
}
</style>
