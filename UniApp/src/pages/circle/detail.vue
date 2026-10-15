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
          <text v-else-if="isOwner" class="actions__note">你是圈主</text>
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
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import {
  changeCircleMemberRole, getCircle, listCircleMembers, joinCircle, leaveCircle,
  listCircleJoinRequests, removeCircleMember, reviewCircleJoinRequest,
  type Circle, type CircleJoinRequest, type CircleMember,
} from '@/api/circle';
import StateBlock from '@/components/state-block/state-block.vue';
import { requireLogin } from '@/utils/auth-guard';
import { formatCount } from '@/utils/format';
import { CIRCLE_JOIN_POLICY_TEXT, CIRCLE_ROLE_TEXT, CIRCLE_VISIBILITY_TEXT, circleCoverUrl } from '@/utils/circle';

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
    await loadJoinRequests();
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
  await reviewCircleJoinRequest(circleId.value, request.id, approve);
  uni.showToast({ title: approve ? '已通过申请' : '已驳回申请', icon: 'none' });
  joinRequests.value = joinRequests.value.filter((item) => item.id !== request.id);
  await Promise.all([reload(), loadMembers()]);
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
  } finally {
    acting.value = false;
  }
}

async function confirmLeave(): Promise<void> {
  if (!circle.value || acting.value) {
    return;
  }
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '退出圈子',
      content: `确定退出「${circle.value?.name}」吗？`,
      success: (res) => resolve(!!res.confirm),
      fail: () => resolve(false),
    });
  });
  if (!confirmed) {
    return;
  }
  acting.value = true;
  try {
    await leaveCircle(circle.value.id);
    uni.showToast({ title: '已退出圈子', icon: 'none' });
    await reload();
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
