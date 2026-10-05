<template>
  <view ref="rootRef" class="flow-diagram">
    <!-- #ifdef H5 -->
    <view class="flow-diagram__canvas" />
    <!-- #endif -->

    <!-- #ifndef H5 -->
    <view class="fdcss">
      <template v-for="(node, index) in model.nodes" :key="node.key">
        <view v-if="index > 0" class="fdcss__link" :class="`is-${model.edges[index - 1].state}`">
          <view class="fdcss__link-line" />
          <view class="fdcss__link-arrow" />
        </view>

        <view v-if="node.kind !== 'task'" class="fdcss__pill" :class="`is-${node.state}`">
          <text class="fdcss__pill-name">{{ node.name }}</text>
          <text v-if="node.sub" class="fdcss__pill-sub">{{ node.sub }}</text>
        </view>

        <view v-else class="fdcss__box" :class="`is-${node.state}`">
          <view class="fdcss__box-head">
            <text class="fdcss__box-name">{{ node.name }}</text>
            <text class="fdcss__box-status">{{ node.sub }}</text>
          </view>
          <text v-if="node.actorsText" class="fdcss__box-actors">{{ node.actorsText }}</text>
          <text v-if="node.comment" class="fdcss__box-comment">{{ node.comment }}</text>
        </view>
      </template>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';

/** 节点状态：start 起点胶囊 / passed 已走完 / current 当前 / rejected 驳回 / idle 未走到。 */
export interface FlowDiagramNode {
  key: string;
  kind: 'start' | 'task' | 'end';
  name: string;
  sub?: string;
  state: string;
  /** task 节点的办理人摘要（非 H5 端展示用）。 */
  actorsText?: string;
  comment?: string;
}

export interface FlowDiagramEdge {
  from: string;
  to: string;
  state: string;
}

export interface FlowDiagramModel {
  nodes: FlowDiagramNode[];
  edges: FlowDiagramEdge[];
}

const props = defineProps<{ model: FlowDiagramModel }>();

// #ifdef H5
type LogicFlowCtor = typeof import('@logicflow/core').default;
type LogicFlowInstance = InstanceType<LogicFlowCtor>;

const rootRef = ref<HTMLElement | null>(null);
let flow: LogicFlowInstance | null = null;

/* 颜色与 uni.scss 令牌对应：品牌 #fb7299 / 危险 #dc2626 / 成功 #15803d / 中性边 #e2e5ea */
const NODE_STYLE: Record<string, { fill: string; stroke: string }> = {
  'start-start': { fill: '#fff0f4', stroke: '#fb7299' },
  'task-passed': { fill: '#fff0f4', stroke: '#fb7299' },
  'task-current': { fill: '#ffffff', stroke: '#fb7299' },
  'task-rejected': { fill: '#fdecec', stroke: '#dc2626' },
  'task-idle': { fill: '#f5f6f8', stroke: '#e2e5ea' },
  'end-passed': { fill: '#ecf6ef', stroke: '#15803d' },
  'end-rejected': { fill: '#fdecec', stroke: '#dc2626' },
  'end-idle': { fill: '#f5f6f8', stroke: '#e2e5ea' },
};

const EDGE_COLOR: Record<string, string> = {
  passed: '#fb7299',
  rejected: '#dc2626',
  idle: '#c9cdd4',
};

function nodeStyleKey(node: FlowDiagramNode): string {
  return node.kind === 'task' ? `task-${node.state}` : `${node.kind}-${node.state}`;
}

