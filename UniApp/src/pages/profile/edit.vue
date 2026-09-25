<template>
  <view class="edit">
    <state-block :state="state" :error-text="errorText" empty-text="暂时无法编辑资料" @retry="loadProfile">
      <view class="block">
        <text class="block__label">头像</text>
        <view class="avatar">
          <image v-if="avatarPreview" class="avatar__img" :src="avatarPreview" mode="aspectFill" />
          <view v-else class="avatar__img avatar__img--fallback">
            <text class="avatar__letter">{{ avatarLetter }}</text>
          </view>
          <view class="avatar__field">
            <view class="avatar__ops">
              <text class="avatar__action" :class="{ 'avatar__action--busy': uploading }" @tap="pickAvatar">
                {{ uploading ? '上传中...' : '上传头像' }}
              </text>
              <text v-if="form.avatar" class="avatar__clear" @tap="form.avatar = ''">清除</text>
            </view>
            <input
              v-model="form.avatar"
              class="avatar__input"
              type="text"
              placeholder="也可直接填写图片地址"
              placeholder-class="block__placeholder"
            />
            <text class="block__tip">上传需要 Core 配好 Storage:Ftp，未配置时上传会失败，可先手填地址。</text>
          </view>
        </view>
      </view>

      <view class="block">
        <text class="block__label">昵称</text>
        <input
          v-model="form.nickname"
          class="block__input"
          type="text"
          :maxlength="32"
          placeholder="社区里展示的名字"
          placeholder-class="block__placeholder"
        />
      </view>

      <view class="block">
        <text class="block__label">个人签名</text>
        <textarea
          v-model="form.bio"
          class="block__textarea"
          :maxlength="200"
          placeholder="一句话介绍自己"
          placeholder-class="block__placeholder"
          auto-height
        />
        <text class="block__counter">{{ form.bio.length }} / 200</text>
      </view>

      <view class="block">
        <picker mode="date" :value="form.birthday" :end="today" @change="onBirthdayChange">
          <view class="block__picker">
            <text class="block__label">生日</text>
            <text class="block__picker-value">{{ form.birthday || '未填写' }}</text>
            <text class="block__picker-arrow">›</text>
          </view>
        </picker>
      </view>

      <view class="edit__bar">
        <text class="edit__primary" :class="{ 'edit__primary--busy': submitting }" @tap="save">保存</text>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { getProfile, updateProfile, type UserProfile } from '@/api/user';
import { uploadImage } from '@/api/storage';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { navigateBack } from '@/utils/navigate';
import { toFileUrl } from '@/utils/format';
import { chooseImage } from '@/utils/upload';
import { toastError, showToast } from '@/utils/ui';

const users = useUsersStore();
const state = ref<'ready' | 'loading' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const submitting = ref(false);
const uploading = ref(false);
const loaded = ref<UserProfile | null>(null);

const form = reactive({
  nickname: '',
  avatar: '',
  bio: '',
  birthday: '',
});

// 服务端 PUT 会整体覆盖 sys_user_info，界面上没有的字段必须原值回填。
const untouched = reactive<{ name?: string; gender?: number; language?: string }>({});

const today = computed(() => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
});

const avatarPreview = computed(() => toFileUrl(form.avatar));
const avatarLetter = computed(() => (form.nickname || '我').slice(0, 1));

function toBirthdayValue(value?: string): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (part: number) => String(part).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function loadProfile(): Promise<void> {
  state.value = 'loading';

  try {
    const profile = await getProfile();
    loaded.value = profile;
    form.nickname = profile.nickname ?? '';
    form.avatar = profile.avatar ?? '';
    form.bio = profile.bio ?? '';
    form.birthday = toBirthdayValue(profile.birthday);
    untouched.name = profile.name;
    untouched.gender = profile.gender;
    untouched.language = profile.language;
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function onBirthdayChange(event: { detail: { value: string } }): void {
  form.birthday = event.detail.value;
}

async function pickAvatar(): Promise<void> {
  if (uploading.value) {
    return;
  }

  try {
    const [filePath] = await chooseImage(1);
    if (!filePath) {
      return;
    }

    uploading.value = true;
    const file = await uploadImage(filePath);
    form.avatar = file.contentUrl;
    showToast('头像已上传，保存后生效');
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploading.value = false;
  }
}

async function save(): Promise<void> {
  if (submitting.value) {
    return;
  }

  submitting.value = true;

  try {
    await updateProfile({
      name: untouched.name,
      gender: untouched.gender,
      language: untouched.language,
      nickname: form.nickname.trim() || undefined,
      avatar: form.avatar.trim() || undefined,
      bio: form.bio.trim() || undefined,
      // 服务端按 UTC 存储，生日只关心日期，补零点即可。
      birthday: form.birthday ? `${form.birthday}T00:00:00Z` : undefined,
    });

    showToast('已保存', 'success');
    if (loaded.value) {
      users.merge({
        id: loaded.value.userId,
        account: loaded.value.account,
        nickname: form.nickname.trim() || undefined,
        avatar: form.avatar.trim() || undefined,
      });
    }

    navigateBack();
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

onLoad(() => {
  if (!requireLogin()) {
    state.value = 'empty';
    return;
  }

  void loadProfile();
});
</script>

<style lang="scss" scoped>
.edit {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-spacing-base 200rpx;
  background: $hui-bg-color-page;
}

.block {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__label {
    display: block;
    margin-bottom: 12rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__input {
    height: 76rpx;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }

  &__textarea {
    width: 100%;
    min-height: 120rpx;
    padding: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: 1.6;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
    box-sizing: border-box;
  }

  &__counter {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    text-align: right;
    color: $hui-text-color-placeholder;
  }

  &__tip {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__picker {
    display: flex;
    align-items: center;
  }

  &__picker-value {
    flex: 1;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__picker-arrow {
    font-size: 40rpx;
    line-height: 1;
    color: $hui-text-color-placeholder;
  }
}

.avatar {
  display: flex;
  align-items: flex-start;

  &__img {
    width: 112rpx;
    height: 112rpx;
    margin-right: $hui-spacing-base;
    border-radius: 50%;
    background: $hui-bg-color-page;
    flex-shrink: 0;

    &--fallback {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__letter {
    font-size: 44rpx;
    color: $hui-text-color-placeholder;
  }

  &__field {
    flex: 1;
    min-width: 0;
  }

  &__ops {
    display: flex;
    align-items: center;
    margin-bottom: 12rpx;
  }

  &__action {
    padding: 10rpx 28rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;

    &--busy {
      opacity: 0.6;
    }
  }

  &__clear {
    margin-left: $hui-spacing-base;
    padding: 10rpx 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__input {
    height: 76rpx;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }
}

.edit__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx $hui-spacing-base;
  padding-bottom: calc(16rpx + #{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-top: 2rpx solid $hui-border-color;
}

.edit__primary {
  display: block;
  padding: 20rpx 0;
  font-size: $hui-font-size-base;
  text-align: center;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-sm;

  &--busy {
    opacity: 0.6;
  }
}
</style>
