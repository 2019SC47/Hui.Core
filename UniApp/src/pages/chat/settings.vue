<template>
  <view class="setting">
    <state-block :state="state" :error-text="errorText" @retry="load">
      <view class="setting__head">
        <view class="setting__avatar">{{ initial }}</view>
        <text class="setting__name hui-ellipsis">{{ displayName }}</text>
        <text class="setting__desc">{{ describe }}</text>
      </view>

      <view class="group">
        <text class="group__title">聊天会话</text>
        <view class="group__card">
          <view class="row hui-row-line">
            <view class="row__main">
              <text class="row__title">设为置顶</text>
              <text class="row__desc">置顶会话排在消息列表最前</text>
            </view>
            <!-- switch 的 color 是组件属性，拿不到 SCSS 令牌，只能重复写一次强调色字面量 -->
            <switch :checked="top" :disabled="saving" color="#fb7299" @change="onTopChange" />
          </view>
          <view class="row hui-row-line">
            <view class="row__main">
              <text class="row__title">消息免打扰</text>
              <text class="row__desc">新消息不再提示声音与角标</text>
            </view>
            <switch :checked="muted" :disabled="saving" color="#fb7299" @change="onMutedChange" />
          </view>
        </view>
      </view>

      <view v-if="canEditGroup" class="group">
        <text class="group__title">群信息</text>
        <view class="group__card">
          <view class="row hui-row-line" hover-class="hui-press" @tap="onEditAvatar">
            <view class="row__main">
              <text class="row__title">群头像</text>
              <text class="row__desc">点击从相册选择新头像</text>
            </view>
            <image v-if="groupAvatar" class="row__avatar" :src="groupAvatar" mode="aspectFill" />
            <view v-else class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
          </view>
          <view class="row hui-row-line" hover-class="hui-press" @tap="onEditName">
            <view class="row__main">
              <text class="row__title">群名称</text>
              <text class="row__desc">{{ displayName || '未命名群聊' }} · 最多 100 字</text>
            </view>
            <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>

      <view class="group">
        <view class="group__card">
          <view class="row hui-row-line" hover-class="hui-press" @tap="onHide">
            <view class="row__main">
              <text class="row__title row__title--danger">隐藏会话</text>
              <text class="row__desc">从当前账号的会话列表移除，不退群，收到新消息会重新出现</text>
            </view>
            <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  CHAT_SESSION_TYPE,
  getSettings,
  hideSession,
  listSessions,
  updateGroupProfile,
  updateSettings,
  type ChatSession,
} from '@/api/chat';
import { uploadImage } from '@/api/storage';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { validateGroupProfile } from '@/utils/chat-message';
import { toFileUrl } from '@/utils/format';
import { chooseImage } from '@/utils/upload';
import { promptText, showConfirm, showToast, toastError } from '@/utils/ui';

const sessionId = ref('');
/** 列表页带过来的展示名，会话拉不到时兜底。 */
const fallbackName = ref('');
const session = ref<ChatSession | null>(null);
const top = ref(false);
const muted = ref(false);
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
/** 两个开关共用一次提交，同一时间只允许一个在写。 */
const saving = ref(false);

const isGroup = computed(() => session.value && session.value.type !== 'private');
const displayName = computed(() => session.value?.name || fallbackName.value || (isGroup.value ? '群聊' : '私聊'));
const initial = computed(() => displayName.value.slice(0, 1));

/** 服务端只对 type=group 开放改名改头像，且仅群主可操作；本端没有转移所有者入口。 */
const canEditGroup = computed(
  () => session.value?.type === CHAT_SESSION_TYPE.group && Boolean(session.value?.ownerId) && session.value?.ownerId === currentUserId()
);
const groupAvatar = computed(() => toFileUrl(session.value?.avatar));
const describe = computed(() => {
  if (!session.value) {
    return '会话设置';
  }

  return isGroup.value
    ? `${session.value.memberCount} 名成员 · ${session.value.onlineCount} 人在线`
    : session.value.description || '私聊会话';
});

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    // 会话列表是裸数组且服务端已按置顶倒序，这里只为取回名称与类型，不再排序
    const [sessions, settings] = await Promise.all([listSessions(), getSettings(sessionId.value)]);
    session.value = sessions.find((item) => item.id === sessionId.value) ?? null;
    top.value = settings.isTop;
    muted.value = settings.isMuted;
    if (session.value) {
      uni.setNavigationBarTitle({ title: isGroup.value ? '群聊设置' : '聊天设置' });
    }
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function save(next: { isTop: boolean; isMuted: boolean }): Promise<void> {
  if (saving.value) {
    return;
  }

  const previous = { isTop: top.value, isMuted: muted.value };
  top.value = next.isTop;
  muted.value = next.isMuted;
  saving.value = true;
  try {
    await updateSettings(sessionId.value, next);
  } catch (error) {
    // 保存失败开关退回原值，提示走统一错误文案
    top.value = previous.isTop;
    muted.value = previous.isMuted;
    toastError(error, '设置保存失败');
  } finally {
    saving.value = false;
  }
}

