<template>
  <el-config-provider :locale="zhCn" :size="size">
    <router-view />
  </el-config-provider>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

const size = ref<'default' | 'small' | 'large'>('default')
</script>

<style>
/* App 基础全局样式已在 index.scss 中 */
</style>
