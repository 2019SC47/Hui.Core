<script setup lang="ts">
import { ref } from 'vue';
import type { Banner } from '@/types/portal';

defineProps<{
  banners: Banner[];
}>();

const failed = ref<Record<number, boolean>>({});

function markFailed(id: number) {
  failed.value[id] = true;
}
</script>

<template>
  <el-carousel class="hero-carousel el-carousel" :interval="4500" arrow="hover">
    <el-carousel-item v-for="banner in banners" :key="banner.id">
      <div
        class="slide"
        :style="failed[banner.id] ? { background: `linear-gradient(135deg, ${banner.color}, rgba(0, 0, 0, 0.35))` } : { background: banner.color }"
      >
        <img
          v-if="!failed[banner.id]"
          :src="banner.image"
          :alt="banner.title"
          @error="markFailed(banner.id)"
        />
        <div class="caption">
          <span class="title">{{ banner.title }}</span>
        </div>
      </div>
    </el-carousel-item>
  </el-carousel>
</template>

<style scoped>
.hero-carousel.el-carousel {
  height: clamp(220px, 26vw, 380px);
  border-radius: 8px;
  overflow: hidden;
}

.slide {
  position: relative;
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
  padding: 40px 24px 18px;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.6));
}

.title {
  color: #fff;
  font-size: 18px;
  font-weight: 600;
}
</style>
