<template>
  <view class="page">
    <view class="hui-cover mine__cover">
      <text class="hui-cover__title">我的</text>
    </view>

    <view class="hui-sheet mine__sheet">
      <view class="mine__avatar">
        <user-avatar v-if="authStore.isLogin" :user-id="authStore.userId" :size="144" class="mine__avatar-ring" />
        <view v-else class="mine__avatar-empty">
          <view class="hui-icon is-lg hui-icon--user" />
        </view>
      </view>

      <view class="mine__identity">
        <text class="mine__name">{{ displayName }}</text>
        <text class="mine__chip">{{ accountText }}</text>
      </view>
      <text v-if="bioText" class="mine__bio">{{ bioText }}</text>

      <view class="mine__stats">
        <view class="mine__stat"><text class="mine__stat-num">{{ statLikes }}</text><text class="mine__stat-label">点赞</text></view>
        <view class="mine__stat"><text class="mine__stat-num">{{ statFavorites }}</text><text class="mine__stat-label">收藏</text></view>
        <view class="mine__stat"><text class="mine__stat-num">{{ statHistory }}</text><text class="mine__stat-label">浏览</text></view>
        <view class="mine__stat" hover-class="hui-press" @tap="goFollowList('followings')">
          <text class="mine__stat-num">{{ statFollowing }}</text>
          <text class="mine__stat-label">关注</text>
        </view>
        <view class="mine__stat" hover-class="hui-press" @tap="goFollowList('followers')">
          <text class="mine__stat-num">{{ statFollowers }}</text>
          <text class="mine__stat-label">粉丝</text>
        </view>
      </view>

      <button v-if="authStore.isLogin" class="mine__edit" hover-class="hui-press" @tap="goProfileEdit">编辑资料</button>
      <button v-else class="mine__edit" hover-class="hui-press" @tap="goLogin">去登录</button>
    </view>

    <view class="mine__body">
      <view class="group">
        <text class="group__caption">我的内容</text>
        <view class="rows">
          <view class="mrow" hover-class="hui-press" @tap="goMyPosts">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-doc" /></view>
            <view class="mrow__main"><text class="mrow__title">我的博客</text><text class="mrow__desc">我发布的文章与草稿</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goDrafts">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-edit" /></view>
            <view class="mrow__main"><text class="mrow__title">全部草稿</text><text class="mrow__desc">跨博客、视频未写完的内容</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMyTopics">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-forum" /></view>
            <view class="mrow__main"><text class="mrow__title">我的主题</text><text class="mrow__desc">我在论坛发起的主题</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goCircles">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-users" /></view>
            <view class="mrow__main"><text class="mrow__title">我的圈子</text><text class="mrow__desc">我加入与创建的圈子</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goBlogFavorites">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-collect" /></view>
            <view class="mrow__main"><text class="mrow__title">收藏的博客</text><text class="mrow__desc">收藏过的文章</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goForumFavorites">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-collect" /></view>
            <view class="mrow__main"><text class="mrow__title">收藏的主题</text><text class="mrow__desc">收藏过的论坛主题</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMySpace">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-image" /></view>
            <view class="mrow__main"><text class="mrow__title">我的动态</text><text class="mrow__desc">个人主页的动态流</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMyPodcasts">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-audio" /></view>
            <view class="mrow__main"><text class="mrow__title">我的播客</text><text class="mrow__desc">我创建的专辑与单集</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goPodcastSubs">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-users" /></view>
            <view class="mrow__main">
              <text class="mrow__title">播客订阅</text>
              <text v-if="podcastBrief" class="mrow__desc hui-ellipsis">{{ podcastBrief }}</text>
              <text v-else class="mrow__desc">订阅的播客专辑</text>
            </view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMyVideos">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-video" /></view>
            <view class="mrow__main"><text class="mrow__title">我的视频</text><text class="mrow__desc">我的投稿与草稿</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goVideoFavorites">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-collect" /></view>
            <view class="mrow__main"><text class="mrow__title">视频收藏</text><text class="mrow__desc">收藏过的视频</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goActivity('likes')">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-like" /></view>
            <view class="mrow__main"><text class="mrow__title">我的点赞</text><text class="mrow__desc">点赞过哪些内容</text></view>
            <text v-if="likeBadge" class="mrow__badge">{{ likeBadge }}</text>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goActivity('favorites')">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-collect" /></view>
            <view class="mrow__main"><text class="mrow__title">我的收藏</text><text class="mrow__desc">跨类型的收藏记录</text></view>
            <text v-if="favoriteBadge" class="mrow__badge">{{ favoriteBadge }}</text>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goFolders">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-folder" /></view>
            <view class="mrow__main"><text class="mrow__title">收藏夹</text><text class="mrow__desc">给收藏内容分组整理</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goActivity('history')">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-clock" /></view>
            <view class="mrow__main"><text class="mrow__title">浏览历史</text><text class="mrow__desc">最近看过的内容</text></view>
            <text v-if="historyBadge" class="mrow__badge">{{ historyBadge }}</text>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goReplies">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-comment" /></view>
            <view class="mrow__main"><text class="mrow__title">我的回复</text><text class="mrow__desc">发出去的评论与回复</text></view>
            <text v-if="replyBadge" class="mrow__badge">{{ replyBadge }}</text>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goBoards">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-forum" /></view>
            <view class="mrow__main"><text class="mrow__title">论坛专区</text><text class="mrow__desc">浏览与订阅版块</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>

      <view class="group">
        <text class="group__caption">会员与商城</text>
        <view class="rows">
          <view class="mrow" hover-class="hui-press" @tap="goMember">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-user" /></view>
            <view class="mrow__main">
              <text class="mrow__title">会员中心</text>
              <text v-if="memberBrief" class="mrow__desc hui-ellipsis">{{ memberBrief }}</text>
              <text v-else class="mrow__desc">余额、积分与每日签到</text>
            </view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMall">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-cart" /></view>
            <view class="mrow__main"><text class="mrow__title">商城首页</text><text class="mrow__desc">IP 专区、新品与预售</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMallOrders">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-doc" /></view>
            <view class="mrow__main"><text class="mrow__title">我的订单</text><text class="mrow__desc">订单状态、付款与收货</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMallAfterSales">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-undo" /></view>
            <view class="mrow__main"><text class="mrow__title">售后记录</text><text class="mrow__desc">退款进度与处理结论</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMallCart">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-cart" /></view>
            <view class="mrow__main"><text class="mrow__title">购物车</text><text class="mrow__desc">待结算的商品</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMallFavorites">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-collect" /></view>
            <view class="mrow__main"><text class="mrow__title">商品收藏</text><text class="mrow__desc">收藏过的商品</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goMallAddresses">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-glyph icon-weizhi" /></view>
            <view class="mrow__main"><text class="mrow__title">我的收货地址</text><text class="mrow__desc">下单用的收货人与地址</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>

      <view class="group">
        <text class="group__caption">关系与发现</text>
        <view class="rows">
          <view class="mrow" hover-class="hui-press" @tap="goFriends">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-users" /></view>
            <view class="mrow__main"><text class="mrow__title">好友</text><text class="mrow__desc">好友、分组与黑名单</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goContactGroups">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-setting" /></view>
            <view class="mrow__main"><text class="mrow__title">联系人分组</text><text class="mrow__desc">给好友分组归类</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goFriendRequests">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-user-add" /></view>
            <view class="mrow__main"><text class="mrow__title">好友申请</text><text class="mrow__desc">收到与发出的申请</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goFindUsers">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-user-add" /></view>
            <view class="mrow__main"><text class="mrow__title">发现用户</text><text class="mrow__desc">搜索用户，关注或加好友</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goBlogIndex">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-doc" /></view>
            <view class="mrow__main"><text class="mrow__title">博客</text><text class="mrow__desc">全站博客列表</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goDiscover">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-hot" /></view>
            <view class="mrow__main"><text class="mrow__title">推荐内容</text><text class="mrow__desc">按兴趣排序的首页推荐流</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goHashtags">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-hot" /></view>
            <view class="mrow__main"><text class="mrow__title">话题广场</text><text class="mrow__desc">跨博客、论坛、动态、视频的话题</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goFollowingHashtags">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-collect" /></view>
            <view class="mrow__main"><text class="mrow__title">我关注的话题</text><text class="mrow__desc">关注过的话题与它们的新内容</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goBlocks">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-lock" /></view>
            <view class="mrow__main"><text class="mrow__title">黑名单</text><text class="mrow__desc">拉黑后的用户管理</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>

      <view class="group">
        <text class="group__caption">网盘文件</text>
        <view class="rows">
          <view class="mrow" hover-class="hui-press" @tap="goDisk">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-folder" /></view>
            <view class="mrow__main"><text class="mrow__title">我的网盘</text><text class="mrow__desc">存文件与回收站</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goShares">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-share" /></view>
            <view class="mrow__main"><text class="mrow__title">我的分享</text><text class="mrow__desc">生成出去的分享链接</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goShareExtract">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-download" /></view>
            <view class="mrow__main"><text class="mrow__title">分享提取</text><text class="mrow__desc">用提取码取别人的分享</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goRecycleBin">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-trash" /></view>
            <view class="mrow__main"><text class="mrow__title">回收站</text><text class="mrow__desc">删除后可在这里还原</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>

      <view class="group">
        <text class="group__caption">消息与账号</text>
        <view class="rows">
          <view class="mrow" hover-class="hui-press" @tap="goNotifications">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-bell" /></view>
            <view class="mrow__main">
              <text class="mrow__title">通知中心</text>
              <text v-if="unreadText" class="mrow__desc">{{ unreadText }} 条未读</text>
              <text v-else class="mrow__desc">点赞、评论、关注与系统消息</text>
            </view>
            <text v-if="unreadText" class="mrow__badge">{{ unreadText }}</text>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goRooms">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-mail" /></view>
            <view class="mrow__main"><text class="mrow__title">聊天室广场</text><text class="mrow__desc">加入公开聊天室</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goProfileEdit">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-user" /></view>
            <view class="mrow__main"><text class="mrow__title">个人资料</text><text class="mrow__desc">昵称、头像与简介</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view v-if="scanSupported" class="mrow" hover-class="hui-press" @tap="goQrScan">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-scan" /></view>
            <view class="mrow__main"><text class="mrow__title">扫一扫</text><text class="mrow__desc">扫描桌面端登录二维码</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goSecurity">
            <view class="hui-magnet hui-magnet--sm"><view class="hui-icon hui-icon--primary-lock" /></view>
            <view class="mrow__main"><text class="mrow__title">账号安全</text><text class="mrow__desc">修改密码与撤销登录</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
          <view class="mrow" hover-class="hui-press" @tap="goDiagnose">
            <view class="hui-magnet hui-magnet--sm hui-magnet--muted"><view class="hui-icon hui-icon--refresh" /></view>
            <view class="mrow__main"><text class="mrow__title">开发环境诊断</text><text class="mrow__desc">Token 与接口连通自检</text></view>
            <view class="hui-icon is-sm mrow__arrow hui-icon--chevron-right" />
          </view>
        </view>
      </view>

      <view class="panel">
        <view class="panel__head">
          <view class="hui-icon is-sm panel__head-icon hui-icon--setting" />
          <text class="panel__title">会话与环境</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">Access Token</text>
          <text class="panel__value">{{ accessTokenMask }}</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">Access 到期</text>
          <text class="panel__value">{{ formatTime(authStore.accessTokenExpiresAt) }}</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">Refresh 到期</text>
          <text class="panel__value">{{ formatTime(authStore.refreshTokenExpiresAt) }}</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">环境</text>
          <text class="panel__value">{{ ENV_NAME }}</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">API 地址</text>
          <text class="panel__value">{{ API_BASE_URL || '未配置' }}</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">运行平台</text>
          <text class="panel__value">{{ PLATFORM }}</text>
        </view>
      </view>

      <template v-if="authStore.isLogin">
        <button class="action action--ghost" :loading="refreshing" @tap="onRefresh">刷新 Token</button>
        <button class="action action--danger" @tap="onLogout">退出登录</button>
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { API_BASE_URL, ENV_NAME } from '@/config';
import { getProfile, type UserProfile } from '@/api/user';
import { getMemberProfile } from '@/api/member';
import { listSubscriptions } from '@/api/podcast';
import { getFollowStats, type FollowStats } from '@/api/social';
import { formatMoney } from '@/utils/mall';
import { useActivityCounts } from '@/composables/use-activity-counts';
import { formatActivityBadge, totalOf } from '@/utils/activity-count';
import { useNotificationBadge } from '@/composables/use-notification-badge';
import { PLATFORM } from '@/platform';
import { useAuthStore } from '@/stores/auth';
import { useUsersStore } from '@/stores/users';
import { LOGIN_PAGE, navigateTo, switchTab } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import {
  parseQrLoginToken,
  QR_LOGIN_CONFIRM_PAGE,
  QR_LOGIN_SCAN_SUPPORTED,
  scanQrLoginCode,
} from '@/utils/qr-login';
import { maskToken } from '@/utils/token';
import { showConfirm, showToast } from '@/utils/ui';

