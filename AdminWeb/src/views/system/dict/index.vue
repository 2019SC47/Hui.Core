<template>
  <div class="dict-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">数据字典</h2>
        <p class="page-desc">维护业务与系统配置中的枚举类型及其字典项键值对</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'system.dict.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreateType"
        >
          新增字典类型
        </el-button>
      </div>
    </div>

    <!-- 左右分栏工作区 -->
    <div class="split-layout">
      <!-- 左栏：字典类型 -->
      <div class="left-pane">
        <div class="pane-header">
          <span class="pane-title">字典类型</span>
          <el-input
            v-model="typeKeyword"
            placeholder="搜索编码 / 名称"
            size="small"
            :prefix-icon="Search"
            clearable
            class="search-input"
          />
        </div>

        <div v-loading="typesLoading" class="type-list-wrapper">
          <div
            v-for="item in filteredTypes"
            :key="item.id"
            class="type-item"
            :class="{ 'is-active': activeTypeId === item.id }"
            @click="selectType(item)"
          >
            <div class="type-main">
              <span class="type-name">{{ item.name }}</span>
              <span class="type-code">{{ item.code }}</span>
            </div>
            <div class="type-actions" @click.stop>
              <el-button
                v-permission="'system.dict.save'"
                type="primary"
                link
                size="small"
                @click="handleEditType(item)"
              >
                编辑
              </el-button>
              <el-button
                v-permission="'system.dict.delete'"
                type="danger"
                link
                size="small"
                @click="handleDeleteType(item)"
              >
                删除
              </el-button>
            </div>
          </div>

          <ErrorState v-if="typesError" @retry="loadTypes" class="type-error" />
          <EmptyState
            v-else-if="filteredTypes.length === 0 && !typesLoading"
            description="无匹配字典类型"
          />
        </div>
      </div>

      <!-- 右栏：字典项详情 -->
      <div class="right-pane">
        <div class="pane-header flex-between">
          <div>
            <span class="pane-title">字典项配置</span>
            <span v-if="activeType" class="text-sm text-gray ml-2">
              (当前选中: <strong>{{ activeType.name }}</strong> [{{ activeType.code }}])
            </span>
          </div>
          <el-button
            v-if="activeTypeId"
            v-permission="'system.dict.save'"
            type="primary"
            size="small"
            :icon="Plus"
            @click="handleCreateItem"
          >
            新增字典项
          </el-button>
        </div>

        <div class="table-wrapper">
          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-dict-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
            v-loading="itemsLoading"
            :data="itemsList"
            border
            stripe
            class="compact-table"
          >
            <el-table-column v-if="isColVisible('key')" prop="key" label="键名 (Key / 存储值)" width="180">
              <template #default="{ row }">
                <span class="font-mono text-blue-600">{{ row.key }}</span>
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('value')" prop="value" label="显示标签 (Value)" min-width="160" />
            <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序" width="80" align="center" />
            <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="状态" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
                  {{ row.enabled ? '启用' : '禁用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('description')" prop="description" label="描述" min-width="160" show-overflow-tooltip />
            <el-table-column label="操作" width="140" fixed="right">
              <template #default="{ row }">
                <el-button
                  v-permission="'system.dict.save'"
                  type="primary"
                  link
                  size="small"
                  @click="handleEditItem(row as any)"
                >
                  编辑
                </el-button>
                <el-button
                  v-permission="'system.dict.delete'"
                  type="danger"
                  link
                  size="small"
                  @click="handleDeleteItem(row as any)"
                >
                  删除
                </el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="itemsError" @retry="reloadItems" />
              <EmptyState v-else :description="activeTypeId ? '当前字典无字典项' : '请先在左侧选择一个字典类型'" />
            </template>
          </el-table>
        </div>
      </div>
    </div>

    <!-- 弹窗：编辑字典类型 -->
    <el-dialog
      v-model="typeDialogVisible"
      :title="editingTypeId ? '编辑字典类型' : '新增字典类型'"
      width="480px"
      destroy-on-close
    >
      <el-form
        ref="typeFormRef"
        :model="typeForm"
        :rules="typeRules"
        label-width="90px"
      >
        <el-form-item label="类型编码" prop="code">
          <el-input v-model="typeForm.code" placeholder="如: SYS_USER_STATUS" clearable />
        </el-form-item>
        <el-form-item label="类型名称" prop="name">
          <el-input v-model="typeForm.name" placeholder="请输入类型中文名称" clearable />
        </el-form-item>
        <el-form-item label="显示排序" prop="sort">
          <el-input-number v-model="typeForm.sort" :min="1" :max="999" />
        </el-form-item>
        <el-form-item label="状态" prop="enabled">
          <el-radio-group v-model="typeForm.enabled">
            <el-radio :value="true">启用</el-radio>
            <el-radio :value="false">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="类型描述" prop="description">
          <el-input v-model="typeForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="typeDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="typeSubmitting" @click="submitTypeForm">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- 弹窗：编辑字典项 -->
    <el-dialog
      v-model="itemDialogVisible"
      :title="editingItemId ? '编辑字典项' : '新增字典项'"
      width="480px"
      destroy-on-close
    >
      <el-form
        ref="itemFormRef"
        :model="itemForm"
        :rules="itemRules"
        label-width="90px"
      >
        <el-form-item label="数据键名" prop="key">
          <el-input v-model="itemForm.key" placeholder="实际入库值，如: 1 或 ENABLED" clearable />
        </el-form-item>
        <el-form-item label="显示文本" prop="value">
          <el-input v-model="itemForm.value" placeholder="前端展示名称，如: 启用" clearable />
        </el-form-item>
        <el-form-item label="显示排序" prop="sort">
          <el-input-number v-model="itemForm.sort" :min="1" :max="999" />
        </el-form-item>
        <el-form-item label="状态" prop="enabled">
          <el-radio-group v-model="itemForm.enabled">
            <el-radio :value="true">启用</el-radio>
            <el-radio :value="false">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="项描述" prop="description">
          <el-input v-model="itemForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="itemDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="itemSubmitting" @click="submitItemForm">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getDictTypesApi,
  saveDictTypeApi,
  deleteDictTypeApi,
  getDictItemsApi,
  saveDictItemApi,
  deleteDictItemApi,
  type DictTypeItem,
  type DictItem
} from '@/api/system'

const typesLoading = ref<boolean>(false)
const typesError = ref<boolean>(false)
const typeList = ref<DictTypeItem[]>([])
const typeKeyword = ref<string>('')
const activeTypeId = ref<string>('')

const itemsLoading = ref<boolean>(false)
const itemsError = ref<boolean>(false)
const itemsList = ref<DictItem[]>([])

// 字典类型表单
const typeDialogVisible = ref<boolean>(false)
const typeSubmitting = ref<boolean>(false)
const typeFormRef = ref<FormInstance>()
const editingTypeId = ref<string | null>(null)
const typeForm = reactive<Partial<DictTypeItem>>({
  code: '',
  name: '',
  description: '',
  sort: 10,
  enabled: true
})
const typeRules: FormRules = {
  code: [{ required: true, message: '请输入类型编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入类型名称', trigger: 'blur' }]
}

// 字典项表单
const itemDialogVisible = ref<boolean>(false)
const itemSubmitting = ref<boolean>(false)
const itemFormRef = ref<FormInstance>()
const editingItemId = ref<string | null>(null)
const itemForm = reactive<Partial<DictItem>>({
  typeId: '',
  key: '',
  value: '',
  description: '',
  sort: 10,
  enabled: true
})
const itemRules: FormRules = {
  key: [{ required: true, message: '请输入数据键名', trigger: 'blur' }],
  value: [{ required: true, message: '请输入显示文本', trigger: 'blur' }]
}

const filteredTypes = computed(() => {
  if (!typeKeyword.value) return typeList.value
  const kw = typeKeyword.value.toLowerCase()
  return typeList.value.filter(t => t.name.toLowerCase().includes(kw) || t.code.toLowerCase().includes(kw))
})

const activeType = computed(() => {
  return typeList.value.find(t => t.id === activeTypeId.value)
})

async function loadTypes() {
  typesLoading.value = true
  typesError.value = false
  try {
    const list = await getDictTypesApi()
    typeList.value = list
    if (list.length > 0 && !activeTypeId.value) {
      selectType(list[0])
    }
  } catch {
    typesError.value = true
    typeList.value = []
    itemsList.value = []
  } finally {
    typesLoading.value = false
  }
}

async function selectType(item: DictTypeItem) {
  activeTypeId.value = item.id
  itemsLoading.value = true
  itemsError.value = false
  try {
    itemsList.value = await getDictItemsApi(item.id)
  } catch {
    itemsError.value = true
    itemsList.value = []
  } finally {
    itemsLoading.value = false
  }
}

function reloadItems() {
  const current = typeList.value.find(item => item.id === activeTypeId.value)
  if (current) selectType(current)
}

// 类型操作
function handleCreateType() {
  editingTypeId.value = null
  typeForm.id = undefined
  typeForm.code = ''
  typeForm.name = ''
  typeForm.description = ''
  typeForm.sort = 10
  typeForm.enabled = true
  typeDialogVisible.value = true
}

function handleEditType(item: DictTypeItem) {
  editingTypeId.value = item.id
  typeForm.id = item.id
  typeForm.code = item.code
  typeForm.name = item.name
  typeForm.description = item.description || ''
  typeForm.sort = item.sort
  typeForm.enabled = item.enabled
  typeDialogVisible.value = true
}

async function submitTypeForm() {
  if (!typeFormRef.value) return
  await typeFormRef.value.validate(async valid => {
    if (!valid) return
    typeSubmitting.value = true
    try {
      await saveDictTypeApi(typeForm)
      ElMessage.success('字典类型保存成功')
      typeDialogVisible.value = false
      await loadTypes()
    } finally {
      typeSubmitting.value = false
    }
  })
}

function handleDeleteType(item: DictTypeItem) {
  ElMessageBox.confirm(`确定删除字典类型 "${item.name}" 吗？若存在子字典项将禁止删除。`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    try {
      await deleteDictTypeApi(item.id)
      ElMessage.success(`字典类型 "${item.name}" 已删除`)
      if (activeTypeId.value === item.id) {
        activeTypeId.value = ''
        itemsList.value = []
      }
      await loadTypes()
    } catch (err) {
      // 错误已统一提示
    }
  })
}

