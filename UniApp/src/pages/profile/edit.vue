<template>
  <view class="edit">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="暂时无法编辑资料"
      empty-hint="请稍后重试或重新登录"
      @retry="loadProfile"
    >
      <view class="card">
        <text class="card__title">头像</text>
        <view class="avatar">
          <image v-if="avatarPreview" class="avatar__img" :src="avatarPreview" mode="aspectFill" />
          <view v-else class="avatar__img avatar__img--fallback">
            <text class="avatar__letter">{{ avatarLetter }}</text>
          </view>
          <view class="avatar__field">
            <view class="avatar__action" :class="{ 'avatar__action--busy': uploading }" hover-class="hui-press" @tap="pickAvatar">
              <view class="hui-icon is-xs avatar__action-icon hui-icon--image" />
              <text>{{ uploading ? '上传中…' : '上传头像' }}</text>
            </view>
            <text class="avatar__tip">上传不生效时，直接填写图片地址也能保存。</text>
          </view>
        </view>
        <view class="field" :class="{ 'field--active': focused === 'avatar' }">
          <text class="field__label">图片地址</text>
          <input
            v-model="form.avatar"
            class="field__input"
            type="text"
            placeholder="也可直接填写图片地址"
            placeholder-class="field__placeholder"
            @focus="focused = 'avatar'"
            @blur="focused = ''"
          />
        </view>
      </view>

      <view class="card">
        <text class="card__title">资料</text>
        <view class="field" :class="{ 'field--active': focused === 'nickname' }">
          <text class="field__label">昵称</text>
          <input
            v-model="form.nickname"
            class="field__input"
            type="text"
            :maxlength="32"
            placeholder="社区里展示的名字"
            placeholder-class="field__placeholder"
            @focus="focused = 'nickname'"
            @blur="focused = ''"
          />
          <text class="field__counter">{{ form.nickname.length }}/32</text>
        </view>

        <view class="field field--area" :class="{ 'field--active': focused === 'bio' }">
          <text class="field__label">个人签名</text>
          <textarea
            v-model="form.bio"
            class="field__textarea"
            :maxlength="200"
            placeholder="一句话介绍自己"
            placeholder-class="field__placeholder"
            auto-height
            @focus="focused = 'bio'"
            @blur="focused = ''"
          />
          <text class="field__counter">{{ form.bio.length }}/200</text>
        </view>

        <picker mode="date" :value="form.birthday" :end="today" @change="onBirthdayChange">
          <view class="row" hover-class="hui-press">
            <text class="row__label">生日</text>
            <text class="row__value" :class="{ 'row__value--empty': !form.birthday }">{{ form.birthday || '未填写' }}</text>
            <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
          </view>
        </picker>
      </view>

      <view v-if="form.avatar" class="danger" hover-class="hui-press" @tap="form.avatar = ''">
        <text class="danger__text">清除当前头像</text>
      </view>

      <view class="edit__bar">
        <view
          class="edit__primary"
          :class="{ 'edit__primary--busy': submitting }"
          hover-class="hui-press-dark"
          @tap="save"
        >
          {{ submitting ? '保存中…' : '保存' }}
        </view>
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
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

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
  padding: $hui-spacing-sm $hui-gap-page-x calc(#{$hui-tap-height} + #{$hui-spacing-base} * 2);
  background: $hui-bg-color-page;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__title {
    display: block;
    padding-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-secondary;
  }
}

.field {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: $hui-tap-height;
  padding: $hui-spacing-sm 0;
  border-bottom: 2rpx solid $hui-border-color;

  &:last-child {
    border-bottom: none;
  }

  &--area {
    flex-direction: column;
    align-items: stretch;
  }

  &--active {
    border-bottom-color: $hui-color-primary;

    .field__label {
      color: $hui-color-primary-text;
    }
  }

  &__label {
    flex-shrink: 0;
    width: 160rpx;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__textarea {
    width: 100%;
    min-height: 120rpx;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    box-sizing: border-box;
  }

  &__counter {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-placeholder;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;
  padding: $hui-spacing-xs 0;
  border-radius: $hui-radius-sm;

  &__label {
    flex-shrink: 0;
    width: 160rpx;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__value {
    flex: 1;
    min-width: 0;
    text-align: right;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;

    &--empty {
      color: $hui-text-color-placeholder;
    }
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }
}

.avatar {
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm 0;
  border-bottom: 2rpx solid $hui-border-color;

  &__img {
    width: 128rpx;
    height: 128rpx;
    margin-right: $hui-spacing-base;
    background: $hui-bg-color-subtle;
    border-radius: 50%;
    flex-shrink: 0;

    &--fallback {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__letter {
    font-size: $hui-font-size-title;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-placeholder;
  }

  &__field {
    flex: 1;
    min-width: 0;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;

    &--busy {
      color: $hui-text-color-secondary;
      background: $hui-bg-color-subtle;
    }
  }

  &__action-icon {
    margin-right: $hui-spacing-xs;
  }

  &__tip {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.danger {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: $hui-tap-height;
  margin-bottom: $hui-spacing-sm;
  background: $hui-color-danger-light;
  border-radius: $hui-radius-lg;

  &__text {
    font-size: $hui-font-size-base;
    color: $hui-color-danger;
  }
}

.edit__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: $hui-spacing-base $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;
}

.edit__primary {
  display: flex;
  align-items: center;
  justify-content: center;
  height: $hui-tap-height;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-pill;

  &--busy {
    background: $hui-color-primary-dark;
  }
}
</style>
