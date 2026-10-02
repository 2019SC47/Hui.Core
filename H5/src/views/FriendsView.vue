<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as chatApi from '@/api/modules/chat';
import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { ContactGroupDto, FriendDto } from '@/types/social';
import {
  UNGROUPED_KEY,
  friendDisplayName,
  friendFilterParams,
  groupFilterChips,
  groupNameOf,
} from '@/utils/social';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

/** van-action-sheet 的 actions 项，只用到本页需要的字段 */
interface FriendAction {
  name: string;
  key: string;
  color?: string;
}

const groups = ref<ContactGroupDto[]>([]);
const ungroupedCount = ref(0);
const activeKey = ref(initActiveKey());
/** 同一时间只允许一行在提交，避免连点把 PUT 打成交替覆盖 */
const busy = ref(false);

const sheetFriend = ref<FriendDto | null>(null);
const sheetVisible = ref(false);
const groupPickerVisible = ref(false);
const remarkEditor = reactive({ visible: false, value: '', saving: false });

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<FriendDto>((pageIndex, pageSize) =>
    socialApi.getFriendsPage(pageIndex, pageSize, friendFilterParams(activeKey.value)),
  );

const chips = computed(() => groupFilterChips(groups.value, ungroupedCount.value));
const activeChip = computed(() => chips.value.find((chip) => chip.key === activeKey.value));

const activeName = computed(() => {
  if (!activeKey.value) {
    return '全部好友';
  }
  return activeChip.value?.name ?? '好友';
});

const emptyText = computed(() => {
  if (!activeKey.value) {
    return '还没有好友，在对方个人主页的「更多」里发起好友申请';
  }
  return activeKey.value === UNGROUPED_KEY
    ? '好友都已经分组'
    : `${activeName.value}里还没有好友，可在好友的「更多」里设置分组`;
});

const actionList = computed<FriendAction[]>(() => [
  { name: '设置分组', key: 'group' },
  { name: '修改备注', key: 'remark' },
  { name: '发送消息', key: 'chat' },
  { name: '删除好友', key: 'delete', color: '#ee0a24' },
  { name: '加入黑名单', key: 'block', color: '#ee0a24' },
]);

const groupOptions = computed(() => [
  { key: '', name: '未分组' },
  ...groups.value.map((group) => ({ key: group.id, name: group.name })),
]);

/** 深链档位：分组管理页的「N 位好友还没有分组」带 ?group=ungrouped 进来 */
function initActiveKey(): string {
  const value = String(route.query.group ?? '');
  return value === UNGROUPED_KEY ? UNGROUPED_KEY : value;
}

function displayName(friend: FriendDto): string {
  return friendDisplayName(friend);
}

function tagOf(friend: FriendDto): string {
  return groupNameOf(groups.value, friend.groupId);
}

async function loadGroups(): Promise<void> {
  try {
    const summary = await socialApi.getGroupSummary();
    groups.value = summary.groups;
    ungroupedCount.value = summary.ungroupedCount;
    // 档位可能在分组管理页被删掉，选中的分组不存在时退回全部，避免列表恒空
    if (activeKey.value && activeKey.value !== UNGROUPED_KEY && !groups.value.some((g) => g.id === activeKey.value)) {
      activeKey.value = '';
    }
  } catch {
    // 分组只影响筛选条与标签，失败不阻断好友列表
  }
}

onMounted(async () => {
  await loadGroups();
  void reload();
});

watch(activeKey, () => {
  void reload();
});

function selectGroup(key: string): void {
  if (activeKey.value === key) {
    return;
  }
  activeKey.value = key;
}

function openUser(friend: FriendDto): void {
  void router.push({ name: 'user-home', params: { userId: friend.userId } });
}

function openActions(friend: FriendDto): void {
  sheetFriend.value = friend;
  sheetVisible.value = true;
}

async function onActionSelect(action: FriendAction): Promise<void> {
  const friend = sheetFriend.value;
  sheetVisible.value = false;
  if (!friend) {
    return;
  }
  if (action.key === 'group') {
    groupPickerVisible.value = true;
    return;
  }
  if (action.key === 'remark') {
    remarkEditor.value = friend.remark ?? '';
    remarkEditor.visible = true;
    return;
  }
  if (action.key === 'chat') {
    await openChat(friend);
    return;
  }
  if (action.key === 'delete') {
    await removeFriend(friend);
    return;
  }
  if (action.key === 'block') {
    await block(friend);
  }
}

/**
 * 好友资料是整体覆盖：只提交一个字段会把另一个清空，
 * 所以改备注回填当前 groupId、改分组回填当前 remark（utils 与 api 注释同口径）。
 */
async function applyFriendUpdate(
  friend: FriendDto,
  input: { remark?: string | null; groupId?: string | null },
): Promise<boolean> {
  if (busy.value) {
    return false;
  }
  busy.value = true;
  try {
    await socialApi.updateFriend(friend.userId, input);
    showToast('已保存');
    await reload();
    return true;
  } catch {
    // 失败提示由 http 拦截器统一 toast
    return false;
  } finally {
    busy.value = false;
  }
}

