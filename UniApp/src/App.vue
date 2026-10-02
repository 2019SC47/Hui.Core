<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { refreshNotificationBadge } from '@/composables/use-notification-badge';
import { useAuthStore } from '@/stores/auth';

onLaunch(() => {
  void useAuthStore().restore();
});

/* 回到前台补一次未读角标；未登录时由刷新逻辑自己清除。 */
onShow(() => {
  void refreshNotificationBadge();
});
</script>

<style lang="scss">
@import './styles/iconfont.scss';

/* 全局基线：页面底色、正文尺寸与行高，页面内只覆盖差异部分 */
page {
  background-color: $hui-bg-color-page;
  color: $hui-text-color;
  font-size: $hui-font-size-base;
  line-height: $hui-line-height-base;
  font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  -webkit-tap-highlight-color: transparent;
}

/* hover-class 目标类：小程序没有 CSS :active，统一用这个类表达按下态 */
.hui-press {
  background-color: $hui-bg-color-pressed !important;
}

/* 实色控件（主按钮、悬浮按钮）没有更浅的底色可换，按下时改为整体减不透明度 */
.hui-press-dark {
  opacity: 0.88;
}

/*
 * 图标：view 上的背景图，尺寸由外层决定，颜色在构建期烧进 data-URI，
 * 所以状态（选中/未选中）用 is-on / is-off 类切换，而不是继承 currentColor。
 */
.hui-icon {
  flex-shrink: 0;
  width: 32rpx;
  height: 32rpx;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;

  &.is-xs {
    width: 24rpx;
    height: 24rpx;
  }

  &.is-sm {
    width: 28rpx;
    height: 28rpx;
  }

  &.is-md {
    width: 40rpx;
    height: 40rpx;
  }

  &.is-lg {
    width: 48rpx;
    height: 48rpx;
  }

  /* 反白：用在主色实底条上 */
  &.is-inverse {
    filter: brightness(0) invert(1);
  }
}

@each $icon-name, $icon-path in $hui-icons {
  .hui-icon--#{$icon-name} {
    background-image: hui-icon-url($icon-name);
  }
}

/*
 * 业务图标：来自仓库根 common/iconfont（见 npm run sync:iconfont），
 * 大小由字号决定、颜色继承文本 color，所以能直接和文字排在同一行。
 */
.hui-glyph {
  flex-shrink: 0;
  font-family: 'iconfont' !important;
  font-size: $hui-font-size-lg;
  font-style: normal;
  font-weight: $hui-font-weight-regular;
  line-height: 1;
  text-align: center;
  -webkit-font-smoothing: antialiased;

  &.is-xs {
    font-size: $hui-font-size-xs;
  }

  &.is-sm {
    font-size: $hui-font-size-base;
  }

  &.is-md {
    font-size: $hui-font-size-xl;
  }

  &.is-lg {
    font-size: 48rpx;
  }
}

/* 双态图标的激活态：实心 + 强调色 */
.hui-icon--like.is-on {
  background-image: hui-icon-url('like', '%23fb7299', 'fill');
}

.hui-icon--collect.is-on {
  background-image: hui-icon-url('collect', '%23fb7299', 'fill');
}

.hui-icon--bell.is-on {
  background-image: hui-icon-url('bell', '%23fb7299', 'fill');
}

/* 胶囊标签：一行只出现一个强调色，所以非强调标签一律走灰底 */
.hui-chip {
  display: inline-flex;
  align-items: center;
  height: $hui-badge-height;
  padding: 0 $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  line-height: 1;
  color: $hui-text-color-secondary;
  background-color: $hui-bg-color-subtle;
  border-radius: $hui-radius-sm;

  &.is-pill {
    border-radius: $hui-radius-pill;
  }

  &.is-accent {
    color: $hui-color-primary-text;
    background-color: $hui-color-primary-light;
  }

  &.is-solid {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
  }

  &.is-outline {
    color: $hui-text-color-secondary;
    background-color: transparent;
    border: $hui-hairline;
  }

  /* 置顶/精华这类运营标记：语义色浅底 + 深字，不引入第二种强调色 */
  &.is-top {
    color: $hui-color-danger;
    background-color: $hui-color-danger-light;
  }

  &.is-warn {
    color: $hui-color-warning;
    background-color: $hui-color-warning-light;
  }

  &.is-on {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
  }
}

/* 单行/双行截断：列表标题与昵称统一用它们，不再各页重写 */
.hui-ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hui-clamp-2 {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

/* 列表行之间的一根细线，最后一行自动去掉 */
.hui-row-line {
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }
}

/* 详情页底部操作栏的「更多」入口：竖排图标 + 文字，与 state-icon 同一视觉重量 */
.hui-action-more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  flex-shrink: 0;
  min-width: $hui-tap-height;
  min-height: $hui-tap-height;
  padding: 0 $hui-spacing-xs;
  color: $hui-text-color-secondary;

  &__text {
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    line-height: 1.2;
    color: $hui-text-color-secondary;
  }
}

/* 详情页收藏态下的「归入收藏夹」入口：竖排图标 + 文字，与「更多」同一视觉重量 */
.hui-folder-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  flex-shrink: 0;
  min-width: $hui-tap-height;
  min-height: $hui-tap-height;
  padding: 0 $hui-spacing-xs;
  color: $hui-text-color-secondary;

  &__text {
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    line-height: 1.2;
    color: $hui-color-primary-text;
  }
}
</style>
