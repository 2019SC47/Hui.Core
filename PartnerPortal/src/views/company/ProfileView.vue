<template>
  <div class="profile-container">
    <el-card class="box-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><OfficeBuilding /></el-icon>
            <div>
              <span class="title">企业档案资料</span>
              <span class="subtitle">维护企业法定工商信息、联系方式与协同基础档案</span>
            </div>
          </div>
          <div class="header-right">
            <el-tag :type="profile.status === 'Active' ? 'success' : 'info'" size="default">
              {{ profile.status === 'Active' ? '已认证激活' : (profile.status || '正常') }}
            </el-tag>
          </div>
        </div>
      </template>

      <div v-loading="loading" class="form-wrapper">
        <el-form
          ref="formRef"
          :model="profile"
          :rules="rules"
          label-position="top"
        >
          <el-row :gutter="24">
            <el-col :xs="24" :sm="12">
              <el-form-item label="企业全称 (Legal Entity Name)">
                <el-input :model-value="profile.name" disabled placeholder="企业法定名称" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item label="统一社会信用代码 (USCC)">
                <el-input :model-value="profile.unifiedCreditCode" disabled placeholder="纳税人识别码或统一信用代码" />
              </el-form-item>
            </el-col>
          </el-row>

          <el-divider content-position="left">协同商务联系人与联系地址</el-divider>

          <el-row :gutter="24">
            <el-col :xs="24" :sm="8">
              <el-form-item label="首要联系人姓名" prop="contactName">
                <el-input
                  v-model="profile.contactName"
                  :disabled="!isEditable"
                  placeholder="如：张经理"
                />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="8">
              <el-form-item label="联系电话 / 手机" prop="phone">
                <el-input
                  v-model="profile.phone"
                  :disabled="!isEditable"
                  placeholder="手机号或带区号座机"
                />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="8">
              <el-form-item label="商务通知接收邮箱" prop="email">
                <el-input
                  v-model="profile.email"
                  :disabled="!isEditable"
                  placeholder="用于接收询价单与订单通知"
                />
              </el-form-item>
            </el-col>
          </el-row>

          <el-form-item label="经营与收发货地址" prop="address">
            <el-input
              v-model="profile.address"
              :disabled="!isEditable"
              type="textarea"
              :rows="3"
              placeholder="详细工商注册或常用收发货地址"
            />
          </el-form-item>

          <div v-if="!isEditable" class="permission-alert">
            <el-alert
              title="只读模式"
              description="您当前的角色无权修改企业档案。如需更新资料，请联系企业所有者 (Owner) 或管理员 (Admin)。"
              type="info"
              show-icon
              :closable="false"
            />
          </div>

          <div v-if="isEditable" class="submit-footer">
            <el-button type="primary" size="large" :loading="saving" @click="handleSave">
              保存并更新企业档案
            </el-button>
          </div>
        </el-form>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { OfficeBuilding } from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { getCompanyApi, updateCompanyApi, type PartnerCompanyDto } from '@/api/partner'
import { isStaleCompanyError, reportRequestError } from '@/api/http'

const companyStore = useCompanyStore()
const formRef = ref<FormInstance>()
const loading = ref(false)
const saving = ref(false)

const emptyProfile = (): PartnerCompanyDto => ({
  id: '',
  name: '',
  unifiedCreditCode: '',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  status: 'Active',
  createdAt: ''
})

const profile = ref<PartnerCompanyDto>(emptyProfile())

const rules: FormRules = {
  email: [{ type: 'email', message: '请输入有效的邮箱地址', trigger: 'blur' }]
}

const isEditable = computed(() => {
  return companyStore.isAdmin
})

let profileSeq = 0

const loadProfile = async () => {
  const companyId = companyStore.currentCompanyId
  if (!companyId) {
    profile.value = emptyProfile()
    return
  }
  const seq = ++profileSeq
  loading.value = true
  try {
    const res = await getCompanyApi()
    if (seq !== profileSeq || companyStore.currentCompanyId !== companyId || !res) return
    profile.value = res
  } catch (err: unknown) {
    if (!isStaleCompanyError(err) && seq === profileSeq) reportRequestError(err, '加载企业档案失败')
  } finally {
    if (seq === profileSeq) loading.value = false
  }
}

const handleSave = async () => {
  if (saving.value || !formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    const companyId = companyStore.currentCompanyId
    saving.value = true
    try {
      await updateCompanyApi({
        contactName: profile.value.contactName,
        phone: profile.value.phone,
        email: profile.value.email,
        address: profile.value.address
      })
      if (companyStore.currentCompanyId !== companyId) return
      ElMessage.success('企业档案更新成功')
      await companyStore.loadMyCompanies()
    } catch (err: any) {
      reportRequestError(err, '更新企业资料失败')
    } finally {
      saving.value = false
    }
  })
}

watch(() => companyStore.currentCompanyId, () => {
  profile.value = emptyProfile()
  loadProfile()
})

onMounted(() => {
  loadProfile()
})
</script>

<style scoped>
.profile-container {
  max-width: 960px;
  margin: 0 auto;
}

.box-card {
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-icon {
  font-size: 26px;
  color: #2563eb;
}

.title {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
  display: block;
}

.subtitle {
  font-size: 12px;
  color: #64748b;
  display: block;
  margin-top: 2px;
}

.form-wrapper {
  padding: 12px 4px;
}

.permission-alert {
  margin-top: 20px;
}

.submit-footer {
  margin-top: 28px;
  display: flex;
  justify-content: flex-end;
}
</style>
