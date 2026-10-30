<template>
  <view class="page">
    <state-block :state="state" :error-text="errorText" :empty-text="'该圈子不存在或已被关闭'" @retry="reload">
      <view class="body">
        <view class="head">
          <image v-if="circleCoverUrl(circle?.avatarFileId)" class="head__avatar" :src="circleCoverUrl(circle?.avatarFileId)" mode="aspectFill" />
          <view v-else class="head__avatar head__avatar--empty">
            <text class="head__initial">{{ circle?.name.slice(0, 1) || '?' }}</text>
          </view>
          <view class="head__text">
            <text class="head__name hui-ellipsis">{{ circle?.name }}</text>
            <text class="head__code">{{ circle?.code }}</text>
            <view class="head__meta">
              <text class="head__num">{{ formatCount(circle?.memberCount ?? 0) }} 成员</text>
              <text class="head__num">{{ circle ? CIRCLE_VISIBILITY_TEXT[circle.visibility] || circle.visibility : '' }}</text>
              <text class="head__num">{{ circle ? CIRCLE_JOIN_POLICY_TEXT[circle.joinPolicy] || circle.joinPolicy : '' }}</text>
            </view>
          </view>
        </view>
        <text v-if="circle?.description" class="head__desc">{{ circle.description }}</text>

        <view class="actions">
          <view
            v-if="canJoin"
            class="actions__btn actions__btn--primary"
            hover-class="hui-press"
            @tap="openJoin"
          >
            {{ circle?.joinPolicy === 'application' ? '申请加入' : '加入圈子' }}
          </view>
          <view
            v-else-if="circle?.isMember && !isOwner"
            class="actions__btn actions__btn--plain"
            hover-class="hui-press"
            @tap="confirmLeave"
          >
            退出圈子
          </view>
          <template v-else-if="isOwner">
            <text class="actions__note">你是圈主</text>
            <view
              v-if="canGovern"
              class="actions__btn actions__btn--plain"
              hover-class="hui-press"
              @tap="openGovernance"
            >
              圈子治理
            </view>
          </template>
        </view>

        <view v-if="pollId" class="poll">
          <text class="section__title">本圈投票</text>
          <poll-card :poll-id="pollId" />
        </view>

        <view v-if="isManager && joinRequests.length" class="requests">
          <text class="section__title">待审加入申请（{{ joinRequests.length }}）</text>
          <view v-for="request in joinRequests" :key="request.id" class="request hui-row-line">
            <view class="request__main">
              <text class="request__user">用户 {{ request.userId.slice(0, 8) }}</text>
              <text v-if="request.message" class="request__msg hui-ellipsis">{{ request.message }}</text>
            </view>
            <view class="request__btn hui-chip is-accent" hover-class="hui-press" @tap="review(request, true)">通过</view>
            <view class="request__btn hui-chip" hover-class="hui-press" @tap="review(request, false)">驳回</view>
          </view>
        </view>

        <view v-if="circle?.isMember" class="members">
          <text class="section__title">成员</text>
          <view v-for="member in memberItems" :key="member.userId" class="member hui-row-line">
            <text class="member__name">用户 {{ member.userId.slice(0, 8) }}</text>
            <text class="member__role">{{ CIRCLE_ROLE_TEXT[member.roleCode] || member.roleCode }}</text>
            <text class="member__date">{{ member.joinedAt.slice(0, 10) }}</text>
            <template v-if="isManager && member.roleCode !== 'owner'">
              <view class="member__btn hui-chip" hover-class="hui-press" @tap="openRoleSheet(member)">改角色</view>
              <view class="member__btn hui-chip is-warn" hover-class="hui-press" @tap="removeMember(member)">移除</view>
            </template>
          </view>
          <view v-if="memberFinished" class="members__end">没有更多成员了</view>
        </view>
      </view>
    </state-block>

    <view v-if="joinPanelVisible" class="mask" @tap="joinPanelVisible = false">
      <view class="panel" @tap.stop>
        <text class="panel__title">加入圈子</text>
        <text class="panel__hint">{{ circle?.joinPolicy === 'application' ? '该圈子需要圈主审核，可附一句申请说明：' : '该圈子加入无需审核：' }}</text>
        <textarea
          v-model="joinMessage"
          class="panel__input"
          :maxlength="500"
          placeholder="申请说明（可选）"
          placeholder-class="panel__placeholder"
        />
        <view class="panel__actions">
          <view class="panel__btn" hover-class="hui-press" @tap="joinPanelVisible = false">取消</view>
          <view class="panel__btn panel__btn--primary" hover-class="hui-press" @tap="confirmJoin">确认</view>
        </view>
      </view>
    </view>

    <view v-if="roleSheetVisible" class="mask" @tap="roleSheetVisible = false">
      <view class="panel" @tap.stop>
        <text class="panel__title">调整成员角色</text>
        <view
          v-for="role in roleOptions"
          :key="role.roleCode"
          class="panel__row"
          hover-class="hui-press"
          @tap="confirmRole(role.roleCode)"
        >
          {{ role.name }}
        </view>
        <view class="panel__btn panel__btn--block" hover-class="hui-press" @tap="roleSheetVisible = false">取消</view>
      </view>
    </view>

    <view v-if="transferVisible" class="mask" @tap="transferVisible = false">
      <view class="panel" @tap.stop>
        <text class="panel__title">转让圈主</text>
        <text class="panel__hint">转让后你会变成普通成员，且无法自行收回。</text>
        <view
          v-for="member in transferOptions"
          :key="member.userId"
          class="panel__row"
          hover-class="hui-press"
          @tap="confirmTransfer(member)"
        >
          用户 {{ member.userId.slice(0, 8) }} · {{ CIRCLE_ROLE_TEXT[member.roleCode] || member.roleCode }}
        </view>
        <view class="panel__btn panel__btn--block" hover-class="hui-press" @tap="transferVisible = false">取消</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import {
  changeCircleMemberRole, closeCircle, getCircle, getCircleLatestPoll, listCircleMembers, joinCircle, leaveCircle,
  listCircleJoinRequests, removeCircleMember, reviewCircleJoinRequest, transferCircleOwner,
  type Circle, type CircleJoinRequest, type CircleMember,
} from '@/api/circle';
import StateBlock from '@/components/state-block/state-block.vue';
import pollCard from '@/components/poll-card/poll-card.vue';
import { requireLogin } from '@/utils/auth-guard';
import { formatCount } from '@/utils/format';
import { CIRCLE_JOIN_POLICY_TEXT, CIRCLE_ROLE_TEXT, CIRCLE_VISIBILITY_TEXT, circleCoverUrl } from '@/utils/circle';
import { toastError } from '@/utils/ui';

