<template>
  <div class="i18n-manage-container">
    <!-- 顶部过滤栏 -->
    <div class="filter-card">
      <el-form :inline="true" :model="queryForm" class="filter-form">
        <el-form-item label="所属系统">
          <el-select v-model="queryForm.systemCode" placeholder="全部系统" clearable style="width: 140px">
            <el-option label="Admin (管理后台)" value="Admin" />
            <el-option label="Web (门户网站)" value="Web" />
            <el-option label="H5 (移动网页)" value="H5" />
            <el-option label="UniApp (小程序端)" value="UniApp" />
          </el-select>
        </el-form-item>
        <el-form-item label="语种选择">
          <el-select v-model="queryForm.language" placeholder="全部语言" clearable style="width: 140px">
            <el-option label="简体中文 (zh-CN)" value="zh-CN" />
            <el-option label="英语 (en-US)" value="en-US" />
            <el-option label="日语 (ja-JP)" value="ja-JP" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="queryForm.keyword"
            placeholder="搜索键名或翻译文本"
            clearable
            @keyup.enter="handleSearch"
            style="width: 220px"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- 表格卡片 -->
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">多语言动态词条库</span>
          <span class="sub-title">管理全端动态国际化资源，支持运行时下发翻译字典与多语种快速维护</span>
        </div>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleCreate">新增词条</el-button>
          <el-button :icon="Refresh" circle @click="fetchData" />
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        border
        style="width: 100%"
      >
        <el-table-column prop="systemCode" label="所属系统" width="130" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getSystemTag(row.systemCode)">
              {{ row.systemCode }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="resourceKey" label="资源键名 (ResourceKey)" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <code class="key-code">{{ row.resourceKey }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="language" label="语言代码" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.language }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="value" label="本地化翻译文本" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="value-text">{{ row.value }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="updatedAt" label="更新时间" width="160" align="center" />
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleEdit(row as any)">
              编辑
            </el-button>
            <el-button type="danger" link size="small" @click="handleDelete(row as any)">
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无多语言词条" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryForm.pageIndex"
          v-model:page-size="queryForm.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handlePageChange"
        />
      </div>
    </div>

    <!-- 词条维护弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="540px"
      append-to-body
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="100px"
        label-position="right"
      >
        <el-form-item label="所属系统" prop="systemCode">
          <el-select v-model="formData.systemCode" placeholder="请选择系统" style="width: 100%">
            <el-option label="Admin (管理后台)" value="Admin" />
            <el-option label="Web (门户网站)" value="Web" />
            <el-option label="H5 (移动网页)" value="H5" />
            <el-option label="UniApp (小程序端)" value="UniApp" />
          </el-select>
        </el-form-item>
        <el-form-item label="资源键名" prop="resourceKey">
          <el-input
            v-model="formData.resourceKey"
            placeholder="如: common.login.title, menu.system.org"
          />
        </el-form-item>
        <el-form-item label="目标语言" prop="language">
          <el-select v-model="formData.language" placeholder="选择语种" style="width: 100%">
            <el-option label="简体中文 (zh-CN)" value="zh-CN" />
            <el-option label="英语 (en-US)" value="en-US" />
            <el-option label="日语 (ja-JP)" value="ja-JP" />
          </el-select>
        </el-form-item>
        <el-form-item label="翻译文本" prop="value">
          <el-input
            v-model="formData.value"
            type="textarea"
            :rows="4"
            placeholder="请输入对应语种的展示文本或模板"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getI18nListApi,
  saveI18nApi,
  deleteI18nApi,
  type I18nResourceItem,
  type I18nQueryRequest,
  type I18nSaveInput
} from '@/api/i18n'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const tableData = ref<I18nResourceItem[]>([])
const total = ref(0)

const queryForm = reactive<I18nQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  systemCode: '',
  language: '',
  keyword: ''
})

const dialogVisible = ref(false)
const dialogTitle = ref('新增词条')
const formRef = ref<FormInstance>()

const formData = reactive<I18nSaveInput>({
  id: null,
  systemCode: 'Admin',
  resourceKey: '',
  language: 'zh-CN',
  value: ''
})

const formRules: FormRules = {
  systemCode: [{ required: true, message: '请选择所属系统', trigger: 'change' }],
  resourceKey: [{ required: true, message: '请输入资源键名', trigger: 'blur' }],
  language: [{ required: true, message: '请选择目标语种', trigger: 'change' }],
  value: [{ required: true, message: '请输入翻译文本', trigger: 'blur' }]
}

function getSystemTag(code: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (code) {
    case 'Admin':
      return 'danger'
    case 'Web':
      return 'success'
    case 'H5':
      return 'warning'
    case 'UniApp':
      return 'primary'
    default:
      return 'info'
  }
}

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getI18nListApi(queryForm)
    tableData.value = res.items
    total.value = res.totalCount
  } catch (err) {
    loadError.value = true
    console.error(err)
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryForm.pageIndex = 1
  fetchData()
}

function handleReset() {
  queryForm.systemCode = ''
  queryForm.language = ''
  queryForm.keyword = ''
  queryForm.pageIndex = 1
  fetchData()
}

function handleSizeChange(val: number) {
  queryForm.pageSize = val
  fetchData()
}

function handlePageChange(val: number) {
  queryForm.pageIndex = val
  fetchData()
}

function handleCreate() {
  formData.id = null
  formData.systemCode = queryForm.systemCode || 'Admin'
  formData.resourceKey = ''
  formData.language = queryForm.language || 'zh-CN'
  formData.value = ''
  dialogTitle.value = '新增多语言词条'
  dialogVisible.value = true
}

function handleEdit(row: I18nResourceItem) {
  formData.id = row.id
  formData.systemCode = row.systemCode
  formData.resourceKey = row.resourceKey
  formData.language = row.language
  formData.value = row.value
  dialogTitle.value = '编辑多语言词条'
  dialogVisible.value = true
}

async function handleDelete(row: I18nResourceItem) {
  try {
    await ElMessageBox.confirm(`确认删除词条「${row.resourceKey}」[${row.language}] 吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    await deleteI18nApi(row.id)
    ElMessage.success('词条删除成功')
    fetchData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()
  submitting.value = true
  try {
    await saveI18nApi(formData)
    ElMessage.success('词条保存成功')
    dialogVisible.value = false
    fetchData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.i18n-manage-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-card,
.table-card {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 16px;
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.toolbar-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.main-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.sub-title {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.toolbar-actions {
  display: flex;
  gap: 8px;
}

.key-code {
  font-family: monospace;
  font-size: 12px;
  background-color: var(--el-fill-color-light);
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--el-color-primary);
}

.value-text {
  color: var(--el-text-color-primary);
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
