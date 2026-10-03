<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { SocialUserDto } from '@/types/social';
import { FIND_FRIEND_ACTION_TEXT, findFriendAction, followActionText, socialUserDisplayName } from '@/utils/social';

const router = useRouter();
const goBack = useNavBack();

const keywordInput = ref('');
/** 点搜索后才生效的关键字；空串即浏览全量用户，与服务端「keyword 省略 = 不过滤」对齐 */
const keyword = ref('');
/** 同一时间只允许一行的关注在提交 */
const followBusyId = ref('');

const editor = reactive({
  visible: false,
  target: null as SocialUserDto | null,
  message: '',
  busy: false,
});

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<SocialUserDto>((pageIndex, pageSize) =>
    socialApi.searchUsers({ pageIndex, pageSize, keyword: keyword.value || undefined }),
  );

const emptyText = computed(() =>
  keyword.value ? `没有匹配「${keyword.value}」的用户，换个关键词试试` : '暂时没有可展示的用户',
);

onMounted(() => {
  void reload();
});

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
  void reload();
}

function displayName(item: SocialUserDto): string {
  return socialUserDisplayName(item);
}

function addText(item: SocialUserDto): string {
  return FIND_FRIEND_ACTION_TEXT[findFriendAction(item)];
}

function openRequests(): void {
  void router.push({ name: 'social-requests' });
}

/** 已由服务端内联的状态：好友只读、已申请不可再点、对方申请过就引导去处理页 */
function onAddClick(item: SocialUserDto): void {
  if (findFriendAction(item) === 'incoming') {
    openRequests();
    return;
  }
  openRequest(item);
}

function openUser(item: SocialUserDto): void {
  void router.push({ name: 'user-home', params: { userId: item.userId } });
}

/** 搜索行已内联关系标记且服务端排除了本人，成功后本地翻转即可，不逐行补查状态 */
async function toggleFollow(item: SocialUserDto): Promise<void> {
  if (followBusyId.value) {
    return;
  }
  followBusyId.value = item.userId;
  try {
    if (item.isFollowing) {
      await socialApi.unfollow(item.userId);
      item.isFollowing = false;
      showToast('已取消关注');
    } else {
      await socialApi.follow(item.userId);
      item.isFollowing = true;
      showToast('已关注');
    }
  } catch {
    // 拉黑关系等失败由 http 拦截器统一 toast 服务端文案
  } finally {
    followBusyId.value = '';
  }
}

function openRequest(item: SocialUserDto): void {
  editor.target = item;
  editor.message = '';
  editor.visible = true;
}

async function submitRequest(): Promise<void> {
  const target = editor.target;
  if (!target || editor.busy) {
    return;
  }
  editor.busy = true;
  try {
    // 200 + 裸 Guid，不消费返回值；已是好友/已有待处理申请/拉黑关系由服务端报错、拦截器 toast
    await socialApi.sendFriendRequest(target.userId, editor.message.trim() || undefined);
    target.hasPendingRequestFromMe = true;
    target.hasPendingRequestToMe = false;
    showToast('申请已发送');
    editor.visible = false;
  } catch {
    // 失败提示由 http 拦截器统一 toast
  } finally {
    editor.busy = false;
  }
}
</script>