// 字典项操作
function handleCreateItem() {
  editingItemId.value = null
  itemForm.id = undefined
  itemForm.typeId = activeTypeId.value
  itemForm.key = ''
  itemForm.value = ''
  itemForm.description = ''
  itemForm.sort = 10
  itemForm.enabled = true
  itemDialogVisible.value = true
}

function handleEditItem(item: DictItem) {
  editingItemId.value = item.id
  itemForm.id = item.id
  itemForm.typeId = item.typeId
  itemForm.key = item.key
  itemForm.value = item.value
  itemForm.description = item.description || ''
  itemForm.sort = item.sort
  itemForm.enabled = item.enabled
  itemDialogVisible.value = true
}

async function submitItemForm() {
  if (!itemFormRef.value) return
  await itemFormRef.value.validate(async valid => {
    if (!valid) return
    itemSubmitting.value = true
    try {
      await saveDictItemApi(itemForm)
      ElMessage.success('字典项保存成功')
      itemDialogVisible.value = false
      if (activeTypeId.value) {
        itemsList.value = await getDictItemsApi(activeTypeId.value)
      }
    } finally {
      itemSubmitting.value = false
    }
  })
}

function handleDeleteItem(item: DictItem) {
  ElMessageBox.confirm(`确定删除字典项 "${item.value}" 吗？`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteDictItemApi(item.id)
    ElMessage.success(`字典项 "${item.value}" 已删除`)
    if (activeTypeId.value) {
      itemsList.value = await getDictItemsApi(activeTypeId.value)
    }
  })
}

