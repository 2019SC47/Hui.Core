<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import {
  changeCircleMemberRole, closeCircle, getCircle, getCircleJoinRequests, getCircleLatestPoll, getCircleMembers,
  joinCircle, leaveCircle, removeCircleMember, reviewCircleJoinRequest, transferCircleOwner,
} from '@/api/modules/circle';
import type { CircleJoinRequestDto } from '@/types/circle';
import StateBlock from '@/components/StateBlock.vue';
import PollCard from '@/components/PollCard.vue';
import { useCursorList } from '@/composables/useCursorList';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { showConfirmDialog, showToast as vantToast } from 'vant';
import type { CircleDto, CircleMemberDto } from '@/types/circle';
import { formatCount } from '@/utils/format';
import { CIRCLE_JOIN_POLICY_TEXT, CIRCLE_ROLE_TEXT, CIRCLE_VISIBILITY_TEXT, circleAvatarUrl } from '@/utils/circle';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const requireLogin = useRequireLogin();

const circleId = String(route.params.id || '');

const circle = ref<CircleDto | null>(null);
const loaded = ref(false);
const loadError = ref(false);
const acting = ref(false);
const joinVisible = ref(false);
const joinMessage = ref('');

/** 成员列表与圈子流同一套 (joined_at, user_id) 双键游标 */
const members = useCursorList<CircleMemberDto>((cursor, size) => getCircleMembers(circleId, cursor, size));

const joinRequests = ref<CircleJoinRequestDto[]>([]);
const roleSheetVisible = ref(false);
const roleSheetTarget = ref<CircleMemberDto | null>(null);
const roleSheetActions = ref<{ name: string; roleCode: string }[]>([]);
/** 本次会话内已提交待审申请，避免重复提交（服务端也会拦，这里给即时反馈） */
const pendingApplied = ref(false);
/** 圈子当前主投票 Id；未绑定或无权查看时为 null，不渲染投票卡 */
const pollId = ref<string | null>(null);
const governanceVisible = ref(false);
const transferVisible = ref(false);

/** 关闭后圈子不再可治理，治理入口只对圈主且在 active 状态出现 */
const governanceActions = computed(() => {
  if (!isOwner.value || circle.value?.status !== 'active') {
    return [];
  }
  return [
    { name: '转让圈主', key: 'transfer' },
    { name: '关闭圈子', key: 'close', color: '#ee0a24' },
  ];
});

/** 可接手圈主的人：除现任圈主外的成员；成员分页没加载完时只能选已加载部分 */
const transferActions = computed(() => {
  if (circle.value?.status !== 'active') {
    return [];
  }
  return members.items.value
    .filter((member) => member.roleCode !== 'owner')
    .map((member) => ({ name: `${memberName(member)} · ${roleText(member)}`, userId: member.userId }));
});

/** 待审申请只有圈主与管理员拉得到；非管理人不发请求 */
function openEdit(): void {
  if (circle.value) {
    void router.push({ name: 'circle-edit', params: { id: circle.value.id } });
  }
}

async function loadJoinRequests(): Promise<void> {
  joinRequests.value = [];
  if (!isManager.value) {
    return;
  }
  joinRequests.value = await getCircleJoinRequests(circleId).catch(() => []);
}

/** 可改的角色集：owner 是创建语义不可改，也不能把自己这一档改成没有管理员 */
async function openRoleSheet(member: CircleMemberDto): Promise<void> {
  if (!isManager.value || member.roleCode === 'owner') {
    return;
  }
  roleSheetTarget.value = member;
  roleSheetActions.value = ['admin', 'moderator', 'member']
    .filter((role) => role !== member.roleCode)
    .map((role) => ({ name: CIRCLE_ROLE_TEXT[role] || role, roleCode: role }));
  roleSheetVisible.value = true;
}

async function onRoleSelect(action: { name: string; roleCode: string }): Promise<void> {
  const target = roleSheetTarget.value;
  if (!target || acting.value) {
    return;
  }
  acting.value = true;
  try {
    await changeCircleMemberRole(circleId, target.userId, action.roleCode);
    vantToast('角色已调整');
    roleSheetVisible.value = false;
    await Promise.all([reloadCircle(), members.reload()]);
  } finally {
    acting.value = false;
  }
}