const authStore = useAuthStore();
const users = useUsersStore();
const { unreadCount, refreshBadge } = useNotificationBadge();
const { likes, favorites, history, replies, loadCounts, reset: resetActivityCounts } = useActivityCounts();
const refreshing = ref(false);
const profile = ref<UserProfile | null>(null);
const memberBrief = ref('');
/** 播客订阅摘要，入口副标题用；取 subscriptions 最小页的总数，不拉整列表。 */
const podcastBrief = ref('');
/** 关注/粉丝数取自社交关系的 follow-stats；null 表示还没回来或取不到，与 0 是两回事。 */
const followStats = ref<FollowStats | null>(null);
const minePagePath = '/pages/mine/mine';
/** 扫码登录入口只在微信小程序出现：其余端没有稳定的相机扫码能力。 */
const scanSupported = QR_LOGIN_SCAN_SUPPORTED;

const accessTokenMask = computed(() => maskToken(authStore.accessToken));

/** null 表示未读数还没拿到，此时不显示徽章而不是显示 0。 */
const unreadText = computed(() => {
  if (!unreadCount.value) {
    return '';
  }

  return unreadCount.value > 99 ? '99+' : String(unreadCount.value);
});

/** 活动入口徽章：总数一律取服务端 totalCount，缺失或为 0 留空，不自造「未读」语义。 */
const likeBadge = computed(() => formatActivityBadge(totalOf(likes.value)));
const favoriteBadge = computed(() => formatActivityBadge(totalOf(favorites.value)));
const historyBadge = computed(() => formatActivityBadge(totalOf(history.value)));
const replyBadge = computed(() => formatActivityBadge(totalOf(replies.value)));

