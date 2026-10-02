<template>
  <el-breadcrumb separator="/" class="app-breadcrumb">
    <el-breadcrumb-item
      v-for="(item, index) in breadcrumbs"
      :key="item.path"
    >
      <span
        v-if="index === breadcrumbs.length - 1"
        class="is-current"
      >
        {{ item.meta.title }}
      </span>
      <a v-else @click.prevent="handleLink(item)">
        {{ item.meta.title }}
      </a>
    </el-breadcrumb-item>
  </el-breadcrumb>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationMatched } from 'vue-router'

const route = useRoute()
const router = useRouter()
const breadcrumbs = ref<RouteLocationMatched[]>([])

function getBreadcrumbs() {
  const matched = route.matched.filter(item => item.meta && item.meta.title && !item.meta.hidden)
  breadcrumbs.value = matched
}

function handleLink(item: RouteLocationMatched) {
  if (item.redirect) {
    router.push(item.redirect as string)
    return
  }
  router.push(item.path)
}

watch(
  () => route.path,
  () => getBreadcrumbs(),
  { immediate: true }
)
</script>

<style scoped lang="scss">
.app-breadcrumb {
  font-size: 14px;
  min-width: 0;

  .is-current {
    color: var(--el-text-color-secondary);
    cursor: text;
  }

  a {
    color: var(--el-text-color-regular);
    cursor: pointer;
    font-weight: 500;

    &:hover {
      color: var(--el-color-primary);
    }
  }
}
</style>