async function removeMember(member: CircleMemberDto): Promise<void> {
  if (!isManager.value || acting.value) {
    return;
  }
  try {
    await showConfirmDialog({ title: '移除成员', message: `确定将 ${memberName(member)} 移出圈子吗？` });
  } catch {
    return;
  }
  acting.value = true;
  try {
    await removeCircleMember(circleId, member.userId);
    vantToast('已移出圈子');
    await Promise.all([reloadCircle(), members.reload()]);
  } finally {
    acting.value = false;
  }
}

async function review(request: CircleJoinRequestDto, approve: boolean): Promise<void> {
  if (acting.value) {
    return;
  }
  if (!approve) {
    try {
      await showConfirmDialog({ title: '驳回申请', message: '确定驳回该加入申请吗？' });
    } catch {
      return;
    }
  }
  acting.value = true;
  try {
    await reviewCircleJoinRequest(circleId, request.id, approve);
    vantToast(approve ? '已通过申请' : '已驳回申请');
    joinRequests.value = joinRequests.value.filter((item) => item.id !== request.id);
    await Promise.all([reloadCircle(), members.reload()]);
  } finally {
    acting.value = false;
  }
}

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

async function loadAll(): Promise<void> {
  loadError.value = false;
  try {
    circle.value = await getCircle(circleId);
    loaded.value = true;
    if (circle.value.isMember) {
      void members.reload();
    }
    await Promise.all([loadJoinRequests(), loadCirclePoll()]);
  } catch {
    loaded.value = true;
    loadError.value = true;
  }
}

void loadAll();

/** 重新拉详情把 isMember / memberCount 对齐服务端，不做本地 ±1 */
async function reloadCircle(): Promise<void> {
  circle.value = await getCircle(circleId).catch(() => circle.value);
}

/** 主投票独立取：没绑定或无权查看时服务端回 null，失败也不该影响圈子详情 */
async function loadCirclePoll(): Promise<void> {
  pollId.value = await getCircleLatestPoll(circleId).catch(() => null);
}

function onGovernanceSelect(action: { key: string }): void {
  if (action.key === 'transfer') {
    if (!transferActions.value.length) {
      vantToast('还没有可接手的成员');
      return;
    }
    transferVisible.value = true;
    return;
  }
  if (action.key === 'close') {
    void closeCurrentCircle();
  }
}

