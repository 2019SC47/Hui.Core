<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

interface BannerFrame {
  id: number;
  svg: string;
}

const FONT = "'PingFang SC','HarmonyOS Sans SC','Microsoft YaHei',sans-serif";

function makeFrame(
  id: number,
  colors: { from: string; mid: string; to: string; deep: string; accent: string },
  title: string,
  tip1: string,
  tip2: string,
): BannerFrame {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 180" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${colors.from}"/>
      <stop offset="0.5" stop-color="${colors.mid}"/>
      <stop offset="1" stop-color="${colors.to}"/>
    </linearGradient>
  </defs>
  <rect width="1500" height="180" fill="url(#bg${id})"/>
  <circle cx="1180" cy="15" r="95" fill="#ffffff" opacity="0.16"/>
  <circle cx="260" cy="165" r="80" fill="#ffffff" opacity="0.12"/>
  <polygon points="560,180 740,40 920,180" fill="${colors.deep}" opacity="0.35"/>
  <polygon points="880,180 1070,65 1260,180" fill="${colors.accent}" opacity="0.4"/>
  <polygon points="60,180 180,95 300,180" fill="#ffffff" opacity="0.12"/>
  <text x="750" y="120" text-anchor="middle" font-size="70" font-weight="900" fill="#ffffff" stroke="${colors.deep}" stroke-width="4" paint-order="stroke" font-family="${FONT}">${title}</text>
  <rect x="1120" y="108" width="340" height="52" rx="10" fill="rgba(0,0,0,0.35)"/>
  <text x="1290" y="132" text-anchor="middle" font-size="16" font-weight="700" fill="${colors.accent}" font-family="${FONT}">${tip1}</text>
  <text x="1290" y="150" text-anchor="middle" font-size="12" fill="#ffffff" font-family="${FONT}">${tip2}</text>
  <text x="44" y="148" font-size="30" font-weight="900" font-style="italic" fill="#ffffff" opacity="0.92" font-family="${FONT}">bilibili</text>
</svg>`;
  return { id, svg };
}

const frames: BannerFrame[] = [
  makeFrame(
    1,
    { from: '#8fbf3f', mid: '#c6d92e', to: '#5da838', deep: '#3d7d2a', accent: '#ffe95c' },
    '黄绿合战',
    '9月24日~10月4日',
    '每天中午12点更新时间！',
  ),
  makeFrame(
    2,
    { from: '#5b7cfa', mid: '#8a5cf6', to: '#4638b8', deep: '#2f2a8f', accent: '#9ffce0' },
    '新番秋季企划',
    '10月新番陆续上线',
    '每周五 18:00 准时更新！',
  ),
  makeFrame(
    3,
    { from: '#ff7a9e', mid: '#ff9a5c', to: '#f65c7a', deep: '#c23a6b', accent: '#fff3b0' },
    '创作激励季',
    '投稿赢万元奖金',
    '活动期间天天有加码！',
  ),
];

const current = ref(0);
let timer: number | undefined;

function go(index: number) {
  current.value = (index + frames.length) % frames.length;
}

function next() {
  go(current.value + 1);
}

function startTimer() {
  stopTimer();
  timer = window.setInterval(next, 5000);
}

function stopTimer() {
  if (timer) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

onMounted(startTimer);
onBeforeUnmount(stopTimer);
</script>

<template>
  <div class="hero-banner" @mouseenter="stopTimer" @mouseleave="startTimer">
    <div class="track" :style="{ transform: `translateX(-${current * 100}%)` }">
      <div v-for="f in frames" :key="f.id" class="frame" v-html="f.svg" />
    </div>
    <div class="indicators">
      <button
        v-for="(f, i) in frames"
        :key="f.id"
        type="button"
        class="dot"
        :class="{ active: i === current }"
        @click="go(i)"
      />
    </div>
  </div>
</template>

<style scoped>
.hero-banner {
  position: relative;
  height: clamp(160px, 12vw, 210px);
  min-height: 160px;
  overflow: hidden;
}

.track {
  display: flex;
  height: 100%;
  transition: transform 0.5s ease;
}

.frame {
  flex: 0 0 100%;
  height: 100%;
}

.frame :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.indicators {
  position: absolute;
  right: 20px;
  bottom: 10px;
  display: flex;
  gap: 6px;
}

.dot {
  width: 14px;
  height: 4px;
  border: none;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.45);
  cursor: pointer;
  transition: all 0.2s ease;
}

.dot.active {
  width: 22px;
  background: var(--bg-card);
}
</style>
