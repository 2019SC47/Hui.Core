<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import * as activityApi from '@/api/modules/activity';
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
import { useThemeStore } from '@/stores/theme';
import { formatBytes } from '@/utils/disk';
import { totalCountOf } from '@/utils/activityCount';
import { pendingRequestCount } from '@/utils/social';

const router = useRouter();
const auth = useAuthStore();
const profileStore = useProfileStore();
const theme = useThemeStore();
const themeVisible = ref(false);

/** 当前外观摘要：模式 + 主题色，展示在「外观」行右侧 */
const appearanceSummary = computed(() => {
  const mode = theme.modeLabels.find((item) => item.value === theme.mode)?.label ?? '深色';
  return `${mode} · ${theme.accentLabel}`;
});

const loading = ref(false);
const error = ref(false);
/** 老项目 hero 下的四列统计：动态 / 关注 / 粉丝（等级无接口，不做）。关注与粉丝取不到时留 '-'，不显示 0 */
const counts = ref<{ posts: number; following: number | null; followers: number | null } | null>(null);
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
/** 跨类型活动聚合计数（点赞/收藏/浏览）：总数口径与动态列表页一致，取不到留空不报错 */
const activityCounts = ref<{ likes: number | null; favorites: number | null; history: number | null }>({
  likes: null,
  favorites: null,
  history: null,
});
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
    const [postPage, topicPage, blogPage, videoPage, subscribePage] = await Promise.all([
      // 只要总数，取最小页；老项目这两个数字分别通向动态与主题列表
      spaceApi.getPosts({ pageIndex: 1, pageSize: 1, userId }),
      forumApi.getTopics({ pageIndex: 1, pageSize: 1, authorId: userId }),
      blogApi.getMine(1, 1),
      videoApi.getMine({ pageIndex: 1, pageSize: 1 }),
      podcastApi.getSubscriptions(1, 1),
    ]);
    topicCount.value = topicPage.totalCount;
    blogCount.value = blogPage.totalCount;
    videoCount.value = videoPage.totalCount;
    subscribeCount.value = subscribePage.totalCount;

    // 会员 / 商城概要独立兜底：任一失败只让对应入口副标题留空，不整体报错
    const [memberProfile, cart, favoritePage, unread, disk, groupSummary, receivedRequests, likeCnt, favCnt, historyCnt, followStats] =
      await Promise.all([
        memberApi.getProfile().catch(() => null),
        mallApi.getCart().catch(() => []),
        mallApi.getFavorites(1, 1).catch(() => null),
        notificationApi.getUnreadCount().catch(() => 0),
        diskApi.getUsage().catch(() => null),
        socialApi.getGroupSummary().catch(() => null),
        socialApi.getReceivedRequests().catch(() => []),
        activityApi.getLikeCounts().catch(() => null),
        activityApi.getFavoriteCounts().catch(() => null),
        activityApi.getHistoryCounts().catch(() => null),
        // 社交计数挂在这里：一个副指标失败不该让整页进错误态
        socialApi.getFollowStats(userId).catch(() => null),
      ]);
    counts.value = {
      posts: postPage.totalCount,
      following: followStats?.followingCount ?? null,
      followers: followStats?.followerCount ?? null,
    };
    activityCounts.value = {
      likes: totalCountOf(likeCnt),
      favorites: totalCountOf(favCnt),
      history: totalCountOf(historyCnt),
    };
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

/**
 * 页面在后台停留期间收不到通知推送，回到前台补一次未读数即可；
 * 其余入口的计数变化慢，不为它们重放整页 11 个请求。
 */
async function refreshUnreadCount() {
  if (!auth.isLogin) return;
  try {
    unreadCount.value = await notificationApi.getUnreadCount();
  } catch {
    // 失败保留上一次数字，不把角标误清成 0
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    void refreshUnreadCount();
  }
}

