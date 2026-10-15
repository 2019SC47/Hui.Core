<template>
  <div class="accept-invitation-container">
    <div class="invitation-card">
      <div class="card-header">
        <el-icon class="header-icon" :size="36"><Connection /></el-icon>
        <h2>受邀加入企业协同</h2>
        <p class="subtitle">请输入或确认邀请令牌，完成企业身份认证与授权</p>
      </div>

      <el-form :model="form" :rules="rules" ref="formRef" label-position="top">
        <el-form-item label="邀请令牌 (Invitation Token)" prop="token">
          <el-input
            v-model="form.token"
            placeholder="请输入接收到的邀请令牌"
            size="large"
            clearable
          >
            <template #prefix>
              <el-icon><Key /></el-icon>
            </template>
          </el-input>
        </el-form-item>

        <div v-if="!authStore.token" class="auth-hint">
          <el-alert
            title="您当前尚未登录"
            description="接受企业邀请需先绑定您的协同平台账号。如未登录，请先登录。"
            type="warning"
            show-icon
            :closable="false"
          />
        </div>

        <div class="action-section">
          <el-button
            v-if="!authStore.token"
            type="primary"
            size="large"
            class="action-btn"
            @click="goToLogin"
          >
            前往登录后再接受
          </el-button>
          <el-button
            v-else
            type="primary"
            size="large"
            :loading="loading"
            class="action-btn"
            @click="handleAccept"
          >
            立即接受并加入企业
          </el-button>

          <el-button
            v-if="authStore.token"
            text
            size="default"
            class="back-btn"
            @click="router.push('/')"
          >
            返回协同工作台
          </el-button>
        </div>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Connection, Key } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { useCompanyStore } from '@/stores/company'
import { acceptInvitationApi } from '@/api/auth'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const companyStore = useCompanyStore()

const formRef = ref<FormInstance>()
const loading = ref(false)

const form = ref({
  token: ''
})

const rules: FormRules = {
  token: [
    { required: true, message: '请输入有效的邀请令牌', trigger: 'blur' },
    { min: 6, message: '邀请令牌格式不正确', trigger: 'blur' }
  ]
}

onMounted(() => {
  const tokenQuery = route.query.token as string
  if (tokenQuery) {
    form.value.token = tokenQuery.trim()
  }
})

const goToLogin = () => {
  router.push({
    path: '/login',
    query: { redirect: route.fullPath }
  })
}

const handleAccept = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    loading.value = true
    try {
      const res = await acceptInvitationApi(form.value.token.trim())
      ElMessage.success('成功加入企业！已为您激活企业协同权限')
      
      const list = await companyStore.loadMyCompanies()
      if (res && res.companyId) {
        await companyStore.selectCompany(res.companyId)
      } else if (list.length > 0) {
        await companyStore.selectCompany(list[list.length - 1].companyId)
      }
      router.push('/')
    } catch (err: any) {
      ElMessage.error(err.response?.data?.message || err.message || '接受邀请失败，令牌可能已失效或已被使用')
    } finally {
      loading.value = false
    }
  })
}
</script>

<style scoped>
.accept-invitation-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
  padding: 24px;
}

.invitation-card {
  width: 100%;
  max-width: 480px;
  background: #ffffff;
  border-radius: 12px;
  padding: 36px 32px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.2);
}

.card-header {
  text-align: center;
  margin-bottom: 28px;
}

.header-icon {
  color: #2563eb;
  margin-bottom: 12px;
}

.card-header h2 {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 600;
  color: #1e293b;
}

.subtitle {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}

.auth-hint {
  margin-bottom: 20px;
}

.action-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 24px;
}

.action-btn {
  width: 100%;
  font-weight: 600;
}

.back-btn {
  color: #64748b;
}
</style>