const displayName = computed(() => profile.value?.nickname || authStore.account || '未登录');

/** 账号 chip：@登录名，取个人资料的 account，缺省回落本地账号。 */
const accountText = computed(() => `@${profile.value?.account || authStore.account || '未知用户'}`);

/** 个性签名，未填时不占位。 */
const bioText = computed(() => profile.value?.bio || '');

/**
 * 统计行：点赞 / 收藏 / 浏览取自页面已加载的活动总数，关注 / 粉丝取自社交关系的 follow-stats。
 * 五项统一用 '-' 表示「还没拿到或取不到」，服务端确认的 0 才显示 0——计数失败的接口若回落到 0，
 * 就等于把「未知」渲染成「零」。
 */
const statLikes = computed(() => (likes.value ? String(totalOf(likes.value)) : '-'));
const statFavorites = computed(() => (favorites.value ? String(totalOf(favorites.value)) : '-'));
const statHistory = computed(() => (history.value ? String(totalOf(history.value)) : '-'));
const statFollowing = computed(() => String(followStats.value?.followingCount ?? '-'));
const statFollowers = computed(() => String(followStats.value?.followerCount ?? '-'));

/** 关注/粉丝列表页要按 userId 取数，个人资料先给权威 id，本地存储的 id 兜底。 */
const selfUserId = computed(() => profile.value?.userId || authStore.userId);

