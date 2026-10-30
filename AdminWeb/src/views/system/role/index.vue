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
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-role-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="roleList"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('code')" prop="code" label="角色编码" width="180">
          <template #default="{ row }">
            <span class="font-mono font-medium text-gray-800">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('name')" prop="name" label="角色名称" width="180" />
        <el-table-column v-if="isColVisible('关联固定角色')" label="关联固定角色" min-width="180">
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
        <el-table-column v-if="isColVisible('权限配置')" label="权限配置" width="140" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">
              {{ (row.permCodes || []).length }} 项权限
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('description')" prop="description" label="角色描述" min-width="200" show-overflow-tooltip />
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
    </el-card>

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
          <div v-loading="catalogLoading" class="perm-selector-box">
            <p class="perm-hint">页面和页面下的动作分开勾选。只授予页面时，没有该页的下架、恢复等动作。</p>
            <el-alert
              v-if="catalogError"
              type="warning"
              :closable="false"
              show-icon
              title="权限目录加载失败，下方仅展示角色已选权限"
              class="perm-alert"
            />
            <el-checkbox-group v-model="formData.permCodes">
              <div
                v-for="group in permCatalog"
                :key="group.businessSystemCode"
                class="perm-group"
              >
                <div class="perm-group-title">{{ group.businessSystemName }}</div>
                <div v-for="page in group.items" :key="page.code" class="perm-page">
                  <el-checkbox :value="page.code" class="perm-checkbox-item">
                    {{ page.name }} <span class="perm-code">[{{ page.code }}]</span>
                  </el-checkbox>
                  <div v-if="page.children.length" class="perm-children">
                    <el-checkbox
                      v-for="action in page.children"
                      :key="action.code"
                      :value="action.code"
                      class="perm-checkbox-item"
                    >
                      {{ action.name }} <span class="perm-code">[{{ action.code }}]</span>
                    </el-checkbox>
                  </div>
                </div>
              </div>

              <div v-if="orphanPermCodes.length" class="perm-group">
                <div class="perm-group-title">目录外权限（保留原值）</div>
                <div class="perm-children">
                  <el-checkbox
                    v-for="code in orphanPermCodes"
                    :key="code"
                    :value="code"
                    class="perm-checkbox-item"
                  >
                    <span class="perm-code">[{{ code }}]</span>
                  </el-checkbox>
                </div>
              </div>

              <EmptyState
                v-if="!catalogLoading && !catalogError && permCatalog.length === 0"
                description="暂无可用权限目录"
              />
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
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { computed, ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getRolesApi,
  getFixedRolesApi,
  saveRoleApi,
  deleteRoleApi,
  getPermissionCatalogApi,
  type RoleItem,
  type FixedRoleItem,
  type RoleSaveInput,
  type PermissionCatalogGroup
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

// 权限目录来自菜单/按钮/功能动作的绑定关系，这里只读
const permCatalog = ref<PermissionCatalogGroup[]>([])
const catalogLoading = ref<boolean>(false)
const catalogError = ref<boolean>(false)

const catalogCodes = computed(() => {
  const codes = new Set<string>()
  for (const group of permCatalog.value) {
    for (const page of group.items) {
      codes.add(page.code)
      for (const action of page.children) {
        codes.add(action.code)
      }
    }
  }
  return codes
})

// 目录里已下线的历史权限码要原样带回去，避免保存时被静默丢弃
const orphanPermCodes = computed(() =>
  formData.permCodes.filter(code => !catalogCodes.value.has(code))
)

async function loadPermissionCatalog() {
  catalogLoading.value = true
  catalogError.value = false
  try {
    permCatalog.value = await getPermissionCatalogApi()
  } catch {
    catalogError.value = true
  } finally {
    catalogLoading.value = false
  }
}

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
  formData.permCodes = []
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

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '角色编码', visible: true },
  { prop: 'name', label: '角色名称', visible: true },
  { prop: '关联固定角色', label: '关联固定角色', visible: true },
  { prop: '权限配置', label: '权限配置', visible: true },
  { prop: 'enabled', label: '状态', visible: true },
  { prop: 'description', label: '角色描述', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadData()
  loadPermissionCatalog()
})
</script>

<style scoped lang="scss">
.role-container {
  .table-card {
    .compact-table {
      width: 100%;
    }
  }

  .perm-selector-box {
    max-height: 320px;
    overflow-y: auto;
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--pems-radius-sm);
    padding: 10px 14px;
    background: var(--el-fill-color-light);
    width: 100%;

    .perm-hint {
      margin: 0 0 8px;
      font-size: 12px;
      line-height: 1.5;
      color: var(--el-text-color-secondary);
    }

    .perm-alert {
      margin-bottom: 8px;
    }

    .perm-group {
      margin-bottom: 10px;

      &:last-child {
        margin-bottom: 0;
      }
    }

    .perm-group-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--el-text-color-secondary);
      margin-bottom: 4px;
    }

    .perm-children {
      padding-left: 22px;
    }

    .perm-checkbox-item {
      margin-right: 16px;
      margin-bottom: 0;

      .perm-code {
        font-size: 12px;
        color: var(--el-text-color-placeholder);
        font-family: monospace;
      }
    }
  }

  .mr-1 {
    margin-right: 4px;
  }
}
</style>