const circleId = ref('');
const circle = ref<Circle | null>(null);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');

const isOwner = computed(() => !!circle.value?.isMember && circle.value?.myRole === 'owner');
const isManager = computed(() => {
  const role = circle.value?.myRole;
  return !!circle.value?.isMember && (role === 'owner' || role === 'admin');
});
const canJoin = computed(() => {
  if (!circle.value || circle.value.isMember || circle.value.status !== 'active') {
    return false;
  }
  // invite 圈子只能由圈主拉人，自助加入会被 Core 拒
  return circle.value.joinPolicy !== 'invite';
});

async function reload(): Promise<void> {
  state.value = 'loading';
  try {
    circle.value = await getCircle(circleId.value);
    state.value = 'ready';
    if (circle.value.isMember) {
      void loadMembers();
    }
    await Promise.all([loadJoinRequests(), loadCirclePoll()]);
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

// —— 成员列表：(joined_at, user_id) 双键游标，手工驱动（不挂 onReachBottom，放详情页内滚动区） ——
const memberItems = ref<CircleMember[]>([]);
const memberFinished = ref(false);
let memberCursor: string | undefined;
let memberBusy = false;

async function loadMembers(): Promise<void> {
  if (memberBusy || memberFinished.value) {
    return;
  }
  memberBusy = true;
  try {
    const feed = await listCircleMembers(circleId.value, memberCursor);
    memberItems.value = [...memberItems.value, ...feed.items];
    memberCursor = feed.nextCursor ?? undefined;
    memberFinished.value = !feed.nextCursor || feed.items.length === 0;
  } catch {
    // 读成员列表失败静默降级，避免未捕获异常
  } finally {
    memberBusy = false;
  }
}

onReachBottom(() => {
  if (circle.value?.isMember) {
    void loadMembers();
  }
});

// —— 待审申请 ——
const joinRequests = ref<CircleJoinRequest[]>([]);

async function loadJoinRequests(): Promise<void> {
  joinRequests.value = [];
  if (!isManager.value) {
    return;
  }
  joinRequests.value = await listCircleJoinRequests(circleId.value).catch(() => []);
}

async function review(request: CircleJoinRequest, approve: boolean): Promise<void> {
  if (acting.value) {
    return;
  }
  acting.value = true;
  try {
    await reviewCircleJoinRequest(circleId.value, request.id, approve);
    uni.showToast({ title: approve ? '已通过申请' : '已驳回申请', icon: 'none' });
    joinRequests.value = joinRequests.value.filter((item) => item.id !== request.id);
    await Promise.all([reload(), loadMembers()]);
  } catch (error) {
    toastError(error, approve ? '通过申请失败，请稍后重试' : '驳回申请失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

// —— 加入 / 退出 ——
const joinPanelVisible = ref(false);
const joinMessage = ref('');
const acting = ref(false);

function openJoin(): void {
  if (!requireLogin()) {
    return;
  }
  joinMessage.value = '';
  joinPanelVisible.value = true;
}

async function confirmJoin(): Promise<void> {
  if (!circle.value || acting.value) {
    return;
  }
  acting.value = true;
  try {
    const result = await joinCircle(circle.value.id, joinMessage.value.trim() || undefined);
    joinPanelVisible.value = false;
    uni.showToast({ title: result.state === 'pending' ? '申请已提交，等待圈主审核' : '已加入圈子', icon: 'none' });
    await reload();
  } catch (error) {
    toastError(error, '加入圈子失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

async function confirmLeave(): Promise<void> {
  if (!circle.value || acting.value) {
    return;
  }
  const confirmed = await confirmDialog('退出圈子', `确定退出「${circle.value?.name}」吗？`);
  if (!confirmed) {
    return;
  }
  acting.value = true;
  try {
    await leaveCircle(circle.value.id);
    uni.showToast({ title: '已退出圈子', icon: 'none' });
    await reload();
  } catch (error) {
    toastError(error, '退出圈子失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

/** 圈子当前主投票 Id；未绑定或无权查看时为 null，不渲染投票卡 */
const pollId = ref('');

/** 主投票独立取，失败静默降级，不影响圈子详情主体 */
async function loadCirclePoll(): Promise<void> {
  try {
    pollId.value = (await getCircleLatestPoll(circleId.value)) ?? '';
  } catch {
    pollId.value = '';
  }
}

// —— 圈主治理：关闭圈子 / 转让圈主（都带 revision CAS） ——
const transferVisible = ref(false);
/** 关闭后圈子不再可治理，入口只在 active 且本人是圈主时出现 */
const canGovern = computed(() => isOwner.value && circle.value?.status === 'active');
const transferOptions = computed(() =>
  canGovern.value ? memberItems.value.filter((member) => member.roleCode !== 'owner') : []
);

function openGovernance(): void {
  if (!canGovern.value) {
    return;
  }
  uni.showActionSheet({
    itemList: ['转让圈主', '关闭圈子'],
    success: (res) => {
      if (res.tapIndex === 0) {
        if (!transferOptions.value.length) {
          uni.showToast({ title: '还没有可接手的成员', icon: 'none' });
          return;
        }
        transferVisible.value = true;
        return;
      }
      void closeCurrentCircle();
    },
    fail: () => undefined,
  });
}

function confirmDialog(title: string, content: string): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      success: (res) => resolve(!!res.confirm),
      fail: () => resolve(false),
    });
  });
}

async function closeCurrentCircle(): Promise<void> {
  const current = circle.value;
  if (!current || acting.value) {
    return;
  }
  const confirmed = await confirmDialog('关闭圈子', '关闭后圈子不再接受加入，成员也无法继续发帖。确定关闭吗？');
  if (!confirmed) {
    return;
  }
  acting.value = true;
  try {
    await closeCircle(current.id, current.revision);
    uni.showToast({ title: '圈子已关闭', icon: 'none' });
    await reload();
  } catch (error) {
    toastError(error, '关闭圈子失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

async function confirmTransfer(member: CircleMember): Promise<void> {
  const current = circle.value;
  if (!current || acting.value) {
    return;
  }
  transferVisible.value = false;
  const confirmed = await confirmDialog(
    '转让圈主',
    '转让后你会变成普通成员，且无法自行收回。确定转让吗？'
  );
  if (!confirmed) {
    return;
  }
  acting.value = true;
  try {
    await transferCircleOwner(current.id, member.userId, current.revision);
    uni.showToast({ title: '已转让圈主', icon: 'none' });
    await reload();
  } catch (error) {
    toastError(error, '转让圈主失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

// —— 角色调整 / 移除（圈主与管理员；owner 行保护） ——
const roleSheetVisible = ref(false);
const roleTarget = ref<CircleMember | null>(null);
const roleOptions = computed(() => {
  if (!roleTarget.value) {
    return [];
  }
  return ['admin', 'moderator', 'member']
    .filter((role) => role !== roleTarget.value?.roleCode)
    .map((role) => ({ roleCode: role, name: CIRCLE_ROLE_TEXT[role] || role }));
});

function openRoleSheet(member: CircleMember): void {
  if (!isManager.value || member.roleCode === 'owner') {
    return;
  }
  roleTarget.value = member;
  roleSheetVisible.value = true;
}

async function confirmRole(roleCode: string): Promise<void> {
  const target = roleTarget.value;
  if (!target || acting.value) {
    return;
  }
  acting.value = true;
  try {
    await changeCircleMemberRole(circleId.value, target.userId, roleCode);
    uni.showToast({ title: '角色已调整', icon: 'none' });
    roleSheetVisible.value = false;
    await Promise.all([reload(), loadMembers()]);
  } catch (error) {
    toastError(error, '角色调整失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

async function removeMember(member: CircleMember): Promise<void> {
  if (!isManager.value || acting.value) {
    return;
  }
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '移出圈子',
      content: '确定将该成员移出圈子吗？',
      success: (res) => resolve(!!res.confirm),
      fail: () => resolve(false),
    });
  });
  if (!confirmed) {
    return;
  }
  acting.value = true;
  try {
    await removeCircleMember(circleId.value, member.userId);
    uni.showToast({ title: '已移出圈子', icon: 'none' });
    await Promise.all([reload(), loadMembers()]);
  } catch (error) {
    toastError(error, '移出成员失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

onLoad((options) => {
  circleId.value = String(options?.id || '');
  // 列表匿名可读，详情同样匿名可读；未登录时 isMember / myRole 以匿名口径返回
  void reload();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding-bottom: calc(var(--hui-gap-xl) + 40rpx);
  background: var(--hui-bg);
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--hui-gap-md);
  padding: var(--hui-gap-md) var(--hui-gap-lg);
}

.head {
  display: flex;
  align-items: center;
  gap: var(--hui-gap-md);
  padding: var(--hui-gap-md);
  background: var(--hui-card);
  border-radius: var(--hui-radius-card);
}

.head__avatar {
  flex-shrink: 0;
  width: 128rpx;
  height: 128rpx;
  border-radius: 50%;
  background: var(--hui-fill);
}

.head__avatar--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.head__initial {
  font-size: 48rpx;
  font-weight: 600;
  color: var(--hui-primary);
}

.head__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.head__name {
  font-size: 17px;
  font-weight: 600;
  color: var(--hui-text);
}

.head__code {
  font-size: 12px;
  color: var(--hui-text-tertiary);
}

.head__meta {
  display: flex;
  gap: var(--hui-gap-md);
  margin-top: 6rpx;
}

.head__num {
  font-size: 12px;
  color: var(--hui-text-tertiary);
}

.head__desc {
  padding: var(--hui-gap-md);
  font-size: 13px;
  line-height: 1.6;
  color: var(--hui-text-secondary);
  background: var(--hui-card);
  border-radius: var(--hui-radius-card);
}

.actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--hui-gap-sm);
}

.actions__btn {
  height: 64rpx;
  padding: 0 28rpx;
  line-height: 64rpx;
  font-size: 13px;
  border-radius: 999rpx;
}

.actions__btn--primary {
  color: #ffffff;
  background: var(--hui-primary);
}

.actions__btn--plain {
  color: var(--hui-text);
  background: var(--hui-card);
  border: 1rpx solid var(--hui-line);
}

.actions__note {
  margin-right: auto;
  font-size: 13px;
  color: var(--hui-text-tertiary);
}

.poll,
.requests,
.members {
  padding: var(--hui-gap-md);
  background: var(--hui-card);
  border-radius: var(--hui-radius-card);
}

.section__title {
  display: block;
  margin-bottom: var(--hui-gap-sm);
  font-size: 14px;
  font-weight: 600;
  color: var(--hui-text);
}

.request,
.member {
  display: flex;
  align-items: center;
  gap: var(--hui-gap-sm);
  padding: var(--hui-gap-sm) 0;
}

.request__main {
  flex: 1;
  min-width: 0;
}

.request__user {
  font-size: 13px;
  color: var(--hui-text);
}

.request__msg {
  display: block;
  margin-top: 4rpx;
  font-size: 12px;
  color: var(--hui-text-secondary);
}

.request__btn {
  flex-shrink: 0;
}

.member__name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--hui-text);
}

.member__role {
  width: 120rpx;
  flex-shrink: 0;
  font-size: 12px;
  text-align: center;
  color: var(--hui-text-secondary);
}

.member__date {
  width: 140rpx;
  flex-shrink: 0;
  font-size: 12px;
  text-align: right;
  color: var(--hui-text-tertiary);
}

.member__btn {
  flex-shrink: 0;
}

.members__end {
  padding-top: var(--hui-gap-md);
  font-size: 12px;
  text-align: center;
  color: var(--hui-text-tertiary);
}

.mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  background: rgba(0, 0, 0, 0.45);
}

.panel {
  width: 100%;
  padding: var(--hui-gap-lg) var(--hui-gap-lg) calc(var(--hui-gap-lg) + env(safe-area-inset-bottom));
  background: var(--hui-card);
  border-radius: var(--hui-radius-card) var(--hui-radius-card) 0 0;
}

.panel__title {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: var(--hui-text);
}

.panel__hint {
  display: block;
  margin-top: 6rpx;
  font-size: 12px;
  color: var(--hui-text-tertiary);
}

.panel__input {
  box-sizing: border-box;
  width: 100%;
  min-height: 140rpx;
  margin-top: var(--hui-gap-sm);
  padding: var(--hui-gap-sm);
  font-size: 13px;
  background: var(--hui-fill);
  border-radius: var(--hui-radius-btn);
  color: var(--hui-text);
}

.panel__placeholder {
  color: var(--hui-text-tertiary);
}

.panel__row {
  padding: var(--hui-gap-md) 0;
  font-size: 14px;
  color: var(--hui-text);
  border-bottom: 1rpx solid var(--hui-line);
}

.panel__actions {
  display: flex;
  gap: var(--hui-gap-sm);
  margin-top: var(--hui-gap-md);
}

.panel__btn {
  flex: 1;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 15px;
  text-align: center;
  color: var(--hui-text);
  border: 1rpx solid var(--hui-line);
  border-radius: var(--hui-radius-btn);
}

.panel__btn--primary {
  color: #ffffff;
  background: var(--hui-primary);
  border-color: transparent;
}

.panel__btn--block {
  flex: none;
  width: 100%;
  margin-top: var(--hui-gap-sm);
}
</style>