<template>
  <div class="find-page">
    <van-nav-bar title="找人" left-arrow fixed placeholder @click-left="goBack" />

    <header class="find-search">
      <van-search
        v-model="keywordInput"
        shape="round"
        placeholder="搜索账号、名字或昵称"
        @search="applySearch"
        @clear="applySearch"
      />
      <button type="button" class="find-search-btn" @click="applySearch">搜索</button>
    </header>

    <p v-if="loaded && !error && items.length" class="find-summary">共 {{ totalCount }} 位用户</p>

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
          class="find-list"
          :immediate-check="false"
          :finished="finished"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="load"
        >
          <div v-for="item in items" :key="item.userId" class="find-row">
            <button type="button" class="find-row__main" @click="openUser(item)">
              <van-image
                v-if="item.avatar"
                round
                width="48"
                height="48"
                :src="item.avatar"
                fit="cover"
              />
              <span v-else class="find-avatar">{{ displayName(item).slice(0, 1) }}</span>
              <span class="find-main">
                <span class="find-name-line">
                  <strong>{{ displayName(item) }}</strong>
                  <span v-if="item.isFriend" class="find-tag">好友</span>
                  <span v-else-if="item.isFollowedBy && !item.isFollowing" class="find-tag">已关注你</span>
                </span>
                <small>@{{ item.account }}</small>
              </span>
            </button>
            <span class="find-ops">
              <button
                type="button"
                class="find-btn"
                :class="{ 'find-btn--on': item.isFollowing }"
                @click="toggleFollow(item)"
              >
                {{ followBusyId === item.userId ? '处理中' : followActionText(item.isFollowing, item.isFollowedBy) }}
              </button>
              <button
                v-if="findFriendAction(item) !== 'friend'"
                type="button"
                class="find-btn find-btn--add"
                :disabled="findFriendAction(item) === 'sent'"
                @click="onAddClick(item)"
              >
                {{ addText(item) }}
              </button>
            </span>
          </div>
        </van-list>
      </StateBlock>
    </van-pull-refresh>

    <van-popup v-model:show="editor.visible" position="bottom" round safe-area-inset-bottom>
      <div class="find-editor">
        <h2 class="find-editor-title">
          发送好友申请{{ editor.target ? ` · ${displayName(editor.target)}` : '' }}
        </h2>
        <van-field
          v-model="editor.message"
          label="附言"
          type="textarea"
          rows="2"
          autosize
          placeholder="介绍一下自己（可留空）"
        />
        <div class="find-editor-actions">
          <van-button block :disabled="editor.busy" @click="editor.visible = false">取消</van-button>
          <van-button block type="primary" :loading="editor.busy" @click="submitRequest">发送申请</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.find-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

/* 吸在 46px 固定导航栏正下方，不遮住页面标题 */
.find-search {
  position: sticky;
  top: 46px;
  z-index: 2;
  display: flex;
  align-items: center;
  padding: var(--h5-gap-xs) var(--h5-gap-lg) var(--h5-gap-xs) 0;
  background: var(--h5-card);
  border-bottom: 1px solid var(--h5-hairline);
}

.find-search :deep(.van-search) {
  flex: 1;
  min-width: 0;
  padding: 0;
  background: transparent;
}

.find-search-btn {
  flex: none;
  height: 32px;
  margin-left: var(--h5-gap-sm);
  padding: 0 var(--h5-gap-md);
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-size: 13px;
  font-weight: 600;
}

.find-search-btn:active {
  opacity: 0.75;
}

.find-summary {
  margin: var(--h5-gap-sm) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.find-list {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.find-row {
  display: flex;
  align-items: center;
  min-height: 68px;
  padding-right: var(--h5-gap-md);
}

.find-row + .find-row {
  border-top: 1px solid var(--h5-hairline);
}

.find-row__main {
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

.find-row__main:active {
  background: var(--h5-fill);
}

.find-row__main :deep(.van-image) {
  flex: none;
}

.find-avatar {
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

.find-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.find-name-line {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.find-name-line strong {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.find-tag {
  flex: none;
  padding: 0 var(--h5-gap-sm);
  background: var(--h5-fill);
  border-radius: var(--h5-radius-chip);
  color: var(--h5-text-secondary);
  font-size: 11px;
  line-height: 18px;
}

.find-main small {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.find-ops {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: stretch;
  gap: var(--h5-gap-xs);
}

/* 与好友/关注列表同一中性口径：未关注描边、已关注灰底，加好友为描边主色按钮 */
.find-btn {
  min-width: 76px;
  height: 28px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.find-btn--on {
  border-color: transparent;
  background: var(--h5-fill);
  color: var(--h5-text-tertiary);
}

.find-btn:active {
  opacity: 0.7;
}

.find-btn--add {
  color: var(--h5-primary);
}

.find-btn--add:disabled {
  border-color: transparent;
  background: var(--h5-fill);
  color: var(--h5-text-tertiary);
}

.find-editor {
  padding: var(--h5-gap-lg);
}

.find-editor-title {
  margin: 0 0 var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.find-editor :deep(.van-field) {
  padding: var(--h5-gap-sm) 0;
}

.find-editor-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-lg);
}

.find-editor-actions .van-button {
  height: 44px;
}
</style>
