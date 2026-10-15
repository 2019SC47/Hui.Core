<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as chatApi from '@/api/modules/chat';
import * as storageApi from '@/api/modules/storage';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useAuthStore } from '@/stores/auth';
import type { ChatAiModel, ChatAiState, ChatSessionDto } from '@/types/chat';
import {
  GROUP_NAME_MAX,
  GROUP_NICKNAME_MAX,
  canEditGroupInfo,
  canLeaveSession,
  groupInfoError,
  groupNicknameError,
} from '@/utils/chat';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();

const sessionId = computed(() => String(route.params.sessionId || ''));
const session = ref<ChatSessionDto | null>(null);
const top = ref(false);
const muted = ref(false);
const loading = ref(true);
const failed = ref(false);
/** 两个开关共用一次提交，同一时间只允许一个在写 */
const saving = ref(false);

const groupName = ref('');
const groupAvatar = ref('');
const nameError = ref('');
const savingInfo = ref(false);
const avatarBusy = ref(false);
const avatarInput = ref<HTMLInputElement | null>(null);

const myNickname = ref('');
const nicknameError = ref('');
const savingNickname = ref(false);
const leaving = ref(false);

/** 私聊内 AI 自动回复：只有对面是已启用的 AI 账号时才出现模型切换 */
const aiState = ref<ChatAiState | null>(null);
const aiModelSaving = ref(false);
const modelSheet = ref(false);
const MODEL_LABELS: Record<string, string> = { 'general.fast': '快速', 'general.smart': '智能' };

function modelLabel(code?: string | null): string {
  if (!code) return '未设置';
  const label = MODEL_LABELS[code];
  return label ? `${label}（${code}）` : code;
}

/** 只有 available 明确为 true 才算可切换，null 与 false 都当不可用并带上原因 */
function modelSubname(model: ChatAiModel): string {
  const head = [MODEL_LABELS[model.code] || model.code, model.remoteModel].filter(Boolean).join(' · ');
  return model.available === true ? head : `${head} · ${model.reason || '暂不可用'}`;
}

const showAiSection = computed(() => !!aiState.value?.isAi);
const aiModelActions = computed(() =>
  (aiState.value?.models ?? []).map((model) => ({
    name: model.code,
    subname: modelSubname(model),
    disabled: model.available !== true,
  })),
);
const canPickModel = computed(() => aiModelActions.value.some((item) => !item.disabled));

const isGroup = computed(() => session.value?.type !== 'private');
/** 群内昵称与退群只对非私聊的真实会话有意义；session 未加载或缺 type 时不能误显示 */
const isSessionGroup = computed(() => !!session.value && session.value.type !== 'private');
const title = computed(() => (isGroup.value ? '群聊设置' : '聊天设置'));
const displayName = computed(() => session.value?.name || (isGroup.value ? '群聊' : '私聊'));
const initial = computed(() => displayName.value.slice(0, 1));
/** 只有群主能改群资料；判定口径与 Core UpdateGroupAsync 一致，服务端仍是最终防线 */
const canEditGroup = computed(() => canEditGroupInfo(session.value, auth.userId));
/** 群主没有退群入口：Core 要求先转移所有者，而转移所有者的端点并不存在 */
const canLeave = computed(() => canLeaveSession(session.value, auth.userId));

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const [sessions, settings, ai] = await Promise.all([
      chatApi.getSessions(),
      chatApi.getSettings(sessionId.value),
      // AI 状态只是增强信息，取不到按「无 AI」处理，不能因此把整个设置页判为失败
      chatApi.getAiState(sessionId.value).catch(() => null),
    ]);
    session.value = sessions.find((item) => item.id === sessionId.value) ?? null;
    top.value = settings.isTop;
    muted.value = settings.isMuted;
    aiState.value = ai;
    groupName.value = session.value?.name || '';
    groupAvatar.value = session.value?.avatar || '';
    if (isSessionGroup.value) {
      const members = await chatApi.getMembers(sessionId.value).catch(() => []);
      myNickname.value = members.find((member) => member.userId === auth.userId)?.nickname || '';
    }
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function save(next: { isTop: boolean; isMuted: boolean }) {
  if (saving.value) {
    return;
  }
  const previous = { isTop: top.value, isMuted: muted.value };
  top.value = next.isTop;
  muted.value = next.isMuted;
  saving.value = true;
  try {
    await chatApi.updateSettings(sessionId.value, next);
  } catch {
    // 失败提示由 http 拦截器统一 toast，开关退回原值
    top.value = previous.isTop;
    muted.value = previous.isMuted;
  } finally {
    saving.value = false;
  }
}

async function onPickAvatar(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || avatarBusy.value) return;
  avatarBusy.value = true;
  try {
    // 群头像在各端都是 img 直读，必须走公开条目；语音/聊天附件才用私有上传
    const uploaded = await storageApi.uploadImage(file);
    groupAvatar.value = uploaded.contentUrl;
    nameError.value = '';
  } catch {
    // 失败提示由 http 拦截器统一 toast
  } finally {
    avatarBusy.value = false;
  }
}

