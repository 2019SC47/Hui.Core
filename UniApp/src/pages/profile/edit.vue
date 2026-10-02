<template>
  <view class="profile">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="暂时无法编辑资料"
      empty-hint="请稍后重试或重新登录"
      @retry="loadProfile"
    >
      <view v-if="profile" class="group">
        <view class="row" hover-class="hui-press" @tap="changeAvatar">
          <text class="row__label">头像</text>
          <view class="row__value">
            <text v-if="uploading" class="row__busy">上传中…</text>
            <image v-else-if="avatarPreview" class="row__avatar" :src="avatarPreview" mode="aspectFill" />
            <view v-else class="row__avatar row__avatar--fallback">
              <text class="row__letter">{{ avatarLetter }}</text>
            </view>
          </view>
          <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
        </view>

        <picker mode="date" :value="birthdayValue" :end="today" @change="onBirthdayChange">
          <view class="row" hover-class="hui-press">
            <text class="row__label">生日</text>
            <text class="row__value" :class="{ 'row__value--empty': !birthdayValue }">{{ birthdayValue || '未填写' }}</text>
            <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
          </view>
        </picker>

        <picker mode="selector" :range="genderOptions" :value="genderIndex" @change="onGenderChange">
          <view class="row" hover-class="hui-press">
            <text class="row__label">性别</text>
            <text class="row__value" :class="{ 'row__value--empty': !profile.gender }">{{ genderText }}</text>
            <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
          </view>
        </picker>
      </view>

      <view v-if="profile" class="group">
        <view class="row" hover-class="hui-press" @tap="openNickname">
          <text class="row__label">昵称</text>
          <text class="row__value" :class="{ 'row__value--empty': !profile.nickname }">{{ profile.nickname || '未填写' }}</text>
          <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
        </view>

        <view class="row" hover-class="hui-press" @tap="editName">
          <text class="row__label">用户名</text>
          <text class="row__value" :class="{ 'row__value--empty': !profile.name }">{{ profile.name || '未填写' }}</text>
          <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
        </view>

        <view class="row" hover-class="hui-press" @tap="openBio">
          <text class="row__label">个性签名</text>
          <text class="row__value hui-ellipsis" :class="{ 'row__value--empty': !profile.bio }">{{ profile.bio || '未填写' }}</text>
          <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
        </view>
      </view>

      <view v-if="profile && profile.avatar" class="danger" hover-class="hui-press" @tap="clearAvatar">
        <text class="danger__text">清除当前头像</text>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import {
  getProfile,
  patchProfile,
  PROFILE_LIMITS,
  USER_GENDER,
  USER_GENDER_TEXT,
  type UpdateProfileInput,
  type UserProfile,
} from '@/api/user';
import { uploadImage } from '@/api/storage';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toFileUrl } from '@/utils/format';
import { promptText, showConfirm, toastError, showToast } from '@/utils/ui';
import { chooseImage } from '@/utils/upload';

const users = useUsersStore();

const state = ref<'ready' | 'loading' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const profile = ref<UserProfile | null>(null);
/** 保存动作互斥：任一行提交中时拦住其它行，避免两次整体覆盖互相吞掉改动。 */
const busy = ref(false);
const uploading = ref(false);
const firstShow = ref(true);

const genderOptions = ['未填写', '男', '女'];
const genderValues: Array<number | undefined> = [undefined, USER_GENDER.male, USER_GENDER.female];

const avatarPreview = computed(() => toFileUrl(profile.value?.avatar));
const avatarLetter = computed(() => (profile.value?.nickname || profile.value?.account || '我').slice(0, 1));

const birthdayValue = computed(() => formatDateOnly(profile.value?.birthday));
const genderIndex = computed(() => genderValues.indexOf(profile.value?.gender));
const genderText = computed(() => (profile.value?.gender ? USER_GENDER_TEXT[profile.value.gender] ?? '未填写' : '未填写'));

const today = computed(() => formatDateOnly(new Date()));

