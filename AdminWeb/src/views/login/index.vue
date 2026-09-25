<template>
  <div class="login-container">
    <div class="login-box">
      <!-- 头部品牌 -->
      <div class="login-header">
        <div class="logo">P</div>
        <h2 class="title">{{ appTitle }}</h2>
        <p class="subtitle">统一企业级数字化管理平台</p>
      </div>

      <!-- 登录表单 -->
      <el-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        class="login-form"
        @keyup.enter="handleLogin"
      >
        <el-form-item prop="userName">
          <el-input
            v-model="formData.userName"
            placeholder="请输入账号 (如: admin)"
            :prefix-icon="User"
            size="large"
            clearable
          />
        </el-form-item>

        <el-form-item prop="password">
          <el-input
            v-model="formData.password"
            type="password"
            placeholder="请输入密码 (如: 123456)"
            :prefix-icon="Lock"
            size="large"
            show-password
          />
        </el-form-item>

        <div class="form-actions">
          <el-checkbox v-model="formData.rememberMe">记住账号</el-checkbox>
          <div class="quick-fill">
            快捷填充：
            <el-link type="primary" :underline="false" @click="fillAccount('admin')">管理员</el-link>
            <el-divider direction="vertical" />
            <el-link type="primary" :underline="false" @click="fillAccount('user')">普通用户</el-link>
          </div>
        </div>

        <el-button
          type="primary"
          size="large"
          class="login-btn"
          :loading="loading"
          @click="handleLogin"
        >
          {{ loading ? '登录中...' : '登 录' }}
        </el-button>
      </el-form>

      <!-- 底部版权 -->
      <div class="login-footer">
        <p>© 2026 PEMS Core. All Rights Reserved.</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { storage } from '@/utils/storage'

const appTitle = import.meta.env.VITE_APP_TITLE || 'PEMS 管理系统'
const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const loading = ref<boolean>(false)

const formData = reactive({
  userName: '',
  password: '',
  rememberMe: true
})

const rules: FormRules = {
  userName: [{ required: true, message: '请输入账号名称', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }]
}

onMounted(() => {
  const savedUserName = storage.get<string>('saved_username')
  if (savedUserName) {
    formData.userName = savedUserName
    formData.password = '123456'
  }
})

function fillAccount(role: 'admin' | 'user') {
  formData.userName = role
  formData.password = '123456'
}

async function handleLogin() {
  if (!formRef.value) return

  await formRef.value.validate(async valid => {
    if (!valid) return

    loading.value = true
    try {
      await authStore.login({
        userName: formData.userName,
        password: formData.password
      })

      if (formData.rememberMe) {
        storage.set('saved_username', formData.userName)
      } else {
        storage.remove('saved_username')
      }

      ElMessage.success('登录成功')
      const redirect = (route.query.redirect as string) || '/'
      router.push(redirect)
    } catch (error: any) {
      ElMessage.error(error.message || '登录失败，请检查账号密码')
    } finally {
      loading.value = false
    }
  })
}
</script>

<style scoped lang="scss">
.login-container {
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%);
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    width: 600px;
    height: 600px;
    background: radial-gradient(circle, rgba(59, 130, 246, 0.15) 0%, transparent 70%);
    top: -150px;
    left: -150px;
    border-radius: 50%;
  }

  &::after {
    content: '';
    position: absolute;
    width: 500px;
    height: 500px;
    background: radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, transparent 70%);
    bottom: -150px;
    right: -150px;
    border-radius: 50%;
  }

  .login-box {
    position: relative;
    z-index: 1;
    width: 420px;
    padding: 40px;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(10px);
    border-radius: 16px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);

    .login-header {
      text-align: center;
      margin-bottom: 32px;

      .logo {
        width: 48px;
        height: 48px;
        margin: 0 auto 12px;
        background: linear-gradient(135deg, #2563eb, #3b82f6);
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 26px;
        font-weight: 700;
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
      }

      .title {
        font-size: 22px;
        font-weight: 700;
        color: #1e293b;
        margin: 0;
      }

      .subtitle {
        font-size: 13px;
        color: #64748b;
        margin-top: 6px;
      }
    }

    .form-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      font-size: 13px;

      .quick-fill {
        color: #64748b;
        font-size: 12px;
      }
    }

    .login-btn {
      width: 100%;
      height: 44px;
      font-size: 15px;
      font-weight: 600;
      border-radius: 8px;
      background: linear-gradient(90deg, #2563eb, #3b82f6);
      border: none;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
      transition: all 0.2s;

      &:hover {
        opacity: 0.92;
        transform: translateY(-1px);
      }
    }

    .login-footer {
      margin-top: 28px;
      text-align: center;
      font-size: 12px;
      color: #94a3b8;
    }
  }
}
</style>