async function closeCurrentCircle(): Promise<void> {
  const current = circle.value;
  if (!current || acting.value) {
    return;
  }
  try {
    await showConfirmDialog({
      title: '关闭圈子',
      message: '关闭后圈子不再接受加入，成员也无法继续发帖。确定关闭吗？',
      confirmButtonText: '确定关闭',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  acting.value = true;
  try {
    await closeCircle(current.id, current.revision);
    vantToast('圈子已关闭');
    await reloadCircle();
  } finally {
    acting.value = false;
  }
}

async function onTransferSelect(action: { userId: string }): Promise<void> {
  const current = circle.value;
  if (!current || acting.value) {
    return;
  }
  transferVisible.value = false;
  try {
    await showConfirmDialog({
      title: '转让圈主',
      message: '转让后你会变成普通成员，且无法自行收回。确定转让吗？',
      confirmButtonText: '确定转让',
    });
  } catch {
    return;
  }
  acting.value = true;
  try {
    await transferCircleOwner(current.id, action.userId, current.revision);
    vantToast('已转让圈主');
    await Promise.all([reloadCircle(), members.reload()]);
  } finally {
    acting.value = false;
  }
}

/** 开放加入的圈子直接确认即可，申请制才弹窗填说明 */
async function openJoin(): Promise<void> {
  if (!requireLogin()) {
    return;
  }
  if (circle.value?.joinPolicy !== 'application') {
    try {
      await showConfirmDialog({ title: '加入圈子', message: '确定加入该圈子吗？' });
    } catch {
      return;
    }
    await confirmJoin();
    return;
  }
  joinMessage.value = '';
  joinVisible.value = true;
}

/** 取消直接关；确认走加入，成功后自行关弹窗，失败（请求层已提示）保持打开 */
async function onJoinBeforeClose(action: string): Promise<boolean> {
  if (action !== 'confirm') {
    return true;
  }
  await confirmJoin();
  return false;
}

async function confirmJoin(): Promise<void> {
  if (!circle.value || acting.value) {
    return;
  }
  acting.value = true;
  try {
    const result = await joinCircle(circle.value.id, joinMessage.value.trim() || undefined);
    joinVisible.value = false;
    if (result.state === 'pending') {
      // 申请制的圈子：Core 落一条待审申请，圈主在成员管理里审
      pendingApplied.value = true;
      vantToast('申请已提交，等待圈主审核');
    } else {
      vantToast('已加入圈子');
    }
    await reloadCircle();
    if (result.state !== 'pending') {
      void members.reload();
    }
  } finally {
    acting.value = false;
  }
}

async function confirmLeave(): Promise<void> {
  if (!circle.value || acting.value) {
    return;
  }
  try {
    await showConfirmDialog({ title: '退出圈子', message: '确定退出该圈子吗？' });
  } catch {
    return;
  }
  acting.value = true;
  try {
    await leaveCircle(circle.value.id);
    vantToast('已退出圈子');
    await reloadCircle();
  } finally {
    acting.value = false;
  }
}

function roleText(member: CircleMemberDto): string {
  return CIRCLE_ROLE_TEXT[member.roleCode] || member.roleCode;
}

function memberName(member: CircleMemberDto): string {
  // 成员列表只有 UserId 与角色：名称走后续用户卡接口，这里先以角色标识
  return `用户 ${member.userId.slice(0, 8)}`;
}
</script>


<template>
  <div class="detail-page">
    <van-nav-bar title="圈子" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="!loaded && !loadError"
      :error="loadError"
      :empty="false"
      empty-text="该圈子不存在或已被关闭"
      @retry="loadAll"
    >
      <div class="circle-head card">
        <div class="head__main">
          <van-image v-if="circleAvatarUrl(circle?.avatarFileId)" round width="64" height="64" :src="circleAvatarUrl(circle?.avatarFileId)" fit="cover" />
          <span v-else class="head__fallback">{{ circle?.name.slice(0, 1) || '?' }}</span>
          <div class="head__text">
            <h1 class="head__name">{{ circle?.name }}</h1>
            <p class="head__code num">{{ circle?.code }}</p>
            <p class="head__meta">
              <span class="num">{{ formatCount(circle?.memberCount ?? 0) }} 成员</span>
              <span>{{ circle ? CIRCLE_VISIBILITY_TEXT[circle.visibility] || circle.visibility : '' }}</span>
              <span>{{ circle ? CIRCLE_JOIN_POLICY_TEXT[circle.joinPolicy] || circle.joinPolicy : '' }}</span>
            </p>
          </div>
        </div>
        <p v-if="circle?.description" class="head__desc">{{ circle.description }}</p>
        <div class="head__actions">
          <template v-if="canJoin">
            <span v-if="pendingApplied" class="head__owner">申请审核中</span>
            <van-button
              v-else
              type="primary"
              size="small"
              round
              :loading="acting"
              @click="openJoin"
            >
              {{ circle?.joinPolicy === 'application' ? '申请加入' : '加入圈子' }}
            </van-button>
          </template>
          <van-button
            v-else-if="circle?.isMember && !isOwner"
            size="small"
            round
            plain
            :loading="acting"
            @click="confirmLeave"
          >
            退出圈子
          </van-button>
          <template v-else-if="isManager">
            <van-button
              size="small"
              round
              plain
              @click="openEdit"
            >
              编辑圈子
            </van-button>
            <van-button
              v-if="governanceActions.length"
              size="small"
              round
              plain
              :disabled="acting"
              @click="governanceVisible = true"
            >
              圈子治理
            </van-button>
          </template>
        </div>
      </div>

      <div v-if="pollId" class="circle-poll card">
        <h2 class="members__title">本圈投票</h2>
        <PollCard :poll-id="pollId" />
      </div>

      <div v-if="isManager && joinRequests.length" class="requests card">
        <h2 class="members__title">待审加入申请（{{ joinRequests.length }}）</h2>
        <div v-for="request in joinRequests" :key="request.id" class="request-row">
          <div class="request-row__main">
            <span class="member-row__name">用户 {{ request.userId.slice(0, 8) }}</span>
            <p v-if="request.message" class="request-row__msg">{{ request.message }}</p>
          </div>
          <van-button size="small" type="primary" :disabled="acting" @click="review(request, true)">通过</van-button>
          <van-button size="small" plain :disabled="acting" @click="review(request, false)">驳回</van-button>
        </div>
      </div>

      <div v-if="circle?.isMember" class="members card">
        <h2 class="members__title">成员</h2>
        <van-list
          v-model:loading="members.loading.value"
          v-model:error="members.error.value"
          :immediate-check="false"
          :finished="members.finished.value"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="members.load"
        >
          <div v-for="member in members.items.value" :key="member.userId" class="member-row">
            <span class="member-row__name">{{ memberName(member) }}</span>
            <span class="member-row__role">{{ roleText(member) }}</span>
            <span class="member-row__date">{{ member.joinedAt.slice(0, 10) }}</span>
            <template v-if="isManager && member.roleCode !== 'owner'">
              <van-button size="mini" plain @click="openRoleSheet(member)">改角色</van-button>
              <van-button size="mini" plain type="danger" :disabled="acting" @click="removeMember(member)">移除</van-button>
            </template>
          </div>
        </van-list>
        <div v-if="members.loaded.value && !members.items.value.length && members.finished.value" class="members-empty">这个圈子还没有其他成员</div>
      </div>
    </StateBlock>

    <van-dialog
      v-model:show="joinVisible"
      title="申请加入圈子"
      show-cancel-button
      :before-close="onJoinBeforeClose"
    >
      <div class="join-body">
        <p v-if="circle?.joinPolicy === 'application'" class="join-hint">该圈子需要圈主审核，可附一句申请说明：</p>
        <p v-else class="join-hint">该圈子加入无需审核：</p>
        <van-field v-model="joinMessage" type="textarea" rows="2" maxlength="500" placeholder="申请说明（可选）" />
      </div>
    </van-dialog>

    <van-action-sheet
      v-model:show="roleSheetVisible"
      :actions="roleSheetActions"
      cancel-text="取消"
      close-on-click-action
      @select="onRoleSelect"
    />

    <van-action-sheet
      v-model:show="governanceVisible"
      :actions="governanceActions"
      cancel-text="取消"
      close-on-click-action
      @select="onGovernanceSelect"
    />

    <van-action-sheet
      v-model:show="transferVisible"
      :actions="transferActions"
      cancel-text="取消"
      description="选择接手圈主的成员"
      close-on-click-action
      @select="onTransferSelect"
    />
  </div>
</template>

<style scoped>
.detail-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.circle-head {
  padding: var(--h5-gap-md);
}

.head__main {
  display: flex;
  gap: var(--h5-gap-md);
  align-items: center;
}

.head__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--h5-fill);
  color: var(--h5-primary);
  font-size: 26px;
  font-weight: 600;
}

.head__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.head__name {
  margin: 0;
  color: var(--h5-text);
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
}

.head__code {
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.head__meta {
  display: flex;
  gap: var(--h5-gap-md);
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.head__desc {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
  white-space: pre-line;
}

.head__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
}

.head__owner {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.members {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.circle-poll {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.members__title {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
}

.member-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: 10px 0;
  border-bottom: 1px solid var(--h5-line, var(--h5-fill));
  font-size: 13px;
}

.member-row:last-child {
  border-bottom: 0;
}

.member-row__name {
  flex: 1;
  color: var(--h5-text);
}

.member-row__role {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.member-row__date {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.members-empty {
  padding: var(--h5-gap-md) 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.join-body {
  padding: var(--h5-gap-md);
}

.join-hint {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.requests {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.request-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding: 10px 0;
  border-bottom: 1px solid var(--h5-line, var(--h5-fill));
}

.request-row:last-child {
  border-bottom: 0;
}

.request-row__main {
  flex: 1;
  min-width: 0;
}

.request-row__msg {
  margin: 2px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}
</style>
