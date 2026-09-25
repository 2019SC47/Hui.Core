<template>
  <div class="login-container">
    <div class="login-box">
      <!-- 头部品牌 -->
      <div class="login-header">
        <div class="logo">P</div>
        <h2 class="title">{{ appTitle }}</h2>
        <p class="subtitle">统一企业级数字化管理平台 · 内部员工认证</p>
      </div>

      <!-- 步骤 1：账号密码验证 -->
      <div v-if="step === 'credentials'" class="step-wrapper">
        <el-form
          ref="formRef"
          :model="formData"
          :rules="rules"
          class="login-form"
          @keyup.enter="handlePrepareLogin"
        >
          <el-form-item prop="account">
            <el-input
              v-model="formData.account"
              placeholder="请输入员工账号 / 登录名 (如: admin)"
              :prefix-icon="User"
              size="large"
              clearable
            />
          </el-form-item>

          <el-form-item prop="password">
            <el-input
              v-model="formData.password"
              type="password"
              placeholder="请输入登录密码 (如: 123456)"
              :prefix-icon="Lock"
              size="large"
              show-password
            />
          </el-form-item>

          <div class="form-actions">
            <el-checkbox v-model="formData.rememberMe">记住账号</el-checkbox>
            <div class="quick-fill">
              快捷填充：
              <el-link type="primary" :underline="false" @click="fillAccount('admin')">admin</el-link>
              <el-divider direction="vertical" />
              <el-link type="primary" :underline="false" @click="fillAccount('user')">user</el-link>
            </div>
          </div>

          <el-form-item>
            <el-button
              type="primary"
              size="large"
              class="login-btn"
              :loading="loading"
              @click="handlePrepareLogin"
            >
              {{ loading ? '验证账号中...' : '下一步：选择组织身份' }}
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 步骤 2：选择组织/员工身份 (对齐 docs/内部平台认证与员工接口对接.md) -->
      <div v-else-if="step === 'select-org'" class="step-wrapper org-selector">
        <div class="org-selector-header">
          <div class="selector-title">请选择登录身份</div>
          <div class="selector-desc">检测到当前账号在以下多个组织中拥有员工身份：</div>
        </div>

        <div class="org-cards-list">
          <div
            v-for="org in availableOrgs"
            :key="org.orgId"
            class="org-card-item"
            :class="{ active: selectedOrgId === org.orgId }"
            @click="selectedOrgId = org.orgId"
          >
            <div class="org-meta">
              <div class="org-name">{{ org.orgName }}</div>
              <div class="org-dept-job">
                <span class="dept-badge">{{ org.deptName || '未分配部门' }}</span>
                <span v-if="org.jobTitle" class="job-title">· {{ org.jobTitle }}</span>
              </div>
            </div>
            <div class="radio-indicator">
              <el-icon v-if="selectedOrgId === org.orgId" color="#4f46e5"><Check /></el-icon>
            </div>
          </div>
        </div>

        <div class="org-selector-actions">
          <el-button size="large" @click="step = 'credentials'">返回重填</el-button>
          <el-button
            type="primary"
            size="large"
            :loading="loading"
            :disabled="!selectedOrgId"
            @click="handleCompleteLogin"
          >
            进入管理工作台
          </el-button>
        </div>
      </div>

      <!-- 底部版权 -->
      <div class="login-footer">
        <p>© 2026 PEMS Core · Platform: Internal</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import { User, Lock, Check } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { storage } from '@/utils/storage'
import type { InternalOrgOption } from '@/api/auth'

const appTitle = import.meta.env.VITE_APP_TITLE || 'PEMS 管理系统'
const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const loading = ref<boolean>(false)

// 步骤状态：credentials (输入账密) | select-org (选择组织身份)
const step = ref<'credentials' | 'select-org'>('credentials')
const loginTicket = ref<string>('')
const availableOrgs = ref<InternalOrgOption[]>([])
const selectedOrgId = ref<string>('')

const formData = reactive({
  account: '',
  password: '',
  rememberMe: true
})

