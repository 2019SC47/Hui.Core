<script setup lang="ts">
defineProps<{ title: string; message: string; kind?: 'empty' | 'error' | 'offline' }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="state-panel" :class="`state-panel--${kind || 'empty'}`">
    <div class="state-panel__mark"></div>
    <div>
      <h3>{{ title }}</h3>
      <p>{{ message }}</p>
    </div>
    <button v-if="kind === 'error'" class="text-button" @click="$emit('retry')">重新加载</button>
  </div>
</template>