async function loadProfile(): Promise<void> {
  try {
    const result = await getProfile();
    profile.value = result;
    users.merge({
      id: result.userId,
      account: result.account,
      nickname: result.nickname,
      avatar: result.avatar,
    });
  } catch {
    profile.value = null;
  }
}

async function loadFollowStats(): Promise<void> {
  const userId = selfUserId.value;
  if (!userId) {
    return;
  }

  try {
    followStats.value = await getFollowStats(userId);
  } catch {
    // 取不到就留 '-'，不把失败伪装成「没有关注任何人」
    followStats.value = null;
  }
}

function formatTime(millis: number): string {
  if (!millis) {
    return '未知';
  }

  const date = new Date(millis);
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function goLogin(): void {
  navigateTo(`${LOGIN_PAGE}?redirect=${encodeURIComponent(minePagePath)}`);
}

function goMyPosts(): void {
  if (requireLogin()) {
    navigateTo('/pages/blog/mine');
  }
}

function goDrafts(): void {
  if (requireLogin()) {
    navigateTo('/pages/me/drafts');
  }
}

function goBoards(): void {
  navigateTo('/pages/forum/boards');
}

function goMember(): void {
  if (requireLogin()) {
    navigateTo('/pages/mine/member');
  }
}

function goMall(): void {
  navigateTo('/pages/mall/index');
}

function goMallOrders(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/orders');
  }
}

