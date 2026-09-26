<script setup lang="ts">
import { computed, ref } from 'vue';

const props = defineProps<{
  displayName: string;
  account: string;
  userId: string;
  avatar: string;
  /** null 表示尚未取到，不拿 0 冒充空数据 */
  followingCount: number | null;
  followerCount: number | null;
  postCount: number | null;
  remark: string;
  genderLabel: string;
  joinedLabel: string;
  isMe: boolean;
  isFollowing: boolean;
  followText: string;
  followBusy: boolean;
  chatBusy: boolean;
}>();

const emit = defineEmits<{
  toggleFollow: [];
  openChat: [];
  openEditProfile: [];
  openFollowList: [type: 'following' | 'followers'];
}>();

const remarkOpen = ref(false);
/** 约两行以上才给展开/收起，短签名不占按钮位 */
const remarkLong = computed(() => props.remark.length > 42);
</script>

<template>
  <section class="sheet user-sheet">
    <div class="user-avatar">
      <van-image
        v-if="avatar"
        class="avatar-ring"
        round
        width="64"
        height="64"
        :src="avatar"
        fit="cover"
      />
      <span v-else class="avatar-fb avatar-ring user-avatar-fallback">
        {{ displayName.slice(0, 1) }}
      </span>
    </div>

    <!-- 老项目 user-card-follow：三列统计压在浮出头像右侧，列间竖细线 -->
    <div class="stat-row user-stats">
      <button type="button" class="stat" @click="emit('openFollowList', 'following')">
        <b class="num">{{ followingCount ?? '-' }}</b>
        关注
      </button>
      <button type="button" class="stat" @click="emit('openFollowList', 'followers')">
        <b class="num">{{ followerCount ?? '-' }}</b>
        粉丝
      </button>
      <div class="stat">
        <b class="num">{{ postCount ?? '-' }}</b>
        动态
      </div>
    </div>

    <header class="user-tags">
      <h1 class="user-name">{{ displayName }}</h1>
      <van-button
        v-if="!isMe"
        class="user-action"
        round
        :type="isFollowing ? 'default' : 'primary'"
        :loading="followBusy"
        @click="emit('toggleFollow')"
      >
        {{ followText }}
      </van-button>
    </header>

    <div v-if="remark" class="user-remark">
      <p class="user-remark-text" :class="{ 'user-remark-text--omit': remarkLong && !remarkOpen }">
        {{ remark }}
      </p>
      <button v-if="remarkLong" type="button" class="user-remark-toggle" @click="remarkOpen = !remarkOpen">
        {{ remarkOpen ? '收起' : '展开' }}
      </button>
    </div>

    <!-- 老项目 user-card-info：信息标签行，动作按钮靠右 -->
    <div class="user-info">
      <span class="chip user-account">{{ account ? `@${account}` : '用户' }}</span>
      <span class="chip">UID:{{ userId.slice(0, 8) }}</span>
      <span v-if="genderLabel" class="chip">{{ genderLabel }}</span>
      <span v-if="joinedLabel" class="chip">{{ joinedLabel }}</span>
      <van-button
        v-if="!isMe"
        class="user-chat"
        round
        size="small"
        :loading="chatBusy"
        @click="emit('openChat')"
      >
        私信
      </van-button>
      <van-button v-else class="user-chat" round size="small" @click="emit('openEditProfile')">
        编辑资料
      </van-button>
    </div>
  </section>
</template>

<style scoped>
.user-avatar {
  position: absolute;
  top: -40px;
  left: var(--h5-gap-md);
}

.user-avatar :deep(.van-image) {
  display: block;
}

.user-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  font-size: 26px;
}

/* 头像浮在面板外，统计行只留等宽缩进（老项目 margin-left 6.2rem） */
.user-stats {
  min-height: 44px;
  padding-left: 76px;
}

.user-tags {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
}

.user-name {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: 17px;
  font-weight: 600;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-action {
  flex: none;
  min-width: 88px;
}

.user-remark {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.user-remark-text {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.user-remark-text--omit {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.user-remark-toggle {
  flex: none;
  margin-left: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font-size: 13px;
  line-height: 20px;
}

.user-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
}

.user-account {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-chat {
  flex: none;
  margin-left: auto;
  min-width: 64px;
}
</style>
