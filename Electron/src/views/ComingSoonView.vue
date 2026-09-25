<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import ComingSoon from '@/components/ComingSoon.vue';

const route = useRoute();
const title = computed(() => (route.meta.title as string | undefined) ?? '功能建设中');
const stage = computed(() => (route.meta.stage as string | undefined) ?? '后续阶段');
const detail = computed(() => route.meta.detail as string | undefined);
</script>

<template>
  <ComingSoon :title="title" :stage="stage" :detail="detail" />
</template>