async function renderDiagram(): Promise<void> {
  const root = rootRef.value as unknown as { $el?: HTMLElement } | null;
  const host = (root?.$el ?? root) as HTMLElement | null;
  const canvas = host?.querySelector<HTMLElement>('.flow-diagram__canvas');
  if (!canvas || !props.model.nodes.length) {
    return;
  }

  const { default: LogicFlow } = await import('@logicflow/core');
  await import('@logicflow/core/dist/index.css');

  const width = canvas.clientWidth || 343;
  const pillHeight = 44;
  const nodeHeight = 64;
  const gap = 44;
  const height =
    props.model.nodes.reduce(
      (total, node) => total + (node.kind === 'task' ? nodeHeight : pillHeight) + gap,
      0
    ) + 8;

  canvas.style.height = `${height}px`;
  canvas.innerHTML = '';

  const centerX = width / 2;
  let cursor = 4;
  const nodes = props.model.nodes.map((node) => {
    const isPill = node.kind !== 'task';
    const h = isPill ? pillHeight : nodeHeight;
    const data = {
      id: node.key,
      type: 'rect',
      x: centerX,
      y: cursor + h / 2,
      text: [node.name, node.sub].filter(Boolean).join('\n'),
      properties: {
        width: isPill ? 210 : 250,
        height: h,
        style: {
          ...(NODE_STYLE[nodeStyleKey(node)] ?? NODE_STYLE['task-idle']),
          strokeWidth: 2,
          radius: isPill ? 22 : 10,
        },
      },
    };
    cursor += h + gap;
    return data;
  });

  const edges = props.model.edges.map((edge, index) => ({
    id: `edge-${index}`,
    type: 'polyline',
    sourceNodeId: edge.from,
    targetNodeId: edge.to,
    properties: {
      style: {
        stroke: EDGE_COLOR[edge.state] ?? EDGE_COLOR.idle,
        strokeWidth: 2,
        ...(edge.state === 'idle' ? { strokeDasharray: '5,5' } : {}),
      },
    },
  }));

  flow = new LogicFlow({
    container: canvas,
    isSilentMode: true,
    stopZoomGraph: true,
    stopScrollGraph: true,
    stopMoveGraph: true,
    grid: false,
    width,
    height,
  });
  flow?.render({ nodes, edges });
}

onMounted(() => {
  void nextTick(renderDiagram);
});

watch(
  () => props.model,
  () => {
    void nextTick(renderDiagram);
  },
  { deep: true }
);
// #endif
</script>

<!-- #ifndef H5 -->
<style lang="scss" scoped>
/* 小程序端 CSS 自绘兜底：与 H5 LogicFlow 版同一配色语义 */
.fdcss {
  display: flex;
  flex-direction: column;

  &__pill {
    align-self: center;
    display: flex;
    align-items: baseline;
    gap: $hui-spacing-sm;
    max-width: 100%;
    padding: $hui-spacing-xs $hui-spacing-lg;
    border-radius: $hui-radius-pill;

    &.is-start {
      background: $hui-color-primary-light;

      .fdcss__pill-name {
        color: $hui-color-primary-text;
      }
    }

    &.is-passed {
      background: $hui-color-success-light;

      .fdcss__pill-name {
        color: $hui-color-success;
      }
    }

    &.is-rejected {
      background: $hui-color-danger-light;

      .fdcss__pill-name {
        color: $hui-color-danger;
      }
    }

    &.is-idle {
      background: $hui-bg-color-subtle;

      .fdcss__pill-name {
        color: $hui-text-color-secondary;
      }
    }
  }

  &__pill-name {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    line-height: 40rpx;
  }

  &__pill-sub {
    font-size: $hui-font-size-xs;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__link {
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: center;
    height: 56rpx;
    padding: 4rpx 0;

    &.is-passed .fdcss__link-line {
      background: $hui-color-primary;
    }

    &.is-rejected .fdcss__link-line {
      background: $hui-color-danger;
    }

    &.is-idle .fdcss__link-line {
      border-left: 3rpx dashed $hui-border-color;
    }

    &.is-passed .fdcss__link-arrow {
      border-top: 13rpx solid $hui-color-primary;
    }

    &.is-rejected .fdcss__link-arrow {
      border-top: 13rpx solid $hui-color-danger;
    }

    &.is-idle .fdcss__link-arrow {
      border-top: 13rpx solid $hui-border-color;
    }
  }

  &__link-line {
    flex: 1;
    width: 3rpx;
  }

  &__link-arrow {
    width: 0;
    height: 0;
    border-left: 11rpx solid transparent;
    border-right: 11rpx solid transparent;
  }

  &__box {
    padding: $hui-spacing-sm $hui-spacing-base;
    border: 3rpx solid $hui-border-color;
    border-radius: $hui-radius-lg;
    background: $hui-bg-color;

    &.is-passed {
      border-color: $hui-color-primary;
      background: $hui-color-primary-light;
    }

    &.is-current {
      border-color: $hui-color-primary;
    }

    &.is-rejected {
      border-color: $hui-color-danger;
      background: $hui-color-danger-light;
    }

    &.is-idle {
      background: $hui-bg-color-subtle;
    }
  }

  &__box-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__box-name {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__box-status {
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }

  &__box-actors {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }

  &__box-comment {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }
}
</style>
<!-- #endif -->