const columns = ref<GridColumnItem[]>([
  { prop: 'key', label: '键名 (Key / 存储值)', visible: true },
  { prop: 'value', label: '显示标签 (Value)', visible: true },
  { prop: 'sort', label: '排序', visible: true },
  { prop: 'enabled', label: '状态', visible: true },
  { prop: 'description', label: '描述', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadTypes()
})
</script>

<style scoped lang="scss">
.dict-container {
  .split-layout {
    display: flex;
    gap: 16px;
    min-height: 520px;

    .left-pane {
      width: 320px;
      flex-shrink: 0;
      border: 1px solid var(--el-border-color-light);
      border-radius: var(--pems-radius);
      display: flex;
      flex-direction: column;
      overflow: hidden;

      .pane-header {
        padding: 12px 14px;
        background-color: var(--el-fill-color-light);
        border-bottom: 1px solid var(--el-border-color-light);

        .pane-title {
          font-size: 14px;
          font-weight: 600;
          color: var(--el-text-color-regular);
          display: block;
          margin-bottom: 8px;
        }
      }

      .type-list-wrapper {
        flex: 1;
        overflow-y: auto;
        padding: 8px;

        .type-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 12px;
          border-radius: var(--pems-radius);
          cursor: pointer;
          transition: all 0.2s;
          margin-bottom: 4px;

          &:hover {
            background-color: var(--el-fill-color-light);
          }

          &.is-active {
            background-color: var(--el-color-primary-light-9);
            border: 1px solid var(--el-color-primary-light-5);

            .type-name {
              color: var(--el-color-primary);
              font-weight: 600;
            }
          }

          .type-main {
            display: flex;
            flex-direction: column;

            .type-name {
              font-size: 14px;
              color: var(--el-text-color-primary);
            }

            .type-code {
              font-size: 12px;
              color: var(--el-text-color-placeholder);
              font-family: monospace;
              margin-top: 2px;
            }
          }

          .type-actions {
            opacity: 0.6;
            &:hover {
              opacity: 1;
            }
          }
        }
      }
    }

    .right-pane {
      flex: 1;
      border: 1px solid var(--el-border-color-light);
      border-radius: var(--pems-radius);
      display: flex;
      flex-direction: column;
      overflow: hidden;

      .pane-header {
        padding: 12px 16px;
        background-color: var(--el-fill-color-light);
        border-bottom: 1px solid var(--el-border-color-light);
        display: flex;
        align-items: center;

        &.flex-between {
          justify-content: space-between;
        }

        .pane-title {
          font-size: 14px;
          font-weight: 600;
          color: var(--el-text-color-regular);
        }
      }

      .table-wrapper {
        flex: 1;
        padding: 12px;

        .compact-table {
          width: 100%;
        }
      }
    }
  }

  .ml-2 {
    margin-left: 8px;
  }
}
</style>
