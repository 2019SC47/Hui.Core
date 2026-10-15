<template>
  <div class="login-wrapper">
    <div class="login-card">
      <div class="login-header">
        <el-icon class="brand-icon"><OfficeBuilding /></el-icon>
        <h2 class="title">PEMS 企业协作门户</h2>
        <p class="subtitle">面向供应商与外部合作单位的专属协同通道</p>
      </div>

      <el-form :model="form" :rules="rules" ref="formRef" class="login-form" size="large">
        <el-form-item prop="account">
          <el-input
            v-model="form.account"
            placeholder="账号 / 手机 / 邮箱"
            :prefix-icon="User"
            clearable
          />
        </el-form-item>

        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="登录密码"
            :prefix-icon="Lock"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <div class="form-actions">
          <el-button type="primary" :loading="loading" class="submit-btn" @click="handleLogin">
            登录进入门户
          </el-button>
        </div>

        <div class="footer-links">
          <span>收到邀请码？</span>
          <el-button link type="primary" @click="$router.push('/invitations/accept')">
            凭邀请加入企业
          </el-button>
        </div>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCompanyStore } from '@/stores/company'
import { ElMessage, type FormInstance } from 'element-plus'
import { OfficeBuilding, User, Lock } from '@element-plus/icons-vue'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const companyStore = useCompanyStore()

const formRef = ref<FormInstance>()
const loading = ref(false)

const form = reactive({
  account: '',
  password: ''
})

const rules = {
  account: [{ required: true, message: '请输入登录账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function handleLogin() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    loading.value = true
    try {
      await authStore.login({
        account: form.account.trim(),
        password: form.password
      })
      ElMessage.success('登录成功')
      await companyStore.loadMyCompanies()

      const redirect = (route.query.redirect as string) || '/workbench'
      router.push(redirect)
    } finally {
      loading.value = false
    }
  })
}
</script>

<style scoped>
.login-wrapper {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  padding: 20px;
}

.login-card {
  width: 100%;
  max-width: 420px;
  background: #ffffff;
  border-radius: 12px;
  padding: 40px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
}

.login-header {
  text-align: center;
  margin-bottom: 32px;
}

.brand-icon {
  font-size: 40px;
  color: #2563eb;
  margin-bottom: 12px;
}

.title {
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 8px 0;
}

.subtitle {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}

.submit-btn {
  width: 100%;
  margin-top: 8px;
}

.footer-links {
  margin-top: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: #64748b;
}
</style>