const rules: FormRules = {
  account: [{ required: true, message: '请输入员工账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }]
}

onMounted(() => {
  const savedAccount = storage.get<string>('saved_account')
  if (savedAccount) {
    formData.account = savedAccount
    formData.password = '123456'
  }
})

function fillAccount(role: 'admin' | 'user') {
  formData.account = role
  formData.password = '123456'
}

/**
 * 第一步：验证账号密码，获取 ticket 和组织列表
 */
async function handlePrepareLogin() {
  if (!formRef.value) return

  await formRef.value.validate(async valid => {
    if (!valid) return

    loading.value = true
    try {
      const res = await authStore.prepareInternalLogin({
        account: formData.account,
        password: formData.password
      })

      if (formData.rememberMe) {
        storage.set('saved_account', formData.account)
      } else {
        storage.remove('saved_account')
      }

      loginTicket.value = res.loginTicket
      availableOrgs.value = res.orgs

      if (!res.orgs || res.orgs.length === 0) {
        ElMessage.warning('该账号暂无归属组织或员工记录，请联系系统管理员分配')
        return
      }

      // 如果只有一个组织，直接默认选中
      selectedOrgId.value = res.orgs[0].orgId

      // 切换到组织确认卡片
      step.value = 'select-org'
    } catch (err: unknown) {
      ElMessage.error(err instanceof Error ? err.message : '验证失败')
    } finally {
      loading.value = false
    }
  })
}

/**
 * 第二步：提交选中的组织身份，换取正式内部 Token
 */
async function handleCompleteLogin() {
  const targetOrg = availableOrgs.value.find(o => o.orgId === selectedOrgId.value)
  if (!targetOrg) {
    ElMessage.warning('请选择一个有效的登录组织')
    return
  }

  loading.value = true
  try {
    await authStore.completeInternalLogin(loginTicket.value, targetOrg)
    ElMessage.success(`欢迎进入：${targetOrg.orgName}`)

    const redirect = (route.query.redirect as string) || '/dashboard'
    router.push(redirect)
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '内部认证换票失败')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped lang="scss">
.login-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%);
  padding: 20px;

  .login-box {
    width: 440px;
    background: #ffffff;
    border-radius: 12px;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
    padding: 36px 32px 24px;

    .login-header {
      text-align: center;
      margin-bottom: 28px;

      .logo {
        width: 44px;
        height: 44px;
        background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
        color: #ffffff;
        font-size: 24px;
        font-weight: 700;
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 12px;
      }

      .title {
        font-size: 20px;
        font-weight: 600;
        color: #1e293b;
        margin: 0 0 6px;
      }

      .subtitle {
        font-size: 13px;
        color: #64748b;
        margin: 0;
      }
    }

    .login-form {
      .form-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 20px;

        .quick-fill {
          font-size: 12px;
          color: #94a3b8;
        }
      }

      .login-btn {
        width: 100%;
        height: 44px;
        font-size: 15px;
        font-weight: 500;
        border-radius: 8px;
        background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
        border: none;

        &:hover {
          opacity: 0.95;
        }
      }
    }

    .org-selector {
      .org-selector-header {
        margin-bottom: 16px;

        .selector-title {
          font-size: 16px;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 4px;
        }

        .selector-desc {
          font-size: 13px;
          color: #64748b;
        }
      }

      .org-cards-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-height: 240px;
        overflow-y: auto;
        margin-bottom: 20px;

        .org-card-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 14px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          cursor: pointer;
          transition: all 0.2s;

          &:hover {
            border-color: #c7d2fe;
            background-color: #f8fafc;
          }

          &.active {
            border-color: #6366f1;
            background-color: #eef2ff;
          }

          .org-meta {
            .org-name {
              font-size: 14px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 2px;
            }

            .org-dept-job {
              font-size: 12px;
              color: #64748b;

              .dept-badge {
                color: #4f46e5;
                font-weight: 500;
              }
            }
          }

          .radio-indicator {
            width: 20px;
            height: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
        }
      }

      .org-selector-actions {
        display: flex;
        gap: 12px;

        .el-button {
          flex: 1;
        }
      }
    }

    .login-footer {
      margin-top: 24px;
      text-align: center;
      border-top: 1px solid #f1f5f9;
      padding-top: 16px;

      p {
        font-size: 12px;
        color: #94a3b8;
        margin: 0;
      }
    }
  }
}
</style>
