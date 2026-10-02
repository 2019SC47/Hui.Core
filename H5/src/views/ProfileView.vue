<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { computed, onMounted, ref } from 'vue';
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
import { useThemeStore, type ThemeMode } from '@/stores/theme';
import { formatBytes } from '@/utils/disk';
import { totalCountOf } from '@/utils/activityCount';
import { pendingRequestCount } from '@/utils/social';

const router = useRouter();
const auth = useAuthStore();
const profileStore = useProfileStore();
const theme = useThemeStore();
const themeVisible = ref(false);
/** 外观动作项：复用 store 的取值口径，避免页面上再写一份文案 */
const themeActions = computed(() =>
  theme.modeLabels.map((item) => ({ name: item.label, value: item.value })),
);
const currentThemeLabel = computed(
  () => theme.modeLabels.find((item) => item.value === theme.mode)?.label ?? '深色',
);

function onThemeSelect(action: { name: string; value: ThemeMode }) {
  theme.setMode(action.value);
}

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
    const [memberProfile, cart, favoritePage, unread, disk, groupSummary, receivedRequests, likeCnt, favCnt, historyCnt] =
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
      ]);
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
    <header class="hero profile-cover">
      <div class="hero__body">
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
              width="76"
              height="76"
              :src="profile.avatar"
              fit="cover"
            />
            <span v-else class="avatar-fb avatar-ring profile-avatar-fallback">
              {{ (profile.nickname || profile.account).slice(0, 1) }}
            </span>
          </div>

          <div class="profile-id">
            <h1 class="profile-name">{{ profile.nickname || profile.account }}</h1>
            <span class="chip profile-account">@{{ profile.account }}</span>
          </div>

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

          <router-link class="profile-edit" :to="{ name: 'profile-edit' }">
            <van-icon name="edit" />
            编辑资料
          </router-link>
        </section>

        <div class="profile-content">
          <!-- 老项目 card-info 首行：两格入口 + 1px 竖分割线 -->
          <div class="duo">
            <button type="button" class="duo__cell" @click="goHome()">
              <span class="magnet"><van-icon name="orders-o" /></span>
              <span class="duo__main">
                <span class="duo__title">我的动态</span>
                <span class="duo__sub">{{ counts ? `${counts.posts} 条` : '加载中' }}</span>
              </span>
              <van-icon name="arrow" class="duo__arrow" />
            </button>
            <div class="duo__split" />
            <button type="button" class="duo__cell" @click="goHome('topics')">
              <span class="magnet"><van-icon name="edit" /></span>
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
          <div class="row-list magnets-pink">
            <router-link class="row" :to="{ name: 'profile-security' }">
              <span class="magnet magnet--sm"><van-icon name="shield-o" /></span>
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
          <div class="row-list magnets-blue">
            <router-link class="row" :to="{ name: 'notifications' }">
              <van-badge :content="unreadCount || ''">
                <span class="magnet magnet--sm"><i class="iconfont icon-xiaoxi" /></span>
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
              <span class="magnet magnet--sm"><van-icon name="manager-o" /></span>
              <div class="row__main">
                <p class="row__title">个人主页</p>
                <p class="row__desc">查看我发布的动态、主题与文章</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'blog', query: { scope: 'mine' } }">
              <span class="magnet magnet--sm"><van-icon name="notes-o" /></span>
              <div class="row__main">
                <p class="row__title">我的博客</p>
                <p class="row__desc">{{ blogCount ? `${blogCount} 篇文章与草稿` : '还没有写过文章' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'video', query: { scope: 'mine' } }">
              <span class="magnet magnet--sm"><van-icon name="video-o" /></span>
              <div class="row__main">
                <p class="row__title">我的视频</p>
                <p class="row__desc">{{ videoCount ? `${videoCount} 个投稿与草稿` : '还没有投过稿' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'podcast-mine' }">
              <span class="magnet magnet--sm"><van-icon name="music-o" /></span>
              <div class="row__main">
                <p class="row__title">我的播客</p>
                <p class="row__desc">我创建的专辑与单集维护（草稿不进全站列表，入口里列不出来）</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'podcast', query: { scope: 'subscriptions' } }">
              <span class="magnet magnet--sm"><van-icon name="bookmark-o" /></span>
              <div class="row__main">
                <p class="row__title">播客订阅</p>
                <p class="row__desc">{{ subscribeCount ? `订阅了 ${subscribeCount} 个专辑` : '还没有订阅播客' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'favorites' } }">
              <span class="magnet magnet--sm"><van-icon name="star-o" /></span>
              <div class="row__main">
                <p class="row__title">我的收藏</p>
                <p class="row__desc">
                  {{
                    activityCounts.favorites != null
                      ? `已收藏 ${activityCounts.favorites} 条内容`
                      : '文章、主题、动态与视频的收藏记录'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'favorite-folders' }">
              <span class="magnet magnet--sm"><van-icon name="records-o" /></span>
              <div class="row__main">
                <p class="row__title">收藏夹</p>
                <p class="row__desc">给文章、主题、动态和视频分组整理</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'likes' } }">
              <span class="magnet magnet--sm"><van-icon name="like-o" /></span>
              <div class="row__main">
                <p class="row__title">我的点赞</p>
                <p class="row__desc">
                  {{ activityCounts.likes != null ? `点赞过 ${activityCounts.likes} 条内容` : '点赞过哪些内容' }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-activity', params: { kind: 'history' } }">
              <span class="magnet magnet--sm"><van-icon name="clock-o" /></span>
              <div class="row__main">
                <p class="row__title">浏览记录</p>
                <p class="row__desc">
                  {{
                    activityCounts.history != null
                      ? `浏览过 ${activityCounts.history} 条内容，同一内容只留最后一次`
                      : '最近看过的内容，同一内容只留最后一次'
                  }}
                </p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-replies' }">
              <span class="magnet magnet--sm"><van-icon name="chat-o" /></span>
              <div class="row__main">
                <p class="row__title">我的回复</p>
                <p class="row__desc">发出去的评论与回复</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'me-drafts' }">
              <span class="magnet magnet--sm"><van-icon name="document-o" /></span>
              <div class="row__main">
                <p class="row__title">草稿箱</p>
                <p class="row__desc">没写完的文章与视频，点进去继续编辑</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'forum-subscribed' }">
              <span class="magnet magnet--sm"><van-icon name="bag-o" /></span>
              <div class="row__main">
                <p class="row__title">订阅的版块</p>
                <p class="row__desc">在论坛版块里点“订阅版块”收进来</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'forum-favorites' }">
              <span class="magnet magnet--sm"><van-icon name="star-o" /></span>
              <div class="row__main">
                <p class="row__title">论坛收藏</p>
                <p class="row__desc">收藏过的论坛主题</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head profile-next">社交关系</h2>
          <div class="row-list magnets-green">
            <router-link class="row" :to="{ name: 'social-friends' }">
              <span class="magnet magnet--sm"><van-icon name="friends-o" /></span>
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
              <span class="magnet magnet--sm"><van-icon name="search" /></span>
              <div class="row__main">
                <p class="row__title">找人</p>
                <p class="row__desc">搜索用户，加好友或关注</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-requests' }">
              <van-badge :content="pendingRequests || ''">
                <span class="magnet magnet--sm"><van-icon name="add-o" /></span>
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
              <span class="magnet magnet--sm"><van-icon name="label-o" /></span>
              <div class="row__main">
                <p class="row__title">联系人分组</p>
                <p class="row__desc">给好友分组归类，改名与删除</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'social-blocks' }">
              <span class="magnet magnet--sm"><van-icon name="lock" /></span>
              <div class="row__main">
                <p class="row__title">黑名单</p>
                <p class="row__desc">拉黑后对方无法关注你或向你发好友申请</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <h2 class="section-head profile-next">工具</h2>
          <div class="row-list magnets-amber">
            <router-link class="row" :to="{ name: 'disk' }">
              <span class="magnet magnet--sm"><van-icon name="apps-o" /></span>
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
              <span class="magnet magnet--sm"><van-icon name="brush-o" /></span>
              <div class="row__main">
                <p class="row__title">外观主题</p>
                <p class="row__desc">深色、浅色或跟随系统</p>
              </div>
              <span class="row__aside">{{ currentThemeLabel }}</span>
              <van-icon name="arrow" class="row-arrow" />
            </button>
          </div>

          <h2 class="section-head profile-next">会员商城</h2>
          <div class="row-list magnets-purple">
            <router-link class="row" :to="{ name: 'member' }">
              <span class="magnet magnet--sm"><i class="iconfont icon-gerenzhongxin" /></span>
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
              <span class="magnet magnet--sm"><van-icon name="send-gift-o" /></span>
              <div class="row__main">
                <p class="row__title">我的订单</p>
                <p class="row__desc">查看订单状态、付款与确认收货</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-after-sales' }">
              <span class="magnet magnet--sm"><van-icon name="after-sale" /></span>
              <div class="row__main">
                <p class="row__title">售后记录</p>
                <p class="row__desc">查看退款申请进度、管理员结论与取消申请</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-cart' }">
              <van-badge :content="cartCount || ''">
                <span class="magnet magnet--sm"><van-icon name="shopping-cart-o" /></span>
              </van-badge>
              <div class="row__main">
                <p class="row__title">购物车</p>
                <p class="row__desc">{{ cartCount ? `${cartCount} 件待结算` : '还没有加购商品' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-favorites' }">
              <span class="magnet magnet--sm"><van-icon name="like-o" /></span>
              <div class="row__main">
                <p class="row__title">我的收藏</p>
                <p class="row__desc">{{ favoriteCount ? `收藏了 ${favoriteCount} 件商品` : '还没有收藏商品' }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall-addresses' }">
              <span class="magnet magnet--sm"><van-icon name="location-o" /></span>
              <div class="row__main">
                <p class="row__title">收货地址</p>
                <p class="row__desc">管理下单用的收货人、电话与地址</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
            <router-link class="row" :to="{ name: 'mall' }">
              <span class="magnet magnet--sm"><i class="iconfont icon-shangcheng" /></span>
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

    <van-action-sheet
      v-model:show="themeVisible"
      title="外观主题"
      :actions="themeActions"
      cancel-text="取消"
      close-on-click-action
      @select="onThemeSelect"
    />
  </div>
</template>

<style scoped>
.profile-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.profile-cover {
  min-height: 168px;
  padding-bottom: 32px;
}

/* 头像压住封面下沿，身份、统计与签名依次左对齐向下 */
.profile-sheet {
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-lg);
}

.profile-avatar {
  width: 76px;
  margin-top: -52px;
}

.profile-avatar :deep(.van-image) {
  display: block;
}

.profile-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  font-size: 30px;
}

.profile-id {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
  min-width: 0;
  margin-top: var(--h5-gap-md);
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
  max-width: 60%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-remark {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

/* 统计行左对齐、去掉列间竖线，与参考页的紧凑数字块一致 */
.profile-stats {
  justify-content: flex-start;
  margin-top: var(--h5-gap-lg);
  padding-top: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.profile-stats .stat {
  flex: none;
  min-width: 72px;
  padding-right: var(--h5-gap-lg);
  text-align: left;
}

.profile-stats .stat + .stat {
  border-left: 0;
}

.profile-stats .stat b {
  font-size: 18px;
  line-height: 26px;
}

/* 主操作：品牌实底按钮，与下方行列表拉开层级 */
.profile-edit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-xs);
  height: 42px;
  margin-top: var(--h5-gap-lg);
  border-radius: var(--h5-radius-btn);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.profile-edit:active {
  opacity: 0.88;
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
  min-height: 68px;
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
  font-size: 15px;
}

.profile-next {
  margin-top: var(--h5-gap-lg);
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
</style>
