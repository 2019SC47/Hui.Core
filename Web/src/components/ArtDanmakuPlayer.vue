<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Artplayer from 'artplayer';
import artplayerPluginDanmuku from 'artplayer-plugin-danmuku';
import type { Danmu, Result as DanmukuResult } from 'artplayer-plugin-danmuku';
import { ElMessage } from 'element-plus';

import { addDanmaku, getDanmaku } from '@/api/modules/video';
import { useAuthStore } from '@/stores/auth';
import type { VideoDanmakuDto } from '@/types/video';

const props = withDefaults(
  defineProps<{
    url: string;
    poster?: string;
    videoId?: string;
    danmakuEnabled?: boolean;
    autoplay?: boolean;
    initialTime?: number;
  }>(),
  {
    poster: '',
    videoId: '',
    danmakuEnabled: true,
    autoplay: false,
    initialTime: 0,
  },
);

const emit = defineEmits<{
  (e: 'play'): void;
  (e: 'pause'): void;
  (e: 'error', positionSeconds: number): void;
  (e: 'timeupdate', currentTime: number, duration: number): void;
  (e: 'danmaku-sent', danmaku: VideoDanmakuDto): void;
}>();

const auth = useAuthStore();
const artContainerRef = ref<HTMLDivElement | null>(null);
let artInstance: Artplayer | null = null;
let danmukuPluginInstance: DanmukuResult | null = null;

function convertCoreToArtMode(mode: number): 0 | 1 | 2 {
  if (mode === 2) return 1; // 顶部
  if (mode === 3) return 2; // 底部
  return 0; // 滚动
}

function convertArtToCoreMode(mode?: number): number {
  if (mode === 1) return 2; // 顶部
  if (mode === 2) return 3; // 底部
  return 1; // 滚动
}

async function loadDanmakuData(): Promise<Danmu[]> {
  if (!props.videoId) return [];
  try {
    const list = await getDanmaku(props.videoId);
    return list.map((item: VideoDanmakuDto) => ({
      text: item.content,
      time: Number(item.timeSec),
      color: item.color || '#ffffff',
      mode: convertCoreToArtMode(item.mode),
    }));
  } catch {
    return [];
  }
}

async function handleBeforeEmit(danmu: Danmu): Promise<boolean> {
  if (!auth.isLogin) {
    ElMessage.warning('请登录后再发弹幕');
    return false;
  }
  if (!props.videoId) {
    ElMessage.info('当前视频未绑定云端 ID，弹幕仅在当前会话生效');
    return true;
  }

  try {
    const res = await addDanmaku(props.videoId, {
      content: danmu.text,
      timeSec: Math.round((danmu.time ?? (artInstance?.currentTime || 0)) * 10) / 10,
      color: danmu.color || '#ffffff',
      mode: convertArtToCoreMode(danmu.mode),
    });
    emit('danmaku-sent', res);
    ElMessage.success('弹幕发射成功');
    return true;
  } catch {
    ElMessage.error('弹幕发送失败');
    return false;
  }
}

function initPlayer() {
  if (!artContainerRef.value || !props.url) return;

  if (artInstance) {
    artInstance.destroy(false);
    artInstance = null;
  }

  const danmukuPlugin = artplayerPluginDanmuku({
    danmuku: loadDanmakuData,
    speed: 5,
    opacity: 1,
    fontSize: 22,
    color: '#ffffff',
    antiOverlap: true,
    synchronousPlayback: true,
    emitter: true,
    visible: props.danmakuEnabled,
    maxLength: 100,
    theme: 'dark',
    beforeEmit: handleBeforeEmit,
  });

  artInstance = new Artplayer({
    container: artContainerRef.value,
    url: props.url,
    poster: props.poster,
    autoplay: props.autoplay,
    volume: 0.7,
    isLive: false,
    muted: false,
    pip: true,
    autoSize: false,
    autoMini: true,
    screenshot: true,
    setting: true,
    loop: false,
    flip: true,
    playbackRate: true,
    aspectRatio: true,
    fullscreen: true,
    fullscreenWeb: true,
    miniProgressBar: true,
    theme: '#00aeec',
    plugins: [danmukuPlugin],
  });

  danmukuPluginInstance = (artInstance as unknown as { plugins: { artplayerPluginDanmuku: DanmukuResult } }).plugins?.artplayerPluginDanmuku;

  artInstance.on('play', () => emit('play'));
  artInstance.on('pause', () => emit('pause'));
  artInstance.on('video:error', () => {
    emit('error', artInstance?.currentTime || 0);
  });
  artInstance.on('video:loadedmetadata', () => {
    if (artInstance && props.initialTime > 0 && props.initialTime < artInstance.duration) {
      artInstance.currentTime = props.initialTime;
    }
  });
  artInstance.on('video:timeupdate', () => {
    if (artInstance) {
      emit('timeupdate', artInstance.currentTime, artInstance.duration);
    }
  });
}

watch(
  () => [props.url, props.videoId],
  () => {
    void nextTick(() => initPlayer());
  },
);

watch(
  () => props.danmakuEnabled,
  (val) => {
    if (danmukuPluginInstance) {
      if (val) danmukuPluginInstance.show();
      else danmukuPluginInstance.hide();
    }
  },
);

onMounted(() => {
  void nextTick(() => initPlayer());
});

onBeforeUnmount(() => {
  if (artInstance) {
    artInstance.destroy(false);
    artInstance = null;
  }
});

defineExpose({
  getArtInstance: () => artInstance,
  getDanmukuPlugin: () => danmukuPluginInstance,
});
</script>

<template>
  <div class="artplayer-app">
    <div ref="artContainerRef" class="artplayer-container" />
  </div>
</template>

<style scoped>
.artplayer-app {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
}

.artplayer-container {
  width: 100%;
  height: 100%;
}
</style>
