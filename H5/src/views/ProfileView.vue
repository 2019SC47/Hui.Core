<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import * as blogApi from '@/api/modules/blog';
import * as diskApi from '@/api/modules/disk';
import * as forumApi from '@/api/modules/forum';
import * as mallApi from '@/api/modules/mall';
import * as memberApi from '@/api/modules/member';
import * as notificationApi from '@/api/modules/notification';
import * as podcastApi from '@/api/modules/podcast';
import * as socialApi from '@/api/modules/social';
import * as spaceApi from '@/api/modules/space';
import * as videoApi from '@/api/modules/video';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import { useProfileStore } from '@/stores/profile';
import { formatBytes } from '@/utils/disk';
import { pendingRequestCount } from '@/utils/social';

const router = useRouter();
const auth = useAuthStore();
const profileStore = useProfileStore();

const loading = ref(false);
const error = ref(false);
/** 老项目 hero 下的四列统计：动态 / 关注 / 粉丝（等级无接口，不做） */
const counts = ref<{ posts: number; following: number; followers: number } | null>(null);
const topicCount = ref(0);
/** Core 的 /blog/mine 含草稿与隐藏文章，只取总数做入口副标题 */
const blogCount = ref(0);
/** /videos/mine 含草稿，与博客入口同样只取总数 */
const videoCount = ref(0);
/** 播客订阅数，入口副标题用 */
const subscribeCount = ref(0);
/** 会员资产概要：余额 / 积分 / 今日签到，会员中心入口副标题用 */
const member = ref<{ balance: number; points: number; checkedInToday: boolean } | null>(null);
/** 购物车件数，入口角标用 */
const cartCount = ref(0);
/** 商品收藏数，入口副标题用 */
const favoriteCount = ref(0);
/** 通知未读数，通知中心入口角标与副标题用 */
const unreadCount = ref(0);
/** 好友体系概要：分组+未分组计数、待处理申请数，取不到只让对应入口副标题留空 */
const friendSummary = ref<{ total: number; groups: number } | null>(null);
const pendingRequests = ref(0);
/** 网盘用量，网盘入口副标题用；取不到不影响其它入口 */
const diskUsage = ref<diskApi.DiskUsageDto | null>(null);

const profile = computed(() => profileStore.profile);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    await profileStore.load(true);
    const data = profileStore.profile;
    const userId = data?.userId ?? auth.userId;
    const [postPage, topicPage, stats, blogPage, videoPage, subscribePage] = await Promise.all([
      // 只要总数，取最小页；老项目这两个数字分别通向动态与主题列表
      spaceApi.getPosts({ pageIndex: 1, pageSize: 1, userId }),
      forumApi.getTopics({ pageIndex: 1, pageSize: 1, authorId: userId }),
      socialApi.getFollowStats(userId),
      blogApi.getMine(1, 1),
      videoApi.getMine({ pageIndex: 1, pageSize: 1 }),
      podcastApi.getSubscriptions(1, 1),
    ]);
    counts.value = {
      posts: postPage.totalCount,
      following: stats.followingCount,
      followers: stats.followerCount,
    };
    topicCount.value = topicPage.totalCount;
    blogCount.value = blogPage.totalCount;
    videoCount.value = videoPage.totalCount;
    subscribeCount.value = subscribePage.totalCount;

    // 会员 / 商城概要独立兜底：任一失败只让对应入口副标题留空，不整体报错
    const [memberProfile, cart, favoritePage, unread, disk, groupSummary, receivedRequests] =
      await Promise.all([
        memberApi.getProfile().catch(() => null),
        mallApi.getCart().catch(() => []),
        mallApi.getFavorites(1, 1).catch(() => null),
        notificationApi.getUnreadCount().catch(() => 0),
        diskApi.getUsage().catch(() => null),
        socialApi.getGroupSummary().catch(() => null),
        socialApi.getReceivedRequests().catch(() => []),
      ]);
    if (memberProfile) {
      member.value = {
        balance: memberProfile.balance,
        points: memberProfile.points,
        checkedInToday: memberProfile.checkedInToday,
      };
    }
    cartCount.value = cart.length;
    favoriteCount.value = favoritePage?.totalCount ?? 0;
    unreadCount.value = unread;
    diskUsage.value = disk;
    if (groupSummary) {
      friendSummary.value = {
        total:
          groupSummary.ungroupedCount +
          groupSummary.groups.reduce((sum, group) => sum + group.friendCount, 0),
        groups: groupSummary.groups.length,
      };
    }
    pendingRequests.value = pendingRequestCount(receivedRequests);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function onLogout() {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '退出后需要重新登录才能使用。',
      confirmButtonText: '退出',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  await auth.logout();
  profileStore.clear();
  showToast('已退出登录');
  await router.replace({ name: 'login' });
}

