<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const width = ref(window.innerWidth)
const height = ref(window.innerHeight)
const scale = computed(() => Math.min(width.value / 1920, height.value / 1080))

function resize() {
  width.value = window.innerWidth
  height.value = window.innerHeight
}

onMounted(() => window.addEventListener('resize', resize))
onBeforeUnmount(() => window.removeEventListener('resize', resize))
</script>

<template>
  <div class="scale-viewport">
    <div class="scale-stage" :style="{ transform: `translate(-50%, -50%) scale(${scale})` }">
      <slot />
    </div>
  </div>
</template>
