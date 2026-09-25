<template>
  <div class="partner-manage-container">
    <!-- 顶部过滤栏 -->
    <div class="filter-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="客商类型">
          <el-select v-model="queryParam.category" placeholder="全部类型" clearable style="width: 140px" @change="handleSearch">
            <el-option label="物资供应商" value="supplier" />
            <el-option label="采购客户" value="customer" />
            <el-option label="物流承运商" value="logistics" />
            <el-option label="技术服务商" value="service" />
          </el-select>
        </el-form-item>
        <el-form-item label="合作状态">
          <el-select v-model="queryParam.status" placeholder="全部状态" clearable style="width: 130px" @change="handleSearch">
            <el-option label="正常合作中" value="active" />
            <el-option label="准入评审中" value="pending" />
            <el-option label="已暂停合作" value="suspended" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索企业全称 / 编码 / 联系人"
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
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
          <span class="main-title">客商与供应链伙伴管理 (ERP SCM)</span>
          <span class="sub-title">企业上下游合作伙伴、核心供货商与承运服务机构台账，支持信用资质与合作评级跟踪</span>
        </div>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleCreate">
            录入客商档案
          </el-button>
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        border
        style="width: 100%"
      >
        <el-table-column prop="code" label="客商编码" width="140" align="center">
          <template #default="{ row }">
            <code class="font-mono text-sm font-semibold">{{ row.code }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="企业全称" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-medium text-gray-900">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="伙伴类型" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getCategoryTag(row.category)">
              {{ getCategoryLabel(row.category) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="rating" label="信用评级" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.rating.startsWith('A') ? 'success' : 'warning'" effect="plain">
              {{ row.rating }} 级
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="creditCode" label="统一社会信用代码" width="190" align="center">
          <template #default="{ row }">
            <span class="font-mono text-xs text-gray-600">{{ row.creditCode }}</span>
          </template>
        </el-table-column>
        <el-table-column label="商务联系人" width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-xs">{{ row.contactPerson }} ({{ row.contactPhone }})</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="合作状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getStatusTag(row.status)">
              {{ getStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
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
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </div>

    <!-- 弹窗：编辑/录入客商档案 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="580px"
      append-to-body
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="110px"
        label-position="right"
      >
        <el-form-item label="客商编码" prop="code">
          <el-input v-model="formData.code" placeholder="如: VEN-2026-001" :disabled="!!formData.id" />
        </el-form-item>
        <el-form-item label="企业全称" prop="name">
          <el-input v-model="formData.name" placeholder="与营业执照一致的企业法定名称" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="客商性质" prop="category">
              <el-select v-model="formData.category" style="width: 100%">
                <el-option label="物资供应商" value="supplier" />
                <el-option label="采购客户" value="customer" />
                <el-option label="物流承运商" value="logistics" />
                <el-option label="技术服务商" value="service" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="信用评级" prop="rating">
              <el-select v-model="formData.rating" style="width: 100%">
                <el-option label="AAA 级 (特优)" value="AAA" />
                <el-option label="AA 级 (优秀)" value="AA" />
                <el-option label="A 级 (良好)" value="A" />
                <el-option label="B 级 (合格)" value="B" />
                <el-option label="C 级 (关注)" value="C" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="统一信用代码" prop="creditCode">
          <el-input v-model="formData.creditCode" placeholder="18位纳税人/社会统一代码" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="主联系人" prop="contactPerson">
              <el-input v-model="formData.contactPerson" placeholder="业务代表姓名" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话" prop="contactPhone">
              <el-input v-model="formData.contactPhone" placeholder="手机号或企业总机" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="合作状态" prop="status">
          <el-radio-group v-model="formData.status">
            <el-radio value="active">正常合作中</el-radio>
            <el-radio value="pending">准入评审中</el-radio>
            <el-radio value="suspended">已暂停合作</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注备忘" prop="remark">
          <el-input v-model="formData.remark" type="textarea" :rows="2" placeholder="主供品类、准入说明或合作背景" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存客商档案</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getPartnersApi,
  savePartnerApi,
  deletePartnerApi,
  type PartnerItem,
  type PartnerQueryRequest,
  type PartnerSaveInput
} from '@/api/partner'

const loading = ref(false)
const submitting = ref(false)
const tableData = ref<PartnerItem[]>([])
const total = ref(0)

const queryParam = reactive<PartnerQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  category: undefined,
  status: undefined,
  keyword: ''
})

const dialogVisible = ref(false)
const dialogTitle = ref('录入客商档案')
const formRef = ref<FormInstance>()

const formData = reactive<PartnerSaveInput>({
  id: null,
  code: '',
  name: '',
  category: 'supplier',
  creditCode: '',
  rating: 'AAA',
  contactPerson: '',
  contactPhone: '',
  status: 'active',
  remark: ''
})

const formRules: FormRules = {
  code: [{ required: true, message: '请输入客商编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入企业法定全称', trigger: 'blur' }],
  contactPerson: [{ required: true, message: '请输入主联系人', trigger: 'blur' }],
  contactPhone: [{ required: true, message: '请输入联系电话', trigger: 'blur' }]
}

function getCategoryTag(cat: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (cat) {
    case 'supplier':
      return 'primary'
    case 'customer':
      return 'success'
    case 'logistics':
      return 'warning'
    case 'service':
      return 'info'
    default:
      return 'primary'
  }
}

function getCategoryLabel(cat: string): string {
  switch (cat) {
    case 'supplier':
      return '物资供应商'
    case 'customer':
      return '采购客户'
    case 'logistics':
      return '物流承运商'
    case 'service':
      return '技术服务商'
    default:
      return cat
  }
}

function getStatusTag(status: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (status) {
    case 'active':
      return 'success'
    case 'pending':
      return 'warning'
    case 'suspended':
      return 'danger'
    default:
      return 'info'
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'active':
      return '正常合作'
    case 'pending':
      return '准入评审'
    case 'suspended':
      return '暂停合作'
    default:
      return status
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await getPartnersApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch (err) {
    console.error(err)
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.category = undefined
  queryParam.status = undefined
  queryParam.keyword = ''
  queryParam.pageIndex = 1
  loadData()
}

function handleCreate() {
  formData.id = null
  formData.code = `VEN-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`
  formData.name = ''
  formData.category = 'supplier'
  formData.creditCode = ''
  formData.rating = 'AAA'
  formData.contactPerson = ''
  formData.contactPhone = ''
  formData.status = 'active'
  formData.remark = ''
  dialogTitle.value = '录入客商档案'
  dialogVisible.value = true
}

function handleEdit(row: PartnerItem) {
  formData.id = row.id
  formData.code = row.code
  formData.name = row.name
  formData.category = row.category
  formData.creditCode = row.creditCode
  formData.rating = row.rating
  formData.contactPerson = row.contactPerson
  formData.contactPhone = row.contactPhone
  formData.status = row.status
  formData.remark = row.remark || ''
  dialogTitle.value = '编辑客商档案'
  dialogVisible.value = true
}

async function handleDelete(row: PartnerItem) {
  try {
    await ElMessageBox.confirm(`确认删除客商档案「${row.name}」(${row.code}) 吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    await deletePartnerApi(row.id)
    ElMessage.success('客商档案已成功删除')
    loadData()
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
    await savePartnerApi(formData)
    ElMessage.success('客商档案保存成功')
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.partner-manage-container {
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

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