function goMallAfterSales(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/after-sales');
  }
}

function goMallCart(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/cart');
  }
}

function goMallFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/favorites');
  }
}

function goMallAddresses(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/address');
  }
}

function goContactGroups(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/groups');
  }
}

function goDisk(): void {
  if (requireLogin()) {
    navigateTo('/pages/disk/index');
  }
}

function goShares(): void {
  if (requireLogin()) {
    navigateTo('/pages/disk/shares');
  }
}

/** 提取他人分享不需要登录：这里只做入口跳转，可见性由服务端的分享 token 判定。 */
function goShareExtract(): void {
  navigateTo('/pages/disk/share-extract');
}

function goRecycleBin(): void {
  if (requireLogin()) {
    navigateTo('/pages/disk/recycle');
  }
}

function goBlocks(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/blocks');
  }
}

function goNotifications(): void {
  if (requireLogin()) {
    navigateTo('/pages/notification/index');
  }
}

function goRooms(): void {
  if (requireLogin()) {
    navigateTo('/pages/chat/rooms');
  }
}

function goMyTopics(): void {
  if (requireLogin()) {
    navigateTo('/pages/forum/mine');
  }
}

function goCircles(): void {
  if (requireLogin()) {
    navigateTo('/pages/circle/list?scope=joined');
  }
}

function goBlogFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/blog/favorites');
  }
}

function goForumFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/forum/favorites');
  }
}

function goMySpace(): void {
  if (requireLogin()) {
    navigateTo(`/pages/space/user?userId=${authStore.userId}`);
  }
}

function goMyPodcasts(): void {
  if (requireLogin()) {
    navigateTo('/pages/podcast/mine');
  }
}

function goPodcastSubs(): void {
  if (requireLogin()) {
    navigateTo('/pages/podcast/index?scope=subscriptions');
  }
}

function goMyVideos(): void {
  if (requireLogin()) {
    navigateTo('/pages/video/mine');
  }
}

function goVideoFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/video/favorites');
  }
}

function goFriends(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/friends');
  }
}

function goFriendRequests(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/requests');
  }
}

function goFindUsers(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/find');
  }
}

