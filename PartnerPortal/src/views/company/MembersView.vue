<template>
  <div class="members-container">
    <el-card class="box-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><UserFilled /></el-icon>
            <div>
              <span class="title">企业成员与协同授权</span>
              <span class="subtitle">管理加入当前企业的员工账号、分配业务与财务协同角色</span>
            </div>
          </div>
          <div class="header-right">
            <el-button
              v-if="companyStore.isAdmin"
              type="primary"
              :icon="Plus"
              @click="openInviteDialog"
            >
              邀请新成员
            </el-button>
          </div>
        </div>
      </template>

      <!-- 提示栏 -->
      <div class="tips-box">
        <el-alert
          type="info"
          show-icon
          :closable="false"
          title="权限安全规则：企业至少须保留 1 名所有者 (Owner)。Owner 与 Admin 可邀请成员并配置业务或管理角色。"
        />
      </div>

      <!-- 成员列表表格 -->
      <el-table
        v-loading="loading"
        :data="members"
        border
        stripe
        style="width: 100%"
        class="member-table"
      >
        <el-table-column prop="account" label="账号 / 成员姓名" min-width="140">
          <template #default="{ row }">
            <span class="font-medium">{{ row.account }}</span>
            <span v-if="row.displayName" class="full-name">({{ row.displayName }})</span>
            <el-tag v-if="row.isOwner" size="small" type="danger" effect="plain" class="owner-tag">
              所有者
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="联系方式" min-width="180">
          <template #default="{ row }">
            <div>{{ row.mobile || '-' }}</div>
            <div class="email-subtext">{{ row.email || '-' }}</div>
          </template>
        </el-table-column>

        <el-table-column prop="roleCodes" label="协同角色" width="180">
          <template #default="{ row }">
            <div class="tags-wrapper">
              <el-tag
                v-for="role in row.roleCodes"
                :key="role"
                :type="getRoleTagType(role)"
                size="small"
              >
                {{ formatRole(role) }}
              </el-tag>
              <span v-if="!row.roleCodes?.length" class="text-muted">-</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' || row.status === 'Active' ? 'success' : 'danger'" size="small">
              {{ row.status === 'active' || row.status === 'Active' ? '正常' : '已停用' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="joinedAt" label="加入时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.joinedAt) }}
          </template>
        </el-table-column>

        <el-table-column
          v-if="companyStore.isAdmin"
          label="管理操作"
          width="180"
          fixed="right"
          align="center"
        >
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              :disabled="isLastOwner(row)"
              @click="openChangeRoleDialog(row)"
            >
              变更角色
            </el-button>
            <el-popconfirm
              v-if="row.status === 'active' || row.status === 'Active'"
              title="确定停用该成员在该企业下的协同访问权限吗？"
              confirm-button-text="确认停用"
              cancel-button-text="取消"
              confirm-button-type="danger"
              :disabled="isLastOwner(row)"
              @confirm="handleDeactivate(row)"
            >
              <template #reference>
                <el-button
                  type="danger"
                  link
                  size="small"
                  :loading="deactivatingId === row.id"
                  :disabled="isLastOwner(row) || !!deactivatingId"
                >
                  停用
                </el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 邀请成员弹窗 -->
    <el-dialog
      v-model="inviteDialogVisible"
      title="生成企业协同邀请"
      width="520px"
      :close-on-click-modal="false"
    >
      <div v-if="!inviteResult">
        <el-form
          ref="inviteFormRef"
          :model="inviteForm"
          :rules="inviteRules"
          label-position="top"
        >
          <el-form-item label="指定受邀邮箱（可选）" prop="inviteeEmail">
            <el-input v-model="inviteForm.inviteeEmail" placeholder="填写后将限制仅该邮箱能激活" />
          </el-form-item>
          <el-form-item label="指定受邀手机号（可选）" prop="inviteeMobile">
            <el-input v-model="inviteForm.inviteeMobile" placeholder="填写后将限制仅该手机号能激活" />
          </el-form-item>
          <el-form-item label="授予协同角色" prop="roles">
            <el-select v-model="inviteForm.roles" multiple style="width: 100%;">
              <el-option label="协同专员 (member)" value="member" />
              <el-option label="企业管理员 (admin)" value="admin" />
              <el-option label="商务销售 (commercial)" value="commercial" />
              <el-option label="技术支持 (technical)" value="technical" />
            </el-select>
          </el-form-item>
        </el-form>
      </div>

      <div v-else class="invite-result-box">
        <el-result icon="success" title="邀请令牌已生成" sub-title="请将下方令牌或协同链接发送给受邀人员">
          <template #extra>
            <div class="token-display">
              <el-input
                :model-value="inviteResult.token"
                readonly
                size="large"
              >
                <template #append>
                  <el-button @click="copyToken(inviteResult.token)">复制令牌</el-button>
                </template>
              </el-input>
            </div>
            <p class="expires-text">过期时间：{{ formatDate(inviteResult.expiresAt) }}</p>
          </template>
        </el-result>
      </div>

      <template #footer>
        <span class="dialog-footer">
          <el-button @click="inviteDialogVisible = false">关闭</el-button>
          <el-button
            v-if="!inviteResult"
            type="primary"
            :loading="submittingInvite"
            @click="handleCreateInvite"
          >
            立即生成邀请
          </el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 变更角色弹窗 -->
    <el-dialog
      v-model="roleDialogVisible"
      title="变更成员协同角色"
      width="420px"
    >
      <el-form label-position="top">
        <el-form-item label="当前成员">
          <span class="font-medium">{{ currentEditingMember?.account }} ({{ currentEditingMember?.displayName }})</span>
        </el-form-item>
        <el-form-item label="分配协同角色">
          <el-select v-model="targetRoles" multiple style="width: 100%;">
            <el-option label="企业管理员 (admin)" value="admin" />
            <el-option label="协同专员 (member)" value="member" />
            <el-option label="商务销售 (commercial)" value="commercial" />
            <el-option label="技术支持 (technical)" value="technical" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="updatingRole" @click="handleUpdateRole">保存变更</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Plus, UserFilled } from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { isStaleCompanyError, reportRequestError } from '@/api/http'
import {
  getMembersApi,
  createInvitationApi,
  updateMemberRolesApi,
  disableMemberApi,
  type PartnerMemberDto,
  type PartnerInvitationResultDto
} from '@/api/partner'

const companyStore = useCompanyStore()
const loading = ref(false)
const members = ref<PartnerMemberDto[]>([])

// 邀请弹窗
const inviteDialogVisible = ref(false)
const inviteFormRef = ref<FormInstance>()
const submittingInvite = ref(false)
const inviteResult = ref<PartnerInvitationResultDto | null>(null)
const inviteForm = ref({
  inviteeEmail: '',
  inviteeMobile: '',
  roles: ['member']
})
const inviteRules: FormRules = {
  roles: [{ required: true, message: '请至少选择一个协同角色', trigger: 'change' }]
}

// 变更角色弹窗
const roleDialogVisible = ref(false)
const currentEditingMember = ref<PartnerMemberDto | null>(null)
const targetRoles = ref<string[]>(['member'])
const updatingRole = ref(false)
const deactivatingId = ref('')

let memberSeq = 0

const loadMembers = async () => {
  const companyId = companyStore.currentCompanyId
  if (!companyId) {
    members.value = []
    return
  }
  const seq = ++memberSeq
  loading.value = true
  try {
    const res = await getMembersApi()
    if (seq !== memberSeq || companyStore.currentCompanyId !== companyId) return
    members.value = res || []
  } catch (err: unknown) {
    if (!isStaleCompanyError(err) && seq === memberSeq) reportRequestError(err, '加载成员列表失败')
  } finally {
    if (seq === memberSeq) loading.value = false
  }
}

const isLastOwner = (row: PartnerMemberDto) => {
  if (!row.isOwner) return false
  const ownerCount = members.value.filter(m => m.isOwner && (m.status === 'active' || m.status === 'Active')).length
  return ownerCount <= 1
}

const openInviteDialog = () => {
  inviteResult.value = null
  inviteForm.value = {
    inviteeEmail: '',
    inviteeMobile: '',
    roles: ['member']
  }
  inviteDialogVisible.value = true
}

const handleCreateInvite = async () => {
  if (submittingInvite.value || !inviteFormRef.value) return
  await inviteFormRef.value.validate(async (valid) => {
    if (!valid) return
    const companyId = companyStore.currentCompanyId
    submittingInvite.value = true
    try {
      const res = await createInvitationApi({
        inviteeEmail: inviteForm.value.inviteeEmail || undefined,
        inviteeMobile: inviteForm.value.inviteeMobile || undefined,
        roleCodes: inviteForm.value.roles
      })
      if (companyStore.currentCompanyId !== companyId) return
      inviteResult.value = res
      ElMessage.success('邀请令牌生成成功')
    } catch (err: unknown) {
      reportRequestError(err, '生成邀请失败')
    } finally {
      submittingInvite.value = false
    }
  })
}

const copyToken = async (token: string) => {
  try {
    await navigator.clipboard.writeText(token)
    ElMessage.success('令牌已复制到剪贴板')
  } catch {
    // 浏览器拒绝剪贴板权限时仍让用户手动选中复制，不能吞成未捕获拒绝
    ElMessage.warning('浏览器未授权剪贴板，请手动选中令牌复制')
  }
}

const openChangeRoleDialog = (row: PartnerMemberDto) => {
  currentEditingMember.value = row
  targetRoles.value = [...(row.roleCodes || [])]
  roleDialogVisible.value = true
}

const handleUpdateRole = async () => {
  if (!currentEditingMember.value || updatingRole.value) return
  const companyId = companyStore.currentCompanyId
  updatingRole.value = true
  try {
    await updateMemberRolesApi(currentEditingMember.value.id, {
      roleCodes: targetRoles.value
    })
    if (companyStore.currentCompanyId !== companyId) return
    ElMessage.success('角色已更新')
    roleDialogVisible.value = false
    loadMembers()
  } catch (err: unknown) {
    reportRequestError(err, '变更角色失败')
  } finally {
    updatingRole.value = false
  }
}

const handleDeactivate = async (row: PartnerMemberDto) => {
  if (deactivatingId.value) return
  deactivatingId.value = row.id
  const companyId = companyStore.currentCompanyId
  try {
    await disableMemberApi(row.id)
    if (companyStore.currentCompanyId !== companyId) return
    ElMessage.success('已成功停用该成员')
    loadMembers()
  } catch (err: unknown) {
    reportRequestError(err, '停用失败')
  } finally {
    deactivatingId.value = ''
  }
}

const formatRole = (role: string) => {
  switch (role) {
    case 'admin': return '管理员 (Admin)'
    case 'member': return '协同专员 (Member)'
    case 'commercial': return '商务 (Commercial)'
    case 'technical': return '技术 (Technical)'
    default: return role
  }
}

const getRoleTagType = (role: string) => {
  switch (role) {
    case 'admin': return 'warning'
    case 'commercial': return 'success'
    case 'member': return 'primary'
    default: return 'info'
  }
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 19)
}

watch(() => companyStore.currentCompanyId, () => {
  members.value = []
  loadMembers()
})

onMounted(() => {
  loadMembers()
})
</script>

<style scoped>
.members-container {
  max-width: 1100px;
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

.tips-box {
  margin-bottom: 16px;
}

.font-medium {
  font-weight: 500;
  color: #1e293b;
}

.full-name {
  color: #64748b;
  font-size: 12px;
  margin-left: 4px;
}

.owner-tag {
  margin-left: 6px;
}

.email-subtext {
  font-size: 12px;
  color: #94a3b8;
}

.tags-wrapper {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.text-muted {
  color: #94a3b8;
}

.invite-result-box {
  padding: 8px 0;
}

.token-display {
  width: 100%;
  max-width: 420px;
  margin: 12px auto;
}

.expires-text {
  font-size: 12px;
  color: #94a3b8;
  margin-top: 8px;
}
</style>
