<template>
  <div class="role-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">角色与权限</h2>
        <p class="page-desc">维护业务自定义角色、关联内建固定角色并分配功能动作权限编码</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'system.role.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          新增系统角色
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 角色表格 -->
    <div class="table-wrapper">
      <el-table
        v-loading="loading"
        :data="roleList"
        border
        stripe
        class="compact-table"
      >
        <el-table-column prop="code" label="角色编码" width="180">
          <template #default="{ row }">
            <span class="font-mono font-medium text-gray-800">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="角色名称" width="180" />
        <el-table-column label="关联固定角色" min-width="180">
          <template #default="{ row }">
            <template v-if="row.fixedRoleIds && row.fixedRoleIds.length">
              <el-tag
                v-for="id in row.fixedRoleIds"
                :key="id"
                size="small"
                type="warning"
                class="mr-1"
              >
                {{ getFixedRoleName(id) }}
              </el-tag>
            </template>
            <span v-else class="text-gray-400 text-xs">无固定角色</span>
          </template>
        </el-table-column>
        <el-table-column label="权限配置" width="140" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">
              {{ (row.permCodes || []).length }} 项权限
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="enabled" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="角色描述" min-width="200" show-overflow-tooltip />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'system.role.save'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              配置与编辑
            </el-button>
            <el-button
              v-permission="'system.role.delete'"
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无角色数据" />
        </template>
      </el-table>
    </div>

    <!-- 弹窗：角色信息与权限整体保存 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '配置系统角色与权限' : '新增系统角色'"
      width="640px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="100px"
      >
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="formData.code" placeholder="如: PURCHASER_OPERATOR" :disabled="!!editingId" />
        </el-form-item>
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入角色名称" />
        </el-form-item>
        <el-form-item label="启用状态" prop="enabled">
          <el-radio-group v-model="formData.enabled">
            <el-radio :value="true">启用</el-radio>
            <el-radio :value="false">禁用</el-radio>
          </el-radio-group>
        </el-form-item>

        <!-- 关联固定角色 (只选不增) -->
        <el-form-item label="内建固定角色">
          <el-checkbox-group v-model="formData.fixedRoleIds">
            <el-checkbox
              v-for="fr in fixedRoles"
              :key="fr.id"
              :value="fr.id"
            >
              {{ fr.name }} ({{ fr.code }})
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>

        <!-- 权限编码配置 -->
        <el-form-item label="分配权限编码">
          <div class="perm-selector-box">
            <el-checkbox-group v-model="formData.permCodes">
              <div
                v-for="perm in commonPermList"
                :key="perm.code"
                class="perm-checkbox-item"
              >
                <el-checkbox :value="perm.code">
                  {{ perm.name }} <span class="perm-code">[{{ perm.code }}]</span>
                </el-checkbox>
              </div>
            </el-checkbox-group>
          </div>
        </el-form-item>

        <el-form-item label="角色描述" prop="description">
          <el-input
            v-model="formData.description"
            type="textarea"
            :rows="3"
            placeholder="角色的业务定位与授权说明"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            保存配置
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getRolesApi,
  getFixedRolesApi,
  saveRoleApi,
  deleteRoleApi,
  type RoleItem,
  type FixedRoleItem,
  type RoleSaveInput
} from '@/api/system'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const roleList = ref<RoleItem[]>([])
const fixedRoles = ref<FixedRoleItem[]>([])

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)

const formData = reactive<RoleSaveInput>({
  id: null,
  code: '',
  name: '',
  description: '',
  enabled: true,
  fixedRoleIds: [],
  permCodes: []
})

const formRules: FormRules = {
  code: [{ required: true, message: '请输入角色编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }]
}

// 常见功能权限项列表
const commonPermList = [
  { code: 'system.user.view', name: '用户查询浏览' },
  { code: 'system.user.save', name: '用户新增与修改' },
  { code: 'system.user.delete', name: '用户物理删除' },
  { code: 'system.org.view', name: '组织架构查询' },
  { code: 'system.org.save', name: '组织维护保存' },
  { code: 'system.org.delete', name: '组织删除' },
  { code: 'system.role.view', name: '角色权限查看' },
  { code: 'system.role.save', name: '角色权限配置保存' },
  { code: 'system.role.delete', name: '角色删除' },
  { code: 'system.dict.view', name: '数据字典浏览' },
  { code: 'system.dict.save', name: '字典类型及项保存' },
  { code: 'system.dict.delete', name: '字典项删除' }
]

function getFixedRoleName(id: string): string {
  const item = fixedRoles.value.find(fr => fr.id === id)
  return item ? item.name : id
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const [roles, frs] = await Promise.all([getRolesApi(), getFixedRolesApi()])
    roleList.value = roles
    fixedRoles.value = frs
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleCreate() {
  editingId.value = null
  formData.id = null
  formData.code = ''
  formData.name = ''
  formData.description = ''
  formData.enabled = true
  formData.fixedRoleIds = []
  formData.permCodes = ['system.user.view', 'system.org.view']
  dialogVisible.value = true
}

function handleEdit(row: RoleItem) {
  editingId.value = row.id
  formData.id = row.id
  formData.code = row.code
  formData.name = row.name
  formData.description = row.description || ''
  formData.enabled = row.enabled
  formData.fixedRoleIds = row.fixedRoleIds || []
  formData.permCodes = row.permCodes || []
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveRoleApi(formData)
      ElMessage.success('角色与权限配置已保存')
      dialogVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function handleDelete(row: RoleItem) {
  ElMessageBox.confirm(`确定要删除角色 "${row.name}" 吗？仍有关联用户时将无法删除。`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    try {
      await deleteRoleApi(row.id)
      ElMessage.success('角色已删除')
      await loadData()
    } catch (err) {
      // 错误已统一处理
    }
  })
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.role-container {
  padding: 20px;
  background-color: #ffffff;
  border-radius: 6px;
  border: 1px solid #e5e7eb;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f3f4f6;

    .header-info {
      .page-title {
        font-size: 18px;
        font-weight: 600;
        color: #111827;
        margin: 0 0 4px;
      }
      .page-desc {
        font-size: 13px;
        color: #6b7280;
        margin: 0;
      }
    }

    .header-actions {
      display: flex;
      gap: 10px;
    }
  }

  .table-wrapper {
    .compact-table {
      width: 100%;
    }
  }

  .perm-selector-box {
    max-height: 220px;
    overflow-y: auto;
    border: 1px solid #e5e7eb;
    border-radius: 4px;
    padding: 10px 14px;
    background: #fafafa;
    width: 100%;

    .perm-checkbox-item {
      margin-bottom: 6px;

      .perm-code {
        font-size: 12px;
        color: #9ca3af;
        font-family: monospace;
      }
    }
  }

  .mr-1 {
    margin-right: 4px;
  }
}
</style>
