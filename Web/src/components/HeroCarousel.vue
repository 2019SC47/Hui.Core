<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Banner } from '@/types/portal';

const props = defineProps<{
  banners: Banner[];
}>();

const current = ref(0);
const failed = ref<Record<number, boolean>>({});
let timer: number | undefined;

function go(index: number) {
  current.value = (index + props.banners.length) % props.banners.length;
}

function prev() {
  go(current.value - 1);
}

function next() {
  go(current.value + 1);
}

function startTimer() {
  stopTimer();
  timer = window.setInterval(next, 4500);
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
  <div class="carousel" @mouseenter="stopTimer" @mouseleave="startTimer">
    <div class="track" :style="{ transform: `translateX(-${current * 100}%)` }">
      <div
        v-for="banner in banners"
        :key="banner.id"
        class="slide"
        :style="failed[banner.id] ? { background: `linear-gradient(135deg, ${banner.color}, rgba(0,0,0,.35))` } : { background: banner.color }"
      >
        <img
          v-if="!failed[banner.id]"
          :src="banner.image"
          :alt="banner.title"
          @error="failed[banner.id] = true"
        />
        <div class="caption">
          <span class="ellipsis-1">{{ banner.title }}</span>
        </div>
      </div>
    </div>
    <button type="button" class="arrow left" @click="prev">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="15 18 9 12 15 6" />
      </svg>
    </button>
    <button type="button" class="arrow right" @click="next">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 18 15 12 9 6" />
      </svg>
    </button>
    <div class="indicators">
      <button
        v-for="(banner, i) in banners"
        :key="banner.id"
        type="button"
        class="dot"
        :class="{ active: i === current }"
        @click="go(i)"
      />
    </div>
  </div>
</template>

<style scoped>
.carousel {
  position: relative;
  height: 200px;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}

.track {
  display: flex;
  height: 100%;
  transition: transform 0.5s ease;
}

.slide {
  position: relative;
  flex: 0 0 100%;
  height: 100%;
}

.slide img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 28px 14px 10px;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.55));
}

.caption span {
  display: block;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
}

.arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 44px;
  border: none;
  background: rgba(0, 0, 0, 0.25);
  opacity: 0;
  transition: opacity 0.2s ease;
  cursor: pointer;
}

.carousel:hover .arrow {
  opacity: 1;
}

.arrow.left {
  left: 0;
  border-radius: 0 8px 8px 0;
}

.arrow.right {
  right: 0;
  border-radius: 8px 0 0 8px;
}

.indicators {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 8px;
  display: flex;
  justify-content: center;
  gap: 6px;
}

.dot {
  width: 8px;
  height: 4px;
  border: none;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition: all 0.2s ease;
}

.dot.active {
  width: 18px;
  background: #fff;
}
</style>
