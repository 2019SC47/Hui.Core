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

  /* 少数页面按 CSS 变量口径写样式，这里把令牌映射成变量，避免这些页面取不到值退化成无样式 */
  --hui-bg: #{$hui-bg-color-page};
  --hui-card: #{$hui-bg-color};
  --hui-fill: #{$hui-fill};
  --hui-line: #{$hui-border-color};
  --hui-text: #{$hui-text-color};
  --hui-text-secondary: #{$hui-text-color-secondary};
  --hui-text-tertiary: #{$hui-text-color-placeholder};
  --hui-primary: #{$hui-color-primary};
  --hui-primary-light: #{$hui-color-primary-light};
  --hui-radius-btn: #{$hui-radius-btn};
  --hui-radius-card: #{$hui-radius-lg};
  --hui-shadow-float: #{$hui-shadow-pop};
  --hui-gap-xs: #{$hui-spacing-xs};
  --hui-gap-sm: #{$hui-spacing-sm};
  --hui-gap-md: #{$hui-spacing-base};
  --hui-gap-lg: #{$hui-spacing-lg};
  --hui-gap-xl: #{$hui-spacing-xl};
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
 * 品牌色图标变体：图标色块（.hui-magnet）里的图形用。
 * data-URI SVG 的颜色在构建期烧死，CSS 的 currentColor 改不动它，
 * 所以粉色图形必须由 hui-icon-url 生成一份 %23fb7299 变体，而不是靠 color 继承。
 * 名称前缀 -primary-，避免和默认灰阶 .hui-icon--x 撞名。
 */
@each $icon-name, $icon-path in $hui-icons {
  .hui-icon--primary-#{$icon-name} {
    background-image: hui-icon-url($icon-name, '%23fb7299');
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

/*
 * 图标色块（magnet）：圆角方形浅底 + 居中品牌色图形，移动端扁平卡片风的功能入口与列表前置标识。
 * 底色只取品牌浅色或中性填充，不叠渐变与阴影；图形由 .hui-icon--primary-x 提供品牌粉变体。
 */
.hui-magnet {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 80rpx;
  height: 80rpx;
  background-color: $hui-color-primary-light;
  border-radius: $hui-radius-magnet;

  .hui-icon {
    width: 44rpx;
    height: 44rpx;
  }

  /* 用 iconfont 字形兜底的色块（少数没有 SVG 变体的图标）：颜色继承品牌粉 */
  .hui-glyph {
    font-size: 40rpx;
    color: $hui-color-primary;
  }

  &--sm {
    width: 64rpx;
    height: 64rpx;

    .hui-icon {
      width: 36rpx;
      height: 36rpx;
    }

    .hui-glyph {
      font-size: 32rpx;
    }
  }

  /* 中性色块：不承担品牌强调的次要入口，避免整页一种粉 */
  &--muted {
    background-color: $hui-fill;

    .hui-icon {
      /* 中性块用默认灰阶图形，不套品牌粉变体 */
      filter: none;
    }
  }
}

/* 四列功能宫格：图标色块在上、短标签在下；320px 宽下靠 fr 自动收缩不溢出 */
.hui-tile-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $hui-spacing-base $hui-spacing-sm;
  padding: $hui-spacing-base $hui-spacing-sm;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.hui-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $hui-spacing-sm;
  min-width: 0;

  &__label {
    max-width: 100%;
    overflow: hidden;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: $hui-text-color;
  }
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

/*
 * 品牌封面带：承载页面主标题与反白信息，颜色只用品牌实底（不做渐变）。
 * 三样板页（首页/登录/我的）共用，正文卡片以 .hui-sheet 上提压住其下沿。
 * 顶部留白交给页面按各端状态栏/胶囊自行处理。
 */
.hui-cover {
  padding: $hui-spacing-lg $hui-gap-page-x 72rpx;
  background-color: $hui-color-primary;
  color: $hui-text-color-inverse;

  &__title {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: 56rpx;
    color: $hui-text-color-inverse;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__sub {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: rgba(255, 255, 255, 0.82);
  }
}

/* 上提压住封面下沿的内容面板：圆角取面板档，弱阴影只给这一层真实浮起 */
.hui-sheet {
  position: relative;
  z-index: 1;
  margin: -48rpx $hui-gap-page-x 0;
  padding: $hui-spacing-base;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-sheet;
  box-shadow: $hui-shadow-card;
}
</style>