function goHome(tab?: 'topics') {
  void router.push({
    name: 'user-home',
    params: { userId: auth.userId },
    query: tab ? { tab } : {},
  });
}
</script>

<template>
  <div class="profile-page">
    <header class="cover profile-cover">
      <div class="page-head">
        <h1 class="page-title">我的</h1>
      </div>
    </header>

    <StateBlock :loading="loading" :error="error" :empty="!profile" @retry="load">
      <template v-if="profile">
        <section class="sheet profile-sheet">
          <div class="profile-avatar">
            <van-image
              v-if="profile.avatar"
              class="avatar-ring"
              round
              width="64"
              height="64"
              :src="profile.avatar"
              fit="cover"
            />
            <span v-else class="avatar-fb avatar-ring profile-avatar-fallback">
              {{ (profile.nickname || profile.account).slice(0, 1) }}
            </span>
          </div>

          <header class="profile-tags">
            <h1 class="profile-name">{{ profile.nickname || profile.account }}</h1>
            <span class="chip profile-account">@{{ profile.account }}</span>
          </header>

          <p v-if="profile.bio" class="profile-remark">{{ profile.bio }}</p>

          <!-- 老项目 user-info-col-s：数字在上、标签在下，列间竖细线；未就绪显示 - 不显示 0 -->
          <div class="stat-row profile-stats">
            <button type="button" class="stat" @click="goHome()">
              <b class="num">{{ counts?.posts ?? '-' }}</b>
              动态
            </button>
            <button
              type="button"
              class="stat"
              @click="router.push({ name: 'user-follow-list', params: { userId: profile.userId, type: 'following' } })"
            >
              <b class="num">{{ counts?.following ?? '-' }}</b>
              关注
            </button>
            <button
              type="button"
              class="stat"
              @click="router.push({ name: 'user-follow-list', params: { userId: profile.userId, type: 'followers' } })"
            >
              <b class="num">{{ counts?.followers ?? '-' }}</b>
              粉丝
            </button>
          </div>
        </section>

        <div class="profile-content">
          <!-- 老项目 card-info 首行：两格入口 + 1px 竖分割线 -->
          <div class="duo">
            <button type="button" class="duo__cell" @click="goHome()">
              <van-icon name="orders-o" size="22" class="duo__icon" />
              <span class="duo__main">
                <span class="duo__title">我的动态</span>
                <span class="duo__sub">{{ counts ? `${counts.posts} 条` : '加载中' }}</span>
              </span>
              <van-icon name="arrow" class="duo__arrow" />
            </button>
            <div class="duo__split" />
            <button type="button" class="duo__cell" @click="goHome('topics')">
              <van-icon name="edit" size="22" class="duo__icon" />
              <span class="duo__main">
                <span class="duo__title">我的主题</span>
                <span class="duo__sub">{{
                  counts ? (topicCount ? `${topicCount} 篇` : '还没有发布') : '加载中'
                }}</span>
              </span>
              <van-icon name="arrow" class="duo__arrow" />
            </button>
          </div>

          <h2 class="section-head">账号信息</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'profile-edit' }">
              <van-icon name="contact" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">编辑资料</p>
                <p class="row__desc">昵称、名字、性别、生日、简介与头像</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'profile-security' }">
              <van-icon name="shield-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">账号安全</p>
                <p class="row__desc">修改密码与撤销其它设备的登录</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <div class="row">
              <div class="row__main">
                <p class="row__title">用户名</p>
              </div>
              <span class="row__aside">{{ profile.name || '未设置' }}</span>
            </div>
            <div class="row">
              <div class="row__main">
                <p class="row__title">语言</p>
              </div>
              <span class="row__aside">{{ profile.language || '默认' }}</span>
            </div>
            <div class="row">
              <div class="row__main">
                <p class="row__title">UID</p>
              </div>
              <span class="row__aside">{{ profile.userId.slice(0, 8) }}</span>
            </div>
          </div>

          <h2 class="section-head profile-next">我的内容</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'notifications' }">
              <van-badge :content="unreadCount || ''">
                <i class="iconfont icon-xiaoxi row-icon" />
              </van-badge>
              <div class="row__main">
                <p class="row__title">通知中心</p>
                <p class="row__desc">
                  {{ unreadCount ? `${unreadCount} 条未读` : '点赞、评论、关注与系统消息' }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'user-home', params: { userId: profile.userId } }">
              <van-icon name="manager-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">个人主页</p>
                <p class="row__desc">查看我发布的动态、主题与文章</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'blog', query: { scope: 'mine' } }">
              <van-icon name="notes-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的博客</p>
                <p class="row__desc">{{ blogCount ? `${blogCount} 篇文章与草稿` : '还没有写过文章' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'video', query: { scope: 'mine' } }">
              <van-icon name="video-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的视频</p>
                <p class="row__desc">{{ videoCount ? `${videoCount} 个投稿与草稿` : '还没有投过稿' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'podcast-mine' }">
              <van-icon name="music-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的播客</p>
                <p class="row__desc">我创建的专辑与单集维护（草稿不进全站列表，入口里列不出来）</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'podcast', query: { scope: 'subscriptions' } }">
              <van-icon name="bookmark-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">播客订阅</p>
                <p class="row__desc">{{ subscribeCount ? `订阅了 ${subscribeCount} 个专辑` : '还没有订阅播客' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'favorites' } }">
              <van-icon name="star-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的收藏</p>
                <p class="row__desc">文章、主题、动态与视频的收藏记录</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'favorite-folders' }">
              <van-icon name="records-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">收藏夹</p>
                <p class="row__desc">给文章、主题、动态和视频分组整理</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'likes' } }">
              <van-icon name="like-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的点赞</p>
                <p class="row__desc">点赞过哪些内容</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'history' } }">
              <van-icon name="clock-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">浏览记录</p>
                <p class="row__desc">最近看过的内容，同一内容只留最后一次</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-replies' }">
              <van-icon name="chat-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的回复</p>
                <p class="row__desc">发出去的评论与回复</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-drafts' }">
              <van-icon name="document-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">草稿箱</p>
                <p class="row__desc">没写完的文章与视频，点进去继续编辑</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'forum-subscribed' }">
              <van-icon name="bag-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">订阅的版块</p>
                <p class="row__desc">在论坛版块里点“订阅版块”收进来</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'forum-favorites' }">
              <van-icon name="star-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">论坛收藏</p>
                <p class="row__desc">收藏过的论坛主题</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head profile-next">社交关系</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'social-friends' }">
              <van-icon name="friends-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的好友</p>
                <p class="row__desc">
                  {{
                    friendSummary
                      ? `${friendSummary.total} 位好友 · ${friendSummary.groups} 个分组`
                      : '好友、分组与黑名单'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-find' }">
              <van-icon name="search" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">找人</p>
                <p class="row__desc">搜索用户，加好友或关注</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-requests' }">
              <van-badge :content="pendingRequests || ''">
                <van-icon name="add-o" size="20" class="row-icon" />
              </van-badge>
              <div class="row__main">
                <p class="row__title">好友申请</p>
                <p class="row__desc">
                  {{ pendingRequests ? `${pendingRequests} 条待处理` : '收到的与发出的好友申请' }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-groups' }">
              <van-icon name="label-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">联系人分组</p>
                <p class="row__desc">给好友分组归类，改名与删除</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-blocks' }">
              <van-icon name="lock" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">黑名单</p>
                <p class="row__desc">拉黑后对方无法关注你或向你发好友申请</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head profile-next">工具</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'disk' }">
              <van-icon name="apps-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的网盘</p>
                <p class="row__desc">
                  {{
                    diskUsage
                      ? `${diskUsage.fileCount} 个文件 · 已用 ${formatBytes(diskUsage.totalBytes)}`
                      : '存文件、回收站与分享链接'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head profile-next">会员商城</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'member' }">
              <i class="iconfont icon-gerenzhongxin row-icon" />
              <div class="row__main">
                <p class="row__title">会员中心</p>
                <p class="row__desc">
                  {{
                    member
                      ? `余额 ¥${member.balance.toFixed(2)} · ${member.points} 积分 · ${member.checkedInToday ? '今日已签到' : '今天还没签到'}`
                      : '余额、积分、成长等级与每日签到'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-orders' }">
              <van-icon name="send-gift-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的订单</p>
                <p class="row__desc">查看订单状态、付款与确认收货</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-after-sales' }">
              <van-icon name="after-sale" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">售后记录</p>
                <p class="row__desc">查看退款申请进度、管理员结论与取消申请</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-cart' }">
              <van-badge :content="cartCount || ''">
                <van-icon name="shopping-cart-o" size="20" class="row-icon" />
              </van-badge>
              <div class="row__main">
                <p class="row__title">购物车</p>
                <p class="row__desc">{{ cartCount ? `${cartCount} 件待结算` : '还没有加购商品' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-favorites' }">
              <van-icon name="like-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">我的收藏</p>
                <p class="row__desc">{{ favoriteCount ? `收藏了 ${favoriteCount} 件商品` : '还没有收藏商品' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-addresses' }">
              <van-icon name="location-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">收货地址</p>
                <p class="row__desc">管理下单用的收货人、电话与地址</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall' }">
              <i class="iconfont icon-shangcheng row-icon" />
              <div class="row__main">
                <p class="row__title">去逛逛会员商城</p>
                <p class="row__desc">IP 专区、新品首发与预售定金</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <van-button class="profile-logout" block round @click="onLogout">退出登录</van-button>
        </div>
      </template>
    </StateBlock>
  </div>
</template>

<style scoped>
.profile-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.profile-cover {
  min-height: var(--h5-cover);
  padding-bottom: 36px;
}

/* 居中浮出头像，统计与签名依次向下（老项目 user-info 结构） */
.profile-sheet {
  padding-bottom: var(--h5-gap-lg);
  text-align: center;
}

.profile-avatar {
  position: absolute;
  top: -40px;
  left: 50%;
  transform: translateX(-50%);
}

.profile-avatar :deep(.van-image) {
  display: block;
}

.profile-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  font-size: 26px;
}

.profile-tags {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
  padding-top: var(--h5-gap-xl);
}

.profile-name {
  margin: 0;
  overflow: hidden;
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-account {
  flex: none;
  max-width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-remark {
  margin: var(--h5-gap-sm) auto 0;
  max-width: 22em;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.profile-stats {
  margin-top: var(--h5-gap-md);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.profile-content {
  padding: 0 var(--h5-gap-lg);
}

.duo {
  display: flex;
  align-items: stretch;
  margin-top: var(--h5-gap-lg);
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.duo__cell {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-height: 60px;
  padding: var(--h5-gap-md);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.duo__cell:active {
  background: var(--h5-fill);
}

.duo__split {
  flex: none;
  width: 1px;
  margin: 14px 0;
  background: var(--h5-hairline);
}

.duo__icon {
  flex: none;
  color: var(--h5-text-secondary);
}

.duo__main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
}

.duo__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.duo__sub {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.duo__arrow {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.profile-content .section-head {
  margin: var(--h5-gap-lg) 0 var(--h5-gap-sm);
  font-size: 14px;
}

.profile-next {
  margin-top: var(--h5-gap-lg);
}

.row-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

i.iconfont.row-icon {
  font-size: 20px;
}

.row-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}

.profile-logout {
  margin-top: var(--h5-gap-xl);
  color: #ee0a24;
}
</style>
