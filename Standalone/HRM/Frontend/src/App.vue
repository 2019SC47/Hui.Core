<template>
  <div class="shell">
    <header class="shell-header">
      <div class="brand">
        <span class="brand-mark">HRM</span>
        <span class="brand-name">人事档案工作台</span>
      </div>
      <nav class="nav">
        <RouterLink to="/me" class="nav-item">我的档案</RouterLink>
        <RouterLink to="/employees" class="nav-item">员工档案</RouterLink>
      </nav>
      <div class="credential">
        <el-tag :type="hasToken ? 'success' : 'warning'" effect="plain">
          {{ hasToken ? '已载入凭据' : '未载入凭据' }}
        </el-tag>
        <el-button size="small" @click="dialogVisible = true">凭据</el-button>
      </div>
    </header>

    <main class="shell-body">
      <RouterView />
    </main>

    <el-dialog v-model="dialogVisible" title="访问凭据" width="560px" :close-on-click-modal="false">
      <p class="dialog-hint">
        本工作台不提供登录，凭据统一由主平台签发。在此填入主平台登录得到的 access token（JWT），
        只保存在当前浏览器 localStorage，用于调用本工程后端。
      </p>
      <el-input v-model="tokenInput" type="textarea" :rows="5" placeholder="粘贴 access token" />
      <template #footer>
        <el-button @click="clearToken">清除</el-button>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveToken">保存并刷新</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getToken, setToken } from './api/client'

const dialogVisible = ref(false)
const tokenInput = ref(getToken())
const hasToken = ref(Boolean(getToken()))

function saveToken() {
  setToken(tokenInput.value.trim())
  hasToken.value = Boolean(getToken())
  dialogVisible.value = false
  ElMessage.success('凭据已保存')
  window.location.reload()
}

function clearToken() {
  setToken('')
  tokenInput.value = ''
  hasToken.value = false
  dialogVisible.value = false
  window.location.reload()
}
</script>

<style>
html, body, #app { margin: 0; min-height: 100%; font-family: Inter, 'Microsoft YaHei', sans-serif; }
body { background: #f5f7fa; color: #263446; }
</style>

<style scoped>
.shell { min-height: 100vh; }
.shell-header {
  display: flex;
  align-items: center;
  gap: 28px;
  padding: 0 24px;
  height: 56px;
  background: #fff;
  border-bottom: 1px solid #e6ebf2;
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  background: #2f6fed;
  color: #fff;
  font-size: 12px;
  letter-spacing: 1px;
}
.brand-name { font-size: 15px; font-weight: 600; }
.nav { display: flex; gap: 6px; flex: 1; }
.nav-item {
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 14px;
  color: #4a5768;
  text-decoration: none;
}
.nav-item:hover { background: #eef3fb; }
.nav-item.router-link-active { background: #e8f0ff; color: #2f6fed; font-weight: 600; }
.credential { display: flex; align-items: center; gap: 8px; }
.shell-body { padding: 20px 24px 40px; }
.dialog-hint { margin: 0 0 12px; font-size: 13px; line-height: 1.7; color: #7a8699; }
</style>
