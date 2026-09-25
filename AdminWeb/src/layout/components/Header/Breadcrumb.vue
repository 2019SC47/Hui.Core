<template>
  <el-breadcrumb separator="/" class="app-breadcrumb">
    <transition-group name="breadcrumb">
      <el-breadcrumb-item
        v-for="(item, index) in breadcrumbs"
        :key="item.path"
      >
        <span
          v-if="index === breadcrumbs.length - 1"
          class="no-redirect"
        >
          {{ item.meta.title }}
        </span>
        <a v-else @click.prevent="handleLink(item)">
          {{ item.meta.title }}
        </a>
      </el-breadcrumb-item>
    </transition-group>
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
  line-height: 50px;
  margin-left: 12px;

  .no-redirect {
    color: #909399;
    cursor: text;
  }

  a {
    color: #606266;
    cursor: pointer;
    font-weight: 500;

    &:hover {
      color: #409eff;
    }
  }
}
</style>