onMounted(() => {
  void load();
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
});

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
    <header class="profile-cover cover-grad--sunset" />

    <StateBlock :loading="loading" :error="error" :empty="!profile" @retry="load" empty-text="个人资料不存在或已被注销">
      <template v-if="profile">
        <section class="profile-head">
          <div class="profile-avatar">
            <van-image
              v-if="profile.avatar"
              class="avatar-ring"
              round
              width="88"
              height="88"
              :src="profile.avatar"
              fit="cover"
            />
            <span v-else class="avatar-fb avatar-ring profile-avatar-fallback">
              {{ (profile.nickname || profile.account).slice(0, 1) }}
            </span>
          </div>

          <h1 class="profile-name">{{ profile.nickname || profile.account }}</h1>
          <p class="profile-account">@{{ profile.account }}</p>
          <p v-if="profile.bio" class="profile-remark">{{ profile.bio }}</p>

          <!-- 老项目 user-info-col-s：数字在上、标签在下；参考图为居中三列 -->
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

          <router-link class="profile-edit" :to="{ name: 'profile-edit' }">
            <van-icon name="edit" />
            编辑资料
          </router-link>
        </section>

        <div class="profile-content">
          <div class="row-list">
            <button type="button" class="row row-button" @click="goHome()">
              <van-icon class="row-icon" name="orders-o" />
              <div class="row__main">
                <p class="row__title">我的动态</p>
              </div>
              <span class="row__aside">{{ counts ? `${counts.posts} 条` : '' }}</span>
              <van-icon name="arrow" class="row-arrow" />
            </button>
            <button type="button" class="row row-button" @click="goHome('topics')">
              <van-icon class="row-icon" name="edit" />
              <div class="row__main">
                <p class="row__title">我的主题</p>
              </div>
              <span class="row__aside">{{ counts ? (topicCount ? `${topicCount} 篇` : '还没有发布') : '' }}</span>
              <van-icon name="arrow" class="row-arrow" />
            </button>
          </div>

          <h2 class="section-head">账号</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'profile-security' }">
              <van-icon class="row-icon" name="shield-o" />
              <div class="row__main">
                <p class="row__title">账号安全</p>
                <p class="row__desc">修改密码与撤销其它设备的登录</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <div class="row">
              <van-icon class="row-icon" name="user-o" />
              <div class="row__main">
                <p class="row__title">用户名</p>
              </div>
              <span class="row__aside">{{ profile.name || '未设置' }}</span>
            </div>
            <div class="row">
              <van-icon class="row-icon" name="setting-o" />
              <div class="row__main">
                <p class="row__title">语言</p>
              </div>
              <span class="row__aside">{{ profile.language || '默认' }}</span>
            </div>
            <div class="row">
              <van-icon class="row-icon" name="label-o" />
              <div class="row__main">
                <p class="row__title">UID</p>
              </div>
              <span class="row__aside">{{ profile.userId.slice(0, 8) }}</span>
            </div>
          </div>

          <h2 class="section-head">我的内容</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'notifications' }">
              <van-badge :content="unreadCount || ''">
                <van-icon class="row-icon" name="bell" />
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
              <van-icon class="row-icon" name="manager-o" />
              <div class="row__main">
                <p class="row__title">个人主页</p>
                <p class="row__desc">我发布的动态、主题与文章</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'blog', query: { scope: 'mine' } }">
              <van-icon class="row-icon" name="notes-o" />
              <div class="row__main">
                <p class="row__title">我的博客</p>
                <p class="row__desc">{{ blogCount ? `${blogCount} 篇文章与草稿` : '还没有写过文章' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'video', query: { scope: 'mine' } }">
              <van-icon class="row-icon" name="video-o" />
              <div class="row__main">
                <p class="row__title">我的视频</p>
                <p class="row__desc">{{ videoCount ? `${videoCount} 个投稿与草稿` : '还没有投过稿' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'podcast-mine' }">
              <van-icon class="row-icon" name="music-o" />
              <div class="row__main">
                <p class="row__title">我的播客</p>
                <p class="row__desc">我创建的专辑与单集维护</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'podcast', query: { scope: 'subscriptions' } }">
              <van-icon class="row-icon" name="bookmark-o" />
              <div class="row__main">
                <p class="row__title">播客订阅</p>
                <p class="row__desc">{{ subscribeCount ? `订阅了 ${subscribeCount} 个专辑` : '还没有订阅播客' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'favorites' } }">
              <van-icon class="row-icon" name="star-o" />
              <div class="row__main">
                <p class="row__title">我的收藏</p>
                <p class="row__desc">
                  {{
                    activityCounts.favorites != null
                      ? `已收藏 ${activityCounts.favorites} 条`
                      : '文章、主题、动态与视频的收藏'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'favorite-folders' }">
              <van-icon class="row-icon" name="records-o" />
              <div class="row__main">
                <p class="row__title">收藏夹</p>
                <p class="row__desc">给收藏内容分组整理</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'likes' } }">
              <van-icon class="row-icon" name="like-o" />
              <div class="row__main">
                <p class="row__title">我的点赞</p>
                <p class="row__desc">
                  {{ activityCounts.likes != null ? `点赞过 ${activityCounts.likes} 条` : '点赞过哪些内容' }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'history' } }">
              <van-icon class="row-icon" name="clock-o" />
              <div class="row__main">
                <p class="row__title">浏览记录</p>
                <p class="row__desc">
                  {{ activityCounts.history != null ? `浏览过 ${activityCounts.history} 条` : '最近看过的内容' }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-replies' }">
              <van-icon class="row-icon" name="chat-o" />
              <div class="row__main">
                <p class="row__title">我的回复</p>
                <p class="row__desc">发出去的评论与回复</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-drafts' }">
              <van-icon class="row-icon" name="document-o" />
              <div class="row__main">
                <p class="row__title">草稿箱</p>
                <p class="row__desc">没写完的文章与视频</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'forum-subscribed' }">
              <van-icon class="row-icon" name="bag-o" />
              <div class="row__main">
                <p class="row__title">订阅的版块</p>
                <p class="row__desc">在论坛版块里订阅的主题</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'forum-favorites' }">
              <van-icon class="row-icon" name="star-o" />
              <div class="row__main">
                <p class="row__title">论坛收藏</p>
                <p class="row__desc">收藏过的论坛主题</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'hashtags' }">
              <van-icon class="row-icon" name="fire-o" />
              <div class="row__main">
                <p class="row__title">话题广场</p>
                <p class="row__desc">博客、论坛、动态与视频按话题聚合</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'circles' }">
              <van-icon class="row-icon" name="friends-o" />
              <div class="row__main">
                <p class="row__title">圈子</p>
                <p class="row__desc">按兴趣加入圈子，与成员交流</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'hashtags', query: { scope: 'following' } }">
              <van-icon class="row-icon" name="follow" />
              <div class="row__main">
                <p class="row__title">我关注的话题</p>
                <p class="row__desc">关注过的话题与它们的新内容</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head">社交</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'social-friends' }">
              <van-icon class="row-icon" name="friends-o" />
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
              <van-icon class="row-icon" name="search" />
              <div class="row__main">
                <p class="row__title">找人</p>
                <p class="row__desc">搜索用户，加好友或关注</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-requests' }">
              <van-badge :content="pendingRequests || ''">
                <van-icon class="row-icon" name="add-o" />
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
              <van-icon class="row-icon" name="label-o" />
              <div class="row__main">
                <p class="row__title">联系人分组</p>
                <p class="row__desc">给好友分组归类，改名与删除</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-blocks' }">
              <van-icon class="row-icon" name="lock" />
              <div class="row__main">
                <p class="row__title">黑名单</p>
                <p class="row__desc">拉黑后对方无法关注你或发好友申请</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head">工具</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'disk' }">
              <van-icon class="row-icon" name="apps-o" />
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
            <button type="button" class="row row-button" @click="themeVisible = true">
              <van-icon class="row-icon" name="brush-o" />
              <div class="row__main">
                <p class="row__title">外观</p>
                <p class="row__desc">主题模式与主题色</p>
              </div>
              <span class="row__aside">{{ appearanceSummary }}</span>
              <van-icon name="arrow" class="row-arrow" />
            </button>
          </div>

          <h2 class="section-head">会员商城</h2>
          <div class="row-list">
            <router-link class="row" :to="{ name: 'member' }">
              <van-icon class="row-icon" name="diamond-o" />
              <div class="row__main">
                <p class="row__title">会员中心</p>
                <p class="row__desc">
                  {{
                    member
                      ? `余额 ¥${member.balance.toFixed(2)} · ${member.points} 积分`
                      : '余额、积分、成长等级与每日签到'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-orders' }">
              <van-icon class="row-icon" name="send-gift-o" />
              <div class="row__main">
                <p class="row__title">我的订单</p>
                <p class="row__desc">查看订单状态、付款与确认收货</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-after-sales' }">
              <van-icon class="row-icon" name="after-sale" />
              <div class="row__main">
                <p class="row__title">售后记录</p>
                <p class="row__desc">退款申请进度与管理员结论</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-cart' }">
              <van-badge :content="cartCount || ''">
                <van-icon class="row-icon" name="shopping-cart-o" />
              </van-badge>
              <div class="row__main">
                <p class="row__title">购物车</p>
                <p class="row__desc">{{ cartCount ? `${cartCount} 件待结算` : '还没有加购商品' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-favorites' }">
              <van-icon class="row-icon" name="like-o" />
              <div class="row__main">
                <p class="row__title">商品收藏</p>
                <p class="row__desc">{{ favoriteCount ? `收藏了 ${favoriteCount} 件商品` : '还没有收藏商品' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-addresses' }">
              <van-icon class="row-icon" name="location-o" />
              <div class="row__main">
                <p class="row__title">收货地址</p>
                <p class="row__desc">下单用的收货人、电话与地址</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall' }">
              <van-icon class="row-icon" name="shop-o" />
              <div class="row__main">
                <p class="row__title">去逛会员商城</p>
                <p class="row__desc">IP 专区、新品首发与预售定金</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <van-button class="profile-logout" block round @click="onLogout">退出登录</van-button>
        </div>
      </template>
    </StateBlock>

    <van-popup v-model:show="themeVisible" position="bottom" round class="appearance-popup">
      <div class="appearance">
        <h3 class="appearance__title">外观</h3>

        <p class="appearance__label">主题模式</p>
        <div class="appearance__seg">
          <button
            v-for="item in theme.modeLabels"
            :key="item.value"
            type="button"
            class="appearance__seg-btn"
            :class="{ 'appearance__seg-btn--on': theme.mode === item.value }"
            @click="theme.setMode(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <p class="appearance__label">主题色</p>
        <div class="appearance__swatches">
          <button
            v-for="item in theme.accentOptions"
            :key="item.value"
            type="button"
            class="appearance__swatch"
            :class="{ 'appearance__swatch--on': theme.accent === item.value }"
            @click="theme.setAccent(item.value)"
          >
            <span class="appearance__dot" :style="{ background: item.swatch }" />
            <span class="appearance__swatch-name">{{ item.label }}</span>
          </button>
        </div>

        <van-button class="appearance__done" block round @click="themeVisible = false">完成</van-button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.profile-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.profile-cover {
  min-height: 188px;
}

/* 头像压在封面下沿，身份、统计与按钮全部居中（对齐参考图） */
.profile-head {
  padding: 0 var(--h5-gap-lg);
  text-align: center;
}

.profile-avatar {
  width: 88px;
  margin: -52px auto 0;
}

.profile-avatar :deep(.van-image) {
  display: block;
}

.profile-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: 88px;
  font-size: 34px;
}

.profile-name {
  margin: var(--h5-gap-md) 0 0;
  overflow: hidden;
  font-size: 22px;
  font-weight: 700;
  line-height: 30px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-account {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  line-height: 20px;
}

.profile-remark {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

/* 统计行居中、去掉列间竖线，三列等宽 */
.profile-stats {
  justify-content: center;
  margin-top: var(--h5-gap-lg);
  padding-top: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.profile-stats .stat + .stat {
  border-left: 0;
}

.profile-stats .stat b {
  font-size: 18px;
  line-height: 26px;
}

/* 主操作：强调色实底通栏按钮 */
.profile-edit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-xs);
  height: 44px;
  margin-top: var(--h5-gap-lg);
  border-radius: var(--h5-radius-btn);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
}

.profile-edit:active {
  opacity: 0.88;
}

.profile-content {
  padding: 0 var(--h5-gap-lg);
}

/* 行列表改成轻量线性图标行，图标不着色块 */
.profile-content .row {
  min-height: 56px;
}

.row-icon {
  flex: none;
  color: var(--h5-text-secondary);
  font-size: 19px;
}

.profile-content .section-head {
  margin: var(--h5-gap-lg) 0 var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 13px;
  font-weight: 600;
}

/* 行列表里的按钮行：清掉原生按钮外观，与链接行完全一致 */
.row-button {
  width: 100%;
  border: 0;
  background: transparent;
  font: inherit;
  text-align: left;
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

/* ===== 外观设置面板：主题模式分段 + 主题色色块 ===== */
.appearance-popup {
  --van-popup-round-radius: 20px;
}

.appearance {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) calc(var(--h5-gap-lg) + env(safe-area-inset-bottom));
}

.appearance__title {
  margin: 0 0 var(--h5-gap-lg);
  font-size: 17px;
  font-weight: 700;
  line-height: 24px;
  text-align: center;
}

.appearance__label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 13px;
  line-height: 18px;
}

.appearance__seg {
  display: flex;
  gap: var(--h5-gap-xs);
  margin-bottom: var(--h5-gap-lg);
  padding: 4px;
  background: var(--h5-fill);
  border-radius: var(--h5-radius-btn);
}

.appearance__seg-btn {
  flex: 1;
  height: 38px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--h5-text-secondary);
  font: inherit;
  font-size: 14px;
}

.appearance__seg-btn--on {
  background: var(--h5-card);
  color: var(--h5-text);
  font-weight: 600;
  box-shadow: var(--h5-shadow-sheet);
}

.appearance__swatches {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--h5-gap-sm);
  margin-bottom: var(--h5-gap-lg);
}

.appearance__swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: var(--h5-gap-md) 0;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: transparent;
  color: var(--h5-text-secondary);
  font: inherit;
}

.appearance__swatch--on {
  border-color: var(--h5-primary);
  color: var(--h5-text);
}

.appearance__dot {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}

.appearance__swatch-name {
  font-size: 12px;
  line-height: 16px;
}

.appearance__done {
  margin-top: var(--h5-gap-xs);
}
</style>