/** Core 固定同时写 Name 与 Avatar 两列，这里始终成对提交当前编辑值，避免把未改动的一项清掉 */
async function saveGroupInfo() {
  if (savingInfo.value) return;
  const error = groupInfoError(groupName.value, groupAvatar.value);
  if (error) {
    nameError.value = error;
    return;
  }
  nameError.value = '';
  savingInfo.value = true;
  try {
    const name = groupName.value.trim();
    const avatar = groupAvatar.value.trim();
    await chatApi.updateGroup(sessionId.value, { name, avatar: avatar || undefined });
    if (session.value) {
      session.value = { ...session.value, name, avatar: avatar || null };
    }
    showToast('保存成功');
  } catch {
    // 非群主 / 非群聊等拒绝文案由服务端给出并经拦截器 toast
  } finally {
    savingInfo.value = false;
  }
}

async function onHide() {
  try {
    await showConfirmDialog({
      title: '隐藏会话',
      message: '仅从当前账号的会话列表移除，对方发来新消息时会重新出现。',
      confirmButtonText: '隐藏',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  saving.value = true;
  try {
    await chatApi.hideSession(sessionId.value);
    showToast('已隐藏会话');
    await router.replace({ name: 'chat' });
  } finally {
    saving.value = false;
  }
}

/** 空串按 Core 的语义是清除群昵称（服务端把空白归一成 null），不是「不修改」 */
async function saveNickname() {
  if (savingNickname.value) return;
  const error = groupNicknameError(myNickname.value);
  if (error) {
    nicknameError.value = error;
    return;
  }
  nicknameError.value = '';
  savingNickname.value = true;
  const nickname = myNickname.value.trim();
  const saved = await chatApi.updateMyNickname(sessionId.value, nickname).then(() => true, () => false);
  savingNickname.value = false;
  if (!saved) return;
  showToast(nickname ? '群昵称已保存' : '已清除群昵称');
}

/** 切换自动回复模型：只提交可选项，服务端只接受 general.fast / general.smart 两个码 */
async function onPickModel(code: string) {
  if (aiModelSaving.value) return;
  modelSheet.value = false;
  if (code === aiState.value?.modelCode) return;
  aiModelSaving.value = true;
  try {
    await chatApi.setAiModel(sessionId.value, code);
    // 端点只回 data=null，本地回填即可；入参已被服务端正则限死，不需要再拉一次状态确认
    if (aiState.value) aiState.value = { ...aiState.value, modelCode: code };
    showToast('已切换模型');
  } catch {
    // 拒绝原因由 http 拦截器 toast
  } finally {
    aiModelSaving.value = false;
  }
}

async function onLeave() {
  if (leaving.value) return;
  try {
    await showConfirmDialog({
      title: '退出群聊',
      message: '退出后不再收到该群消息，也看不到历史消息，需要群主重新邀请才能回来。',
      confirmButtonText: '退出群聊',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  leaving.value = true;
  const left = await chatApi.leaveSession(sessionId.value).then(() => true, () => false);
  leaving.value = false;
  if (!left) return;
  showToast('已退出群聊');
  // 会话列表页未做缓存，换路由后 ChatView 重新挂载并重新拉取，不需要本地摘除
  await router.replace({ name: 'chat' });
}
</script>

<template>
  <div class="setting-page">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading" :error="failed" :empty="false" @retry="load" empty-text="会话信息不存在">
      <header class="sheet setting-head">
        <van-image
          v-if="session?.avatar"
          class="avatar-ring"
          round
          width="56"
          height="56"
          :src="session.avatar"
          fit="cover"
        />
        <span v-else class="avatar-fb avatar-ring setting-avatar-fallback">{{ initial }}</span>
        <h1 class="setting-name">{{ displayName }}</h1>
        <p class="setting-desc">
          {{
            isGroup
              ? `${session?.memberCount ?? 0} 名成员 · ${session?.onlineCount ?? 0} 人在线`
              : session?.description || '私聊会话'
          }}
        </p>
      </header>

      <main class="setting-body">
        <input ref="avatarInput" hidden type="file" accept="image/*" @change="onPickAvatar" />

        <template v-if="canEditGroup">
          <h2 class="section-head">群信息</h2>
          <div class="row-list">
            <button type="button" class="row" :disabled="avatarBusy" @click="avatarInput?.click()">
              <div class="row__main">
                <p class="row__title">群头像</p>
                <p class="row__desc">{{ avatarBusy ? '上传中…' : '点击上传新头像，建议正方形图片' }}</p>
              </div>
              <van-image v-if="groupAvatar" round width="36" height="36" fit="cover" :src="groupAvatar" />
              <span v-else class="avatar-fb group-avatar-fb">{{ initial }}</span>
              <van-icon name="arrow" class="row-arrow" />
            </button>
            <div class="row row--stack">
              <div class="row__main">
                <p class="row__title">群名称</p>
                <van-field
                  v-model="groupName"
                  :maxlength="GROUP_NAME_MAX"
                  placeholder="请输入群名称"
                  :error-message="nameError"
                  class="group-name-field"
                  @update:model-value="nameError = ''"
                />
              </div>
            </div>
          </div>
          <van-button
            block
            round
            type="primary"
            class="group-save"
            :loading="savingInfo"
            :disabled="avatarBusy"
            @click="saveGroupInfo"
          >
            保存群信息
          </van-button>
        </template>

        <template v-if="isSessionGroup">
          <h2 class="section-head">群内设置</h2>
          <div class="row-list">
            <div class="row row--stack">
              <div class="row__main">
                <p class="row__title">我的群昵称</p>
                <p class="row__desc">只在本群显示，留空保存即恢复为账号名</p>
                <van-field
                  v-model="myNickname"
                  :maxlength="GROUP_NICKNAME_MAX"
                  placeholder="请输入群昵称"
                  :error-message="nicknameError"
                  class="group-name-field"
                  @update:model-value="nicknameError = ''"
                />
              </div>
            </div>
          </div>
          <van-button
            block
            round
            type="primary"
            class="group-save"
            :loading="savingNickname"
            @click="saveNickname"
          >
            保存群昵称
          </van-button>
        </template>

        <template v-if="showAiSection">
          <h2 class="section-head">AI 自动回复</h2>
          <div class="row-list">
            <button
              type="button"
              class="row"
              :disabled="aiModelSaving || !canPickModel"
              @click="modelSheet = true"
            >
              <div class="row__main">
                <p class="row__title">回复模型</p>
                <p class="row__desc">
                  {{ canPickModel ? '对方（AI）回复你时优先使用的模型' : '当前没有可用模型，无法切换' }}
                </p>
              </div>
              <span class="row-value">{{ modelLabel(aiState?.modelCode) }}</span>
              <van-icon name="arrow" class="row-arrow" />
            </button>
          </div>
        </template>

        <h2 class="section-head">聊天会话</h2>
        <div class="row-list">
          <div class="row">
            <div class="row__main">
              <p class="row__title">设为置顶</p>
              <p class="row__desc">置顶会话排在消息列表最前</p>
            </div>
            <van-switch
              :model-value="top"
              size="20"
              :loading="saving"
              @update:model-value="save({ isTop: $event, isMuted: muted })"
            />
          </div>
          <div class="row">
            <div class="row__main">
              <p class="row__title">消息免打扰</p>
              <p class="row__desc">新消息不再提示声音与角标</p>
            </div>
            <van-switch
              :model-value="muted"
              size="20"
              :loading="saving"
              @update:model-value="save({ isTop: top, isMuted: $event })"
            />
          </div>
        </div>

        <div class="row-list setting-next">
          <button type="button" class="row setting-danger" :disabled="saving" @click="onHide">
            <div class="row__main">
              <p class="row__title">隐藏会话</p>
              <p class="row__desc">从当前账号的会话列表移除，不退群</p>
            </div>
            <van-icon name="arrow" class="row-arrow" />
          </button>
          <button v-if="canLeave" type="button" class="row setting-danger" :disabled="leaving" @click="onLeave">
            <div class="row__main">
              <p class="row__title">退出群聊</p>
              <p class="row__desc">移出成员关系，需群主重新邀请才能回来</p>
            </div>
            <van-icon name="arrow" class="row-arrow" />
          </button>
        </div>
      </main>
    </StateBlock>

    <van-action-sheet
      v-model:show="modelSheet"
      title="选择回复模型"
      :actions="aiModelActions"
      cancel-text="取消"
      @select="onPickModel(String($event.name))"
    />
  </div>
</template>

<style scoped>
.setting-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.setting-head {
  padding: var(--h5-gap-xl) var(--h5-gap-lg) var(--h5-gap-lg);
  text-align: center;
}

.setting-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin: 0 auto;
  font-size: 22px;
}

.setting-name {
  margin: var(--h5-gap-md) 0 0;
  overflow: hidden;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.setting-desc {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.setting-body {
  padding: 0 var(--h5-gap-lg);
}

.setting-body .section-head {
  margin-top: var(--h5-gap-lg);
  font-size: 14px;
}

.setting-next {
  margin-top: var(--h5-gap-lg);
}

.setting-page .row {
  padding: 10px var(--h5-gap-md);
}

.row-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}

button.setting-danger {
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.setting-danger .row__title {
  color: #ee0a24;
}

.setting-danger:active {
  background: var(--h5-fill);
}

/* 群资料编辑仅群主可见，行内控件保持与开关行一致的节奏 */
.group-avatar-fb {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-size: 15px;
}

.row--stack {
  align-items: flex-start;
}

.group-name-field {
  margin-top: var(--h5-gap-xs);
  padding: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.group-name-field :deep(.van-field__body) {
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

.group-save {
  margin-top: var(--h5-gap-lg);
}

/* 行右侧当前值：与箭头同排，次级文字色，不做成按钮样式 */
.row-value {
  flex: none;
  margin-right: 4px;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}
</style>