function formatDateOnly(value?: string | Date): string {
  if (!value) {
    return '';
  }

  // 生日是日历日，Core 可能下发 yyyy-MM-dd，也可能带 T00:00:00[Z] 或 +08:00；取日期前缀才不会因时区退一天。
  if (typeof value === 'string') {
    const dateOnly = value.match(/^\d{4}-\d{2}-\d{2}/);

    if (dateOnly) {
      return dateOnly[0];
    }
  }

  const date = typeof value === 'string' ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (part: number) => String(part).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function loadProfile(): Promise<void> {
  state.value = 'loading';

  try {
    const data = await getProfile();
    profile.value = data;
    users.merge({ id: data.userId, account: data.account, nickname: data.nickname, avatar: data.avatar });
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

/** 行内即时保存：成功回填本地值并提示，失败保持原值。 */
async function save(patch: Partial<UpdateProfileInput>): Promise<boolean> {
  if (!profile.value || busy.value) {
    return false;
  }

  busy.value = true;

  try {
    await patchProfile(patch);
    Object.assign(profile.value, patch);
    users.merge({
      id: profile.value.userId,
      account: profile.value.account,
      nickname: profile.value.nickname,
      avatar: profile.value.avatar,
    });
    showToast('已保存', 'success');
    return true;
  } catch (error) {
    toastError(error, '保存失败');
    return false;
  } finally {
    busy.value = false;
  }
}

function changeAvatar(): void {
  if (busy.value || uploading.value) {
    return;
  }

  uni.showActionSheet({
    itemList: ['从相册选择', '填写图片地址'],
    success: (result) => (result.tapIndex === 0 ? void uploadAvatar() : void inputAvatarUrl()),
    fail: () => undefined,
  });
}

async function uploadAvatar(): Promise<void> {
  try {
    const [filePath] = await chooseImage(1);
    if (!filePath) {
      return;
    }

    uploading.value = true;
    const file = await uploadImage(filePath);
    await save({ avatar: file.contentUrl });
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploading.value = false;
  }
}

/** 上传通道不可用时的兜底：直接录入图片地址，与旧版编辑页能力一致。 */
async function inputAvatarUrl(): Promise<void> {
  const url = await promptText('填写图片地址', '支持图片直链');
  if (url === null) {
    return;
  }

  const avatar = url.trim();
  if (!avatar) {
    return;
  }

  await save({ avatar });
}

async function clearAvatar(): Promise<void> {
  if (busy.value || uploading.value) {
    return;
  }

  if (!(await showConfirm('头像清除后需要重新上传才能恢复。', '清除头像'))) {
    return;
  }

  await save({ avatar: undefined });
}

async function editName(): Promise<void> {
  if (busy.value) {
    return;
  }

  const input = await promptText('修改用户名', '请输入用户名');
  if (input === null) {
    return;
  }

  const name = input.trim();
  if (name.length > PROFILE_LIMITS.name) {
    showToast(`用户名最多 ${PROFILE_LIMITS.name} 个字`);
    return;
  }

  await save({ name: name || undefined });
}

function onBirthdayChange(event: { detail: { value: string } }): void {
  const date = event.detail.value;
  if (!date || date === birthdayValue.value) {
    return;
  }

  // 服务端按 UTC 存储，生日只关心日期，补零点即可。
  void save({ birthday: `${date}T00:00:00Z` });
}

function onGenderChange(event: { detail: { value: string } }): void {
  const index = Number(event.detail.value);
  if (Number.isNaN(index) || index === genderIndex.value) {
    return;
  }

  // 选项 0 表示未填写：服务端 Range(1,2) 不接受 0，只能不提交。
  void save({ gender: genderValues[index] });
}

function openNickname(): void {
  navigateTo('/pages/profile/nickname');
}

function openBio(): void {
  navigateTo('/pages/profile/bio');
}

/** 昵称、简介在子页保存后返回，每次显示都取回最新值；首次登录拦截后不再重复弹。 */
onShow(() => {
  if (firstShow.value) {
    firstShow.value = false;

    if (!requireLogin()) {
      state.value = 'empty';
      return;
    }
  }

  if (!currentUserId()) {
    return;
  }

  if (profile.value) {
    void loadProfileSilently();
    return;
  }

  void loadProfile();
});

/** 返回刷新不切 loading 态，避免整页闪一下。 */
async function loadProfileSilently(): Promise<void> {
  try {
    const data = await getProfile();
    profile.value = data;
  } catch {
    /* 已有数据可展示，刷新失败不打扰 */
  }
}
</script>

<style lang="scss" scoped>
.profile {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-lg;
  background: $hui-bg-color-page;
}

.group {
  margin-bottom: $hui-spacing-sm;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;
  padding: $hui-spacing-xs 0;
  border-bottom: $hui-hairline;

  &:last-child,
  .group > picker:last-child & {
    border-bottom: none;
  }

  &__label {
    flex-shrink: 0;
    width: 200rpx;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;

    &--empty {
      color: $hui-text-color-placeholder;
    }
  }

  &__busy {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__avatar {
    width: 88rpx;
    height: 88rpx;
    background: $hui-bg-color-subtle;
    border-radius: 50%;

    &--fallback {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__letter {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-placeholder;
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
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
</style>