/** 关注 / 粉丝列表页按 userId 取数，自己的 id 优先取个人资料里的权威值。 */
function goFollowList(type: 'followings' | 'followers'): void {
  const userId = selfUserId.value;
  if (!requireLogin() || !userId) {
    return;
  }

  navigateTo(`/pages/social/follow?userId=${encodeURIComponent(userId)}&type=${type}`);
}

/** 推荐流已提为 tabBar 首页，只能用 switchTab；游客也可浏览，不再 requireLogin。 */
function goDiscover(): void {
  switchTab('/pages/discover/index');
}

/** 博客已退出 tabBar，入口保留在这里，用 navigateTo 进入。 */
function goBlogIndex(): void {
  navigateTo('/pages/blog/index');
}

/** 话题广场匿名可看；「我关注的」走 followedOnly，未登录先过登录闸。 */
function goHashtags(): void {
  navigateTo('/pages/hashtag/index');
}

function goFollowingHashtags(): void {
  if (requireLogin()) {
    navigateTo('/pages/hashtag/index?scope=following');
  }
}

/** `kind` 只决定初始页签，页面内切换不再回传，所以入口拼在 query 上。 */
function goActivity(kind: 'likes' | 'favorites' | 'history'): void {
  if (requireLogin()) {
    navigateTo(`/pages/me/activity?kind=${kind}`);
  }
}

function goFolders(): void {
  if (requireLogin()) {
    navigateTo('/pages/me/folders');
  }
}

function goReplies(): void {
  if (requireLogin()) {
    navigateTo('/pages/me/replies');
  }
}

function goProfileEdit(): void {
  if (requireLogin()) {
    navigateTo('/pages/profile/edit');
  }
}

/** 扫码登录：扫到的可能是任意二维码，前缀不匹配就停在本页，不进确认流程。 */
async function goQrScan(): Promise<void> {
  if (!requireLogin()) {
    return;
  }

  const content = await scanQrLoginCode();
  if (content === null) {
    return;
  }

  const token = parseQrLoginToken(content);
  if (!token) {
    showToast('不是本站的登录二维码');
    return;
  }

  navigateTo(`${QR_LOGIN_CONFIRM_PAGE}?token=${encodeURIComponent(token)}`);
}

function goSecurity(): void {
  if (requireLogin()) {
    navigateTo('/pages/mine/security');
  }
}

function goDiagnose(): void {
  navigateTo('/pages/index/index');
}

async function onRefresh(): Promise<void> {
  refreshing.value = true;

  const refreshed = await authStore.refresh();
  showToast(refreshed ? 'Token 已刷新' : '刷新失败，请重新登录');
  refreshing.value = false;
}

async function onLogout(): Promise<void> {
  const confirmed = await showConfirm('退出后需要重新登录，确认退出？');
  if (!confirmed) {
    return;
  }

  await authStore.logout();
  profile.value = null;
  resetActivityCounts();
  await refreshBadge();
  showToast('已退出登录');
}

/** 会员中心副标题只展示服务端摘要，拿不到时留空而不是显示假数据。 */
async function loadMemberBrief(): Promise<void> {
  try {
    const member = await getMemberProfile();
    memberBrief.value = `¥${formatMoney(member.balance)} · ${member.points} 积分 · ${member.checkedInToday ? '已签到' : '未签到'}`;
  } catch {
    memberBrief.value = '';
  }
}

/** 播客入口副标题对齐 H5：有订阅报数量，没有提示去订阅。 */
async function loadPodcastBrief(): Promise<void> {
  try {
    const page = await listSubscriptions(1, 1);
    podcastBrief.value = page.totalCount ? `订阅了 ${page.totalCount} 个专辑` : '还没有订阅播客';
  } catch {
    podcastBrief.value = '';
  }
}