async function pickGroup(key: string): Promise<void> {
  const friend = sheetFriend.value;
  groupPickerVisible.value = false;
  if (!friend || (friend.groupId ?? '') === key) {
    return;
  }
  await applyFriendUpdate(friend, { remark: friend.remark, groupId: key || null });
}

async function submitRemark(): Promise<void> {
  const friend = sheetFriend.value;
  if (!friend || remarkEditor.saving) {
    return;
  }
  remarkEditor.saving = true;
  const ok = await applyFriendUpdate(friend, {
    remark: remarkEditor.value.trim() || null,
    groupId: friend.groupId,
  });
  remarkEditor.saving = false;
  if (ok) {
    remarkEditor.visible = false;
  }
}

async function openChat(friend: FriendDto): Promise<void> {
  if (busy.value) {
    return;
  }
  busy.value = true;
  try {
    const sessionId = await chatApi.createPrivate(friend.userId);
    void router.push({ name: 'chat-detail', params: { sessionId } });
  } catch {
    // 失败提示由 http 拦截器统一 toast
  } finally {
    busy.value = false;
  }
}

async function removeFriend(friend: FriendDto): Promise<void> {
  try {
    await showConfirmDialog({
      title: '删除好友',
      message: `删除 ${displayName(friend)} 会同时解除双向好友关系，不影响关注。`,
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  try {
    await socialApi.deleteFriend(friend.userId);
    showToast('已删除');
    afterRelationChange();
  } catch {
    // 失败提示由 http 拦截器统一 toast
  }
}

async function block(friend: FriendDto): Promise<void> {
  try {
    await showConfirmDialog({
      title: '加入黑名单',
      message: `拉黑 ${displayName(friend)} 后，双方的关注和待处理的好友申请会解除，好友关系仍会保留。需要断开的联系要再单独删除好友。`,
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  try {
    await socialApi.blockUser(friend.userId);
    showToast('已拉黑');
    afterRelationChange();
  } catch {
    // 失败提示由 http 拦截器统一 toast
  }
}

/** 拉黑/删好友都会影响其它行的计数与档位，整页重取比本地剔除更稳 */
function afterRelationChange(): void {
  void reload();
  void loadGroups();
}

function goFind(): void {
  void router.push({ name: 'social-find' });
}

function goRequests(): void {
  void router.push({ name: 'social-requests' });
}

function goGroups(): void {
  void router.push({ name: 'social-groups' });
}

function goBlocks(): void {
  void router.push({ name: 'social-blocks' });
}
</script>

<template>
  <div class="friends-page">
    <van-nav-bar title="好友" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="goRequests">申请</span>
      </template>
    </van-nav-bar>

    <header class="friends-head">
      <div class="chip-scroll">
        <button
          v-for="chip in chips"
          :key="chip.key || 'all'"
          type="button"
          class="chip chip--filter"
          :class="{ 'chip--on': activeKey === chip.key }"
          @click="selectGroup(chip.key)"
        >
          {{ chip.name }}<span v-if="chip.count !== null" class="chip-count">{{ chip.count }}</span>
        </button>
        <button type="button" class="chip chip--ghost" @click="goFind">
          <van-icon name="search" size="13" /> 找人
        </button>
        <button type="button" class="chip chip--ghost" @click="goGroups">
          <van-icon name="label-o" size="13" /> 管理分组
        </button>
        <button type="button" class="chip chip--ghost" @click="goBlocks">
          <van-icon name="warning-o" size="13" /> 黑名单
        </button>
      </div>
      <p class="friends-summary">{{ activeName }} · 共 {{ totalCount }} 位好友</p>
    </header>

    <van-pull-refresh v-model="refreshing" @refresh="refresh">
      <StateBlock
        :loading="!loaded && !error"
        :error="error && !items.length"
        :empty="loaded && !error && !items.length"
        :empty-text="emptyText"
        @retry="reload()"
      >
        <van-list
          v-model:loading="loading"
          v-model:error="error"
          class="friends-list"
          :immediate-check="false"
          :finished="finished"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="load"
        >
          <div v-for="friend in items" :key="friend.userId" class="friend-row">
            <button type="button" class="friend-row__main" @click="openUser(friend)">
              <van-image
                v-if="friend.avatar"
                round
                width="48"
                height="48"
                :src="friend.avatar"
                fit="cover"
              />
              <span v-else class="friend-avatar">{{ displayName(friend).slice(0, 1) }}</span>
              <span class="friend-main">
                <span class="friend-name-line">
                  <strong>{{ displayName(friend) }}</strong>
                  <span v-if="tagOf(friend)" class="chip chip--tag">{{ tagOf(friend) }}</span>
                </span>
                <small>
                  @{{ friend.account }}<template v-if="friend.remark"> · 备注 {{ friend.remark }}</template>
                </small>
              </span>
            </button>
            <button
              type="button"
              class="friend-row__more"
              aria-label="更多操作"
              @click.stop="openActions(friend)"
            >
              <van-icon name="ellipsis" size="20" />
            </button>
          </div>
        </van-list>
      </StateBlock>
    </van-pull-refresh>

    <van-action-sheet
      v-model:show="sheetVisible"
      :title="sheetFriend ? displayName(sheetFriend) : '好友操作'"
      :actions="actionList"
      cancel-text="取消"
      close-on-click-action
      @select="onActionSelect"
    />

    <van-popup v-model:show="groupPickerVisible" position="bottom" round safe-area-inset-bottom>
      <div class="friends-picker">
        <h2 class="friends-picker-title">设置分组</h2>
        <button
          v-for="option in groupOptions"
          :key="option.key || 'ungrouped'"
          type="button"
          class="friends-picker-row"
          :class="{ 'friends-picker-row--on': (sheetFriend?.groupId ?? '') === option.key }"
          @click="pickGroup(option.key)"
        >
          {{ option.name }}
          <van-icon v-if="(sheetFriend?.groupId ?? '') === option.key" name="success" class="friends-picker-check" />
        </button>
        <p class="friends-picker-foot">新建或改名请进入<button type="button" class="friends-picker-link" @click="groupPickerVisible = false; goGroups()">分组管理</button></p>
      </div>
    </van-popup>

    <van-popup v-model:show="remarkEditor.visible" position="bottom" round safe-area-inset-bottom>
      <div class="friends-editor">
        <h2 class="friends-editor-title">修改备注</h2>
        <van-field
          v-model="remarkEditor.value"
          label="备注"
          placeholder="留空即清除备注"
        />
        <div class="friends-editor-actions">
          <van-button block :disabled="remarkEditor.saving" @click="remarkEditor.visible = false">取消</van-button>
          <van-button block type="primary" :loading="remarkEditor.saving" @click="submitRemark">保存</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.friends-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

.nav-action {
  font-size: 14px;
  color: var(--h5-text-secondary);
}

.friends-head {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-xs);
  background: var(--h5-card);
  border-bottom: 1px solid var(--h5-hairline);
}

.chip-scroll {
  display: flex;
  gap: var(--h5-gap-sm);
  padding: 0 var(--h5-gap-lg);
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.chip-scroll::-webkit-scrollbar {
  display: none;
}

.chip--filter {
  flex: none;
  height: 36px;
  padding: 0 var(--h5-gap-md);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.chip--filter:active {
  background: var(--h5-fill);
}

.chip--on {
  border-color: transparent;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-weight: 600;
}

.chip-count {
  margin-left: var(--h5-gap-xs);
  font-size: 12px;
}

.chip--ghost {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--h5-gap-xs);
  height: 36px;
  padding: 0 var(--h5-gap-md);
  border: 1px dashed var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.chip--ghost:active {
  background: var(--h5-fill);
}

.chip--tag {
  flex: none;
  padding: 0 var(--h5-gap-sm);
  background: var(--h5-fill);
  border-radius: var(--h5-radius-chip);
  color: var(--h5-text-secondary);
  font-size: 11px;
  line-height: 18px;
}

.friends-summary {
  margin: var(--h5-gap-sm) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}


.friends-list {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.friend-row {
  display: flex;
  align-items: center;
  min-height: 68px;
  padding-right: var(--h5-gap-md);
}

.friend-row + .friend-row {
  border-top: 1px solid var(--h5-hairline);
}

.friend-row__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--h5-gap-md);
  min-width: 0;
  padding: 10px var(--h5-gap-md);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.friend-row__main:active {
  background: var(--h5-fill);
}

.friend-row__main :deep(.van-image) {
  flex: none;
}

.friend-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-weight: 600;
}

.friend-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.friend-name-line {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.friend-name-line strong {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.friend-main small {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.friend-row__more {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--h5-text-secondary);
}

.friend-row__more:active {
  background: var(--h5-fill);
}

.friends-picker,
.friends-editor {
  padding: var(--h5-gap-lg);
}

.friends-picker-title,
.friends-editor-title {
  margin: 0 0 var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.friends-picker-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 44px;
  padding: 0 var(--h5-gap-xs);
  border: 0;
  border-bottom: 1px solid var(--h5-hairline);
  background: transparent;
  color: var(--h5-text);
  font-size: 14px;
  text-align: left;
}

.friends-picker-row:active {
  background: var(--h5-fill);
}

.friends-picker-row--on {
  color: var(--h5-primary);
  font-weight: 600;
}

.friends-picker-check {
  flex: none;
}

.friends-picker-foot {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 20px;
}

.friends-picker-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font-size: 12px;
}

.friends-editor :deep(.van-field) {
  padding: var(--h5-gap-sm) 0;
}

.friends-editor-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-lg);
}

.friends-editor-actions .van-button {
  height: 44px;
}
</style>
