<template>
  <template v-if="item.visible && item.enabled">
    <!-- 无子项或子项全部隐藏时，渲染为单个菜单项 -->
    <el-menu-item
      v-if="!hasChildren(item)"
      :index="resolvePath(item.route)"
    >
      <el-icon v-if="item.icon">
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
        <el-icon v-if="item.icon">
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

function resolvePath(routePath: string): string {
  if (routePath.startsWith('/')) {
    return routePath
  }
  if (!props.basePath) return `/${routePath}`
  return `${props.basePath}/${routePath}`.replace(/\/+/g, '/')
}
</script>