/** uni 的类型声明覆盖不到 switch 的 change 事件，只能从 Event 上取 detail。 */
function onTopChange(event: Event): void {
  const switchEvent = event as unknown as { detail: { value: boolean } };
  void save({ isTop: switchEvent.detail.value, isMuted: muted.value });
}

function onMutedChange(event: Event): void {
  const switchEvent = event as unknown as { detail: { value: boolean } };
  void save({ isTop: top.value, isMuted: switchEvent.detail.value });
}

async function onHide(): Promise<void> {
  if (saving.value) {
    return;
  }

  const confirmed = await showConfirm(
    '仅从当前账号的会话列表移除，聊天记录仍保留，对方发来新消息时会重新出现。',
    '隐藏会话'
  );
  if (!confirmed) {
    return;
  }

  saving.value = true;
  try {
    await hideSession(sessionId.value);
    showToast('已隐藏会话', 'success');
    uni.navigateBack();
  } catch (error) {
    toastError(error, '隐藏失败');
  } finally {
    saving.value = false;
  }
}

/** 群名 / 群头像整对提交：服务端用整行覆盖，avatar 传空即清空，所以改名要带上当前头像。 */
async function saveGroupProfile(name: string, avatar?: string): Promise<void> {
  if (saving.value) {
    return;
  }

  saving.value = true;
  try {
    await updateGroupProfile(sessionId.value, name, avatar);
    if (session.value) {
      session.value.name = name;
      session.value.avatar = avatar;
    }
    showToast('保存成功', 'success');
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    saving.value = false;
  }
}

async function onEditName(): Promise<void> {
  if (saving.value) {
    return;
  }

  const input = await promptText('群名称', '请输入群名称', session.value?.name ?? '');
  if (input === null) {
    return;
  }

  const name = input.trim();
  const error = validateGroupProfile(name, session.value?.avatar);
  if (error) {
    showToast(error);
    return;
  }

  await saveGroupProfile(name, session.value?.avatar);
}

async function onEditAvatar(): Promise<void> {
  if (saving.value) {
    return;
  }

  try {
    const [path] = await chooseImage(1);
    if (!path) {
      return;
    }
    // 群头像要能被所有成员直接展示，走公开上传；私有地址其他成员打不开。
    const file = await uploadImage(path);
    const name = (session.value?.name ?? '').trim();
    const error = validateGroupProfile(name, file.contentUrl);
    if (error) {
      showToast(error);
      return;
    }
    await saveGroupProfile(name, file.contentUrl);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? '');
    if (!/cancel|取消|未选择/i.test(message)) {
      toastError(error, '头像更新失败');
    }
  }
}

onLoad((query) => {
  if (!requireLogin()) {
    return;
  }

  sessionId.value = query?.sessionId ?? '';
  fallbackName.value = query?.name ? decodeURIComponent(query.name) : '';
  if (!sessionId.value) {
    errorText.value = '会话不存在';
    state.value = 'error';
    return;
  }

  void load();
});
</script>

<style lang="scss" scoped>
.setting {
  min-height: 100vh;
  padding: $hui-spacing-base $hui-gap-page-x $hui-spacing-xl;
  background: $hui-bg-color-page;

  &__head {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: $hui-spacing-lg 0 $hui-spacing-md;
  }

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 112rpx;
    height: 112rpx;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: 50%;
  }

  &__name {
    max-width: 100%;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__desc {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.group {
  margin-top: $hui-spacing-base;

  &__title {
    display: block;
    margin: 0 $hui-spacing-sm $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__card {
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
    overflow: hidden;
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-sm $hui-spacing-base;

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__title {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;

    &--danger {
      color: $hui-color-danger;
      font-weight: $hui-font-weight-regular;
    }
  }

  &__desc {
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-placeholder;
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__avatar {
    flex-shrink: 0;
    width: 72rpx;
    height: 72rpx;
    margin-left: $hui-spacing-xs;
    background: $hui-color-primary-light;
    border-radius: 50%;
  }
}
</style>
