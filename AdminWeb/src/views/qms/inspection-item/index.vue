<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">检验项目</h2>
        <p class="page-desc">来料检验的基础检验项定义，供检验方案引用</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="编码 / 名称"
            clearable
            style="width: 200px"
            @keyup.enter="searchItems"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px" @change="searchItems">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchItems">查询</el-button>
          <el-button type="success" @click="openItemForm()">新增项目</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="items" v-loading="loading" border>
        <el-table-column prop="code" label="编码" width="160" />
        <el-table-column prop="name" label="名称" min-width="180" show-overflow-tooltip />
        <el-table-column label="检验类型" width="110">
          <template #default="{ row }">
            <el-tag :type="(row as InspectionItem).measurementType === 'quantitative' ? 'primary' : 'info'" effect="plain">
              {{ measurementTypeLabel((row as InspectionItem).measurementType) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="单位" width="100">
          <template #default="{ row }">{{ (row as InspectionItem).unit || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as InspectionItem).enabled ? 'success' : 'info'" effect="plain">
              {{ (row as InspectionItem).enabled ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openItemForm(row as InspectionItem)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadItems" />
          <EmptyState
            v-else
            :description="query.keyword || query.enabled !== undefined ? '没有找到符合条件的检验项目' : '还没有检验项目，点击右上角「新增项目」创建第一条。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadItems"
      />
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑检验项目' : '新增检验项目'" width="520px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" maxlength="50" show-word-limit placeholder="组织内唯一，如：VISUAL" />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="200" show-word-limit placeholder="如：外观检验" />
        </el-form-item>
        <el-form-item label="检验类型" prop="measurementType">
          <el-radio-group v-model="form.measurementType">
            <el-radio value="qualitative">定性</el-radio>
            <el-radio value="quantitative">定量</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="单位" prop="unit">
          <el-input v-model="form.unit" maxlength="30" :disabled="form.measurementType !== 'quantitative'" placeholder="定量检验必填，如：mm" />
        </el-form-item>
        <el-form-item label="启用" prop="enabled">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveItem">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import {
  getInspectionItemsApi, saveInspectionItemApi,
  type InspectionItem, type InspectionQuery
} from '@/api/qms'

const query = reactive<InspectionQuery>({ pageIndex: 1, pageSize: 20 })
const items = ref<InspectionItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  expectedRevision: undefined as number | undefined,
  code: '',
  name: '',
  measurementType: 'qualitative',
  unit: '',
  enabled: true
})
const formRules: FormRules = {
  code: [{ required: true, whitespace: true, message: '请输入检验项目编码', trigger: 'blur' }],
  name: [{ required: true, whitespace: true, message: '请输入检验项目名称', trigger: 'blur' }],
  measurementType: [{ required: true, message: '请选择检验类型', trigger: 'change' }],
  unit: [
    {
      validator: (_rule, value: string, callback) => {
        if (form.measurementType === 'quantitative' && !value?.trim()) {
          callback(new Error('定量检验项目必须填写单位'))
          return
        }
        callback()
      },
      trigger: 'blur'
    }
  ]
}

function measurementTypeLabel(type: string): string {
  return type === 'quantitative' ? '定量' : type === 'qualitative' ? '定性' : type
}

function searchItems() {
  query.pageIndex = 1
  loadItems()
}

async function loadItems() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getInspectionItemsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword?.trim() || undefined,
      enabled: query.enabled
    })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    items.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadItems()
}

function openItemForm(row?: InspectionItem) {
  form.id = row?.id ?? null
  form.expectedRevision = row?.revision
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.measurementType = row?.measurementType || 'qualitative'
  form.unit = row?.unit ?? ''
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function saveItem() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await saveInspectionItemApi({
      id: form.id,
      expectedRevision: form.id ? form.expectedRevision : undefined,
      code: form.code.trim(),
      name: form.name.trim(),
      measurementType: form.measurementType,
      unit: form.measurementType === 'quantitative' ? form.unit.trim() || null : null,
      enabled: form.enabled
    })
    ElMessage.success('检验项目已保存')
    formVisible.value = false
    await loadItems()
  } finally {
    saving.value = false
  }
}

onMounted(loadItems)
</script>