/** 编辑资料返回后要立刻看到新的昵称头像，所以每次显示都重新拉。 */
onShow(() => {
  if (authStore.isLogin) {
    void loadProfile();
    void loadFollowStats();
    void loadMemberBrief();
    void loadPodcastBrief();
    void loadCounts();
  } else {
    memberBrief.value = '';
    podcastBrief.value = '';
    followStats.value = null;
    resetActivityCounts();
  }

  void refreshBadge();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding-bottom: calc(#{$hui-spacing-xl} + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

/* 身份区：更高的品牌封面带 + 上提的个人资料面板 */
.mine__cover {
  min-height: 280rpx;
  padding-top: $hui-spacing-md;
  padding-bottom: 120rpx;
}

.mine__sheet {
  padding: 0 $hui-spacing-base $hui-spacing-base;
  text-align: center;
}

/* 头像压住封面下沿 */
.mine__avatar {
  display: flex;
  justify-content: center;
  margin-top: -96rpx;

  &-ring {
    border: 4rpx solid $hui-bg-color;
  }

  &-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 144rpx;
    height: 144rpx;
    background: $hui-color-primary-light;
    border: 4rpx solid $hui-bg-color;
    border-radius: 50%;
  }
}

.mine__identity {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $hui-spacing-sm;
  margin-top: $hui-spacing-sm;
}

.mine__name {
  max-width: 60%;
  overflow: hidden;
  font-size: $hui-font-size-xl;
  font-weight: $hui-font-weight-semibold;
  line-height: 56rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: $hui-text-color;
}

.mine__chip {
  flex: none;
  padding: 2rpx $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  line-height: 36rpx;
  color: $hui-text-color-secondary;
  border: 2rpx solid $hui-border-color;
  border-radius: $hui-radius-pill;
}

.mine__bio {
  display: block;
  max-width: 480rpx;
  margin: $hui-spacing-sm auto 0;
  font-size: $hui-font-size-sm;
  line-height: 40rpx;
  color: $hui-text-color-secondary;
}

.mine__stats {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-base;
  padding-top: $hui-spacing-sm;
  border-top: 2rpx solid $hui-hairline-color;

  & > .mine__stat + .mine__stat {
    border-left: 2rpx solid $hui-hairline-color;
  }
}

.mine__stat {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;

  &-num {
    font-size: 36rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &-label {
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-placeholder;
  }
}

/* 通栏描边按钮，保持真实可点，跳编辑资料 */
.mine__edit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 88rpx;
  margin-top: $hui-spacing-base;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-semibold;
  color: $hui-text-color;
  background: transparent;
  border: 2rpx solid $hui-border-color;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }
}

.mine__body {
  padding: 0 $hui-gap-page-x;
}

.group {
  margin-top: $hui-spacing-base;

  &__caption {
    display: block;
    padding: 0 4rpx $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }
}

/* 细线分隔的行列表：色块前置 + 标题 + 单行副文案 + 箭头 */
.rows {
  overflow: hidden;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.mrow {
  display: flex;
  align-items: center;
  gap: $hui-spacing-base;
  min-height: 120rpx;
  padding: 16rpx $hui-spacing-base;
  border-bottom: 2rpx solid $hui-hairline-color;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__desc {
    overflow: hidden;
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    line-height: 34rpx;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: $hui-text-color-placeholder;
  }

  &__badge {
    flex-shrink: 0;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: $hui-badge-height;
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__arrow {
    flex-shrink: 0;
    color: $hui-text-color-placeholder;
  }
}

.panel {
  margin-top: $hui-spacing-base;
  padding: $hui-spacing-md;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-xs;
  }

  &__head-icon {
    margin-right: $hui-spacing-xs;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__row {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    min-height: 72rpx;
    padding: $hui-spacing-xs 0;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }
  }

  &__label {
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    max-width: 440rpx;
    font-size: $hui-font-size-sm;
    text-align: right;
    color: $hui-text-color;
  }
}

.action {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 88rpx;
  margin-top: $hui-spacing-base;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }

  &--ghost {
    color: $hui-text-color;
    background: transparent;
    border: 2rpx solid $hui-border-color;
  }

  /* 退出登录单独留语义色描边，与日常操作区分 */
  &--danger {
    color: $hui-color-danger;
    background: transparent;
    border: 2rpx solid $hui-color-danger;
  }
}
</style>
