<template>
  <template v-if="item.visible && item.enabled">
    <!-- 无子项或子项全部隐藏时，渲染为单个菜单项 -->
    <el-menu-item
      v-if="!hasChildren(item)"
      :index="resolvePath(item.route)"
    >
      <i v-if="isIconfont(item.icon)" class="iconfont" :class="item.icon" />
      <el-icon v-else-if="item.icon">
        <component :is="item.icon" />
      </el-icon>
      <template #title>
        <span>{{ item.name }}</span>
      </template>
    </el-menu-item>

    <!-- 具有可见子项，渲染为折叠子菜单 -->
    <el-sub-menu
      v-else
      :index="resolvePath(item.route)"
      teleported
    >
      <template #title>
        <i v-if="isIconfont(item.icon)" class="iconfont" :class="item.icon" />
        <el-icon v-else-if="item.icon">
          <component :is="item.icon" />
        </el-icon>
        <span>{{ item.name }}</span>
      </template>
      <SidebarItem
        v-for="child in item.children"
        :key="child.id"
        :item="child"
        :base-path="resolvePath(item.route)"
      />
    </el-sub-menu>
  </template>
</template>

<script setup lang="ts">
import type { MenuItem } from '@/types/api'

const props = defineProps<{
  item: MenuItem
  basePath?: string
}>()

function hasChildren(menu: MenuItem): boolean {
  if (!menu.children || menu.children.length === 0) return false
  return menu.children.some(c => c.visible && c.enabled)
}

// 业务图标统一走 common/iconfont，约定以 icon- 前缀区分 Element Plus 图标组件
function isIconfont(icon?: string): boolean {
  return !!icon && icon.includes('icon-')
}

function resolvePath(routePath?: string | null): string {
  if (!routePath) {
    return '#'
  }
  if (routePath.startsWith('/')) {
    return routePath
  }
  if (!props.basePath) return `/${routePath}`
  return `${props.basePath}/${routePath}`.replace(/\/+/g, '/')
}
</script>
