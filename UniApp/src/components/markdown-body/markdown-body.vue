<template>
  <view class="markdown-body">
    <template v-for="(block, blockIndex) in blocks" :key="blockIndex">
      <text
        v-if="block.type === 'heading'"
        class="md-heading"
        :class="'md-heading--' + Math.min(block.level ?? 1, 4)"
        >{{ block.text }}</text
      >

      <view v-else-if="block.type === 'paragraph'" class="md-paragraph">
        <view v-for="(line, lineIndex) in block.lines" :key="lineIndex" class="md-line">
          <template v-for="(run, runIndex) in line">
            <image v-if="run.image" class="md-inline-image" :src="resolveSrc(run.src)" mode="widthFix" />
            <text
              v-else
              class="md-run"
              :class="{
                'md-run--bold': run.bold,
                'md-run--italic': run.italic,
                'md-run--code': run.code,
                'md-run--link': Boolean(run.href),
              }"
              @tap="run.href ? openLink(run.href) : undefined"
              >{{ run.text }}</text
            >
          </template>
        </view>
      </view>

      <scroll-view v-else-if="block.type === 'code'" class="md-code" scroll-x>
        <text class="md-code__text">{{ block.text }}</text>
      </scroll-view>

      <view v-else-if="block.type === 'quote'" class="md-quote">
        <view v-for="(line, lineIndex) in block.lines" :key="lineIndex" class="md-line">
          <template v-for="(run, runIndex) in line">
            <image v-if="run.image" class="md-inline-image" :src="resolveSrc(run.src)" mode="widthFix" />
            <text
              v-else
              class="md-run"
              :class="{
                'md-run--bold': run.bold,
                'md-run--italic': run.italic,
                'md-run--code': run.code,
                'md-run--link': Boolean(run.href),
              }"
              @tap="run.href ? openLink(run.href) : undefined"
              >{{ run.text }}</text
            >
          </template>
        </view>
      </view>

      <view v-else-if="block.type === 'list'" class="md-list">
        <view v-for="(item, itemIndex) in block.items" :key="itemIndex" class="md-list__item">
          <text class="md-list__marker">{{ block.ordered ? `${(block.start ?? 1) + itemIndex}.` : '•' }}</text>
          <view class="md-list__content">
            <template v-for="(run, runIndex) in item">
              <image v-if="run.image" class="md-inline-image" :src="resolveSrc(run.src)" mode="widthFix" />
              <text
                v-else
                class="md-run"
                :class="{
                  'md-run--bold': run.bold,
                  'md-run--italic': run.italic,
                  'md-run--code': run.code,
                  'md-run--link': Boolean(run.href),
                }"
                @tap="run.href ? openLink(run.href) : undefined"
                >{{ run.text }}</text
              >
            </template>
          </view>
        </view>
      </view>

      <image v-else-if="block.type === 'image'" class="md-image" :src="resolveSrc(block.src)" mode="widthFix" />

      <view v-else-if="block.type === 'hr'" class="md-hr" />
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { parseMarkdown } from '@/utils/markdown';
import { toFileUrl } from '@/utils/format';
import { showToast } from '@/utils/ui';

const props = defineProps<{ content?: string }>();

const blocks = computed(() => parseMarkdown(props.content ?? ''));

/** 站内相对图片要补全 Host，小程序 image 组件只认绝对地址。 */
function resolveSrc(src?: string): string {
  return toFileUrl(src);
}

function openLink(href?: string): void {
  if (!href) {
    return;
  }

  // #ifdef H5
  window.open(toFileUrl(href), '_blank');
  // #endif

  // #ifndef H5
  uni.setClipboardData({
    data: toFileUrl(href),
    success: () => showToast('链接已复制，请在浏览器中打开'),
  });
  // #endif
}
</script>

<style lang="scss" scoped>
.markdown-body {
  font-size: $hui-font-size-md;
  line-height: $hui-line-height-loose;
  color: $hui-text-color;
}

.md-heading {
  display: block;
  margin: $hui-spacing-md 0 $hui-spacing-sm;
  font-weight: $hui-font-weight-semibold;
  line-height: $hui-line-height-tight;

  &--1 {
    font-size: $hui-font-size-title;
  }

  &--2 {
    font-size: $hui-font-size-xl;
  }

  &--3 {
    font-size: $hui-font-size-lg;
  }

  &--4 {
    font-size: $hui-font-size-md;
  }
}

.md-paragraph {
  margin-bottom: $hui-spacing-base;
}

.md-line {
  min-height: calc(#{$hui-font-size-md} * #{$hui-line-height-loose});
}

.md-run {
  font-size: inherit;
  line-height: inherit;

  &--bold {
    font-weight: $hui-font-weight-semibold;
  }

  &--italic {
    font-style: italic;
  }

  &--code {
    padding: 2rpx $hui-spacing-xs;
    font-family: Menlo, Consolas, monospace;
    font-size: $hui-font-size-sm;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-sm;
  }

  &--link {
    color: $hui-color-primary-text;
    text-decoration: underline;
  }
}

.md-code {
  margin-bottom: $hui-spacing-base;
  background: $hui-bg-color-subtle;
  border-radius: $hui-radius-base;

  &__text {
    display: block;
    padding: $hui-spacing-sm $hui-spacing-base;
    font-family: Menlo, Consolas, monospace;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    white-space: pre;
    color: $hui-text-color;
  }
}

.md-quote {
  margin-bottom: $hui-spacing-base;
  padding: $hui-spacing-xs $hui-spacing-base;
  background: $hui-bg-color-subtle;
  border-left: 6rpx solid $hui-color-primary-border;
  border-radius: 0 $hui-radius-sm $hui-radius-sm 0;
  color: $hui-text-color-secondary;
}

.md-list {
  margin-bottom: $hui-spacing-base;
}

.md-list__item {
  display: flex;
  align-items: flex-start;
  padding: $hui-spacing-xs 0;
}

.md-list__marker {
  flex-shrink: 0;
  min-width: $hui-spacing-lg;
  color: $hui-color-primary-text;
}

.md-list__content {
  flex: 1;
  min-width: 0;
}

.md-inline-image {
  display: block;
  max-width: 100%;
  margin: $hui-spacing-xs 0;
  border-radius: $hui-radius-base;
}

.md-image {
  display: block;
  width: 100%;
  max-width: 100%;
  margin: $hui-spacing-sm 0 $hui-spacing-base;
  border-radius: $hui-radius-base;
  background: $hui-bg-color-page;
}

.md-hr {
  height: 0;
  margin: $hui-spacing-md 0;
  border-top: $hui-hairline;
}
</style>
