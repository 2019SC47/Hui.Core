<template>
  <div class="profile-container">
    <div class="profile-grid">
      <!-- 左栏：个人资料卡片 -->
      <div class="panel-card info-card">
        <div class="panel-header">
          <span class="panel-title">个人基本信息</span>
          <el-button v-if="!isEditing" type="primary" size="small" plain @click="isEditing = true">
            编辑资料
          </el-button>
          <div v-else class="header-actions">
            <el-button size="small" @click="cancelEdit">取消</el-button>
            <el-button type="primary" size="small" :loading="savingInfo" @click="handleSaveProfile">
              保存
            </el-button>
          </div>
        </div>

        <div class="panel-body">
          <div class="avatar-block">
            <el-avatar :size="72" :src="profileForm.avatar || defaultAvatar" />
            <div class="avatar-meta">
              <div class="account-name">{{ profileForm.name || profileForm.account }}</div>
              <div class="account-code">账号：{{ profileForm.account }}</div>
            </div>
          </div>

          <el-form
            ref="profileFormRef"
            :model="profileForm"
            label-width="84px"
            size="default"
            class="profile-form"
          >
            <el-form-item label="登录账号">
              <el-input :model-value="profileForm.account" disabled />
            </el-form-item>

            <el-form-item label="登录名">
              <el-input :model-value="profileForm.loginName" disabled />
            </el-form-item>

            <el-form-item label="真实姓名">
              <el-input v-model="profileForm.name" :disabled="!isEditing" placeholder="请输入真实姓名" />
            </el-form-item>

            <el-form-item label="用户昵称">
              <el-input v-model="profileForm.nickname" :disabled="!isEditing" placeholder="请输入显示昵称" />
            </el-form-item>

            <el-form-item label="性别">
              <el-select
                v-model="profileForm.gender"
                :disabled="!isEditing"
                placeholder="请选择性别"
                clearable
                style="width: 100%"
              >
                <el-option :value="1" label="男" />
                <el-option :value="2" label="女" />
              </el-select>
            </el-form-item>

            <el-form-item label="出生日期">
              <el-date-picker
                v-model="profileForm.birthday"
                type="date"
                value-format="YYYY-MM-DDTHH:mm:ss"
                :disabled="!isEditing"
                placeholder="请选择出生日期"
                style="width: 100%"
              />
            </el-form-item>

            <el-form-item label="使用语言">
              <el-select
                v-model="profileForm.language"
                :disabled="!isEditing"
                placeholder="请选择语言"
                clearable
                style="width: 100%"
              >
                <el-option value="zh-CN" label="简体中文" />
                <el-option value="en" label="English" />
              </el-select>
            </el-form-item>

            <el-form-item label="个人简介">
              <el-input
                v-model="profileForm.bio"
                type="textarea"
                :rows="3"
                :disabled="!isEditing"
                placeholder="介绍一下自己或备注职责..."
              />
            </el-form-item>
          </el-form>
        </div>
      </div>

      <!-- 右栏：安全中心与密码修改 -->
      <div class="panel-card security-card">
        <div class="panel-header">
          <span class="panel-title">账号安全与密码修改</span>
        </div>

        <div class="panel-body">
          <div class="security-intro">
            <el-alert
              title="密码安全提示"
              type="info"
              :closable="false"
              description="建议密码长度在 8-20 位之间，包含字母大小写、数字与特殊字符。改密成功后需使用新密码重新登录。"
              show-icon
            />
          </div>

          <el-form
            ref="passwordFormRef"
            :model="passwordForm"
            :rules="passwordRules"
            label-width="96px"
            size="default"
            class="password-form"
          >
            <el-form-item label="当前原密码" prop="currentPassword">
              <el-input
                v-model="passwordForm.currentPassword"
                type="password"
                show-password
                placeholder="请输入当前原密码"
              />
            </el-form-item>

            <el-form-item label="设置新密码" prop="newPassword">
              <el-input
                v-model="passwordForm.newPassword"
                type="password"
                show-password
                placeholder="请输入 8 位以上新密码"
              />
            </el-form-item>

            <el-form-item label="确认新密码" prop="confirmPassword">
              <el-input
                v-model="passwordForm.confirmPassword"
                type="password"
                show-password
                placeholder="请再次输入新密码"
              />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="changingPwd" @click="handleChangePassword">
                确认修改密码
              </el-button>
              <el-button @click="resetPasswordForm">重置输入</el-button>
            </el-form-item>
          </el-form>

          <div class="login-session-info">
            <div class="session-title">当前会话信息</div>
            <div class="session-item">
              <span class="lbl">登录令牌：</span>
              <el-tag size="small" type="success">Active (已接入自动无感刷新)</el-tag>
            </div>
            <div class="session-item">
              <span class="lbl">客户端管理架构：</span>
              <code>AdminWeb (Vue 3.5 + Vite 6)</code>
            </div>
            <div class="session-item">
              <span class="lbl">后端规范对接：</span>
              <code>/api/v1/admin/* 统一收口</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getProfileApi,
  updateProfileApi,
  changePasswordApi,
  type ProfileDto,
  type UpdateProfileInput,
  type ChangePasswordInput
} from '@/api/auth'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

import defaultAvatar from '@/assets/default-avatar.svg'

const isEditing = ref(false)
const savingInfo = ref(false)
const changingPwd = ref(false)

const profileFormRef = ref<FormInstance>()
const passwordFormRef = ref<FormInstance>()

const profileForm = reactive<ProfileDto>({
  userId: '',
  account: '',
  loginName: '',
  name: '',
  nickname: '',
  avatar: '',
  gender: undefined,
  birthday: undefined,
  bio: '',
  language: ''
})

let originalProfile: ProfileDto | null = null

const passwordForm = reactive<ChangePasswordInput & { confirmPassword: string }>({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const passwordRules: FormRules = {
  currentPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 32, message: '密码长度需在 6-32 位之间', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== passwordForm.newPassword) {
          callback(new Error('两次输入的新密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

async function fetchProfile() {
  try {
    const res = await getProfileApi()
    Object.assign(profileForm, res)
    originalProfile = JSON.parse(JSON.stringify(res))
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '获取个人信息失败')
  }
}

function cancelEdit() {
  if (originalProfile) {
    Object.assign(profileForm, originalProfile)
  }
  isEditing.value = false
}

async function handleSaveProfile() {
  savingInfo.value = true
  try {
    const payload: UpdateProfileInput = {
      name: profileForm.name,
      nickname: profileForm.nickname,
      avatar: profileForm.avatar,
      gender: profileForm.gender,
      birthday: profileForm.birthday,
      bio: profileForm.bio,
      language: profileForm.language
    }
    await updateProfileApi(payload)
    originalProfile = JSON.parse(JSON.stringify(profileForm))
    isEditing.value = false
    ElMessage.success('个人信息更新成功')
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '保存失败')
  } finally {
    savingInfo.value = false
  }
}

async function handleChangePassword() {
  if (!passwordFormRef.value) return
  await passwordFormRef.value.validate(async valid => {
    if (!valid) return
    changingPwd.value = true
    try {
      await changePasswordApi({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      })
      ElMessage.success('密码修改成功，请使用新密码重新登录')
      resetPasswordForm()
      setTimeout(async () => {
        await authStore.logout()
        router.push('/login')
      }, 1000)
    } catch (err: unknown) {
      ElMessage.error(err instanceof Error ? err.message : '修改密码失败')
    } finally {
      changingPwd.value = false
    }
  })
}

function resetPasswordForm() {
  passwordForm.currentPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  passwordFormRef.value?.resetFields()
}

onMounted(() => {
  fetchProfile()
})
</script>

<style scoped lang="scss">
.profile-container {
  padding: 16px;

  .profile-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;

    @media (max-width: 992px) {
      grid-template-columns: 1fr;
    }
  }

  .panel-card {
    background-color: var(--el-bg-color);
    border-radius: var(--pems-radius);
    border: 1px solid var(--el-border-color-light);
    display: flex;
    flex-direction: column;

    .panel-header {
      padding: 12px 16px;
      border-bottom: 1px solid var(--el-border-color-light);
      display: flex;
      justify-content: space-between;
      align-items: center;

      .panel-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .panel-body {
      padding: 16px;
    }
  }

  .avatar-block {
    display: flex;
    align-items: center;
    gap: 16px;
    padding-bottom: 16px;
    margin-bottom: 16px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    .avatar-meta {
      .account-name {
        font-size: 16px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .account-code {
        font-size: 13px;
        color: var(--el-text-color-secondary);
        margin-top: 4px;
      }
    }
  }

  .tag-group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;

    .empty-tip {
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }
  }

  .security-intro {
    margin-bottom: 16px;
  }

  .login-session-info {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--el-border-color-light);

    .session-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      margin-bottom: 10px;
    }

    .session-item {
      font-size: 13px;
      color: var(--el-text-color-regular);
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 6px;

      .lbl {
        color: var(--el-text-color-secondary);
      }

      code {
        background-color: var(--el-fill-color-light);
        padding: 2px 6px;
        border-radius: var(--pems-radius-sm);
        font-family: monospace;
      }
    }
  }
}
</style>
