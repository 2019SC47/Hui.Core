<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">线索管理</h2>
        <p class="page-desc">线索录入与跟进记录</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="标题 / 公司名称"
            clearable
            style="width: 200px"
            @keyup.enter="searchLeads"
          />
        </el-form-item>
        <el-form-item label="负责人">
          <el-select
            v-model="query.ownerUserId"
            filterable
            remote
            clearable
            placeholder="全部"
            style="width: 180px"
            :remote-method="(keyword: string) => loadOwnerOptions(keyword, 'filter')"
            :loading="filterOwnerLoading"
            @visible-change="onFilterOwnerVisible"
            @change="searchLeads"
          >
            <el-option v-for="item in filterOwnerOptions" :key="item.userId" :label="ownerLabel(item)" :value="item.userId" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchLeads">查询</el-button>
          <el-button type="success" @click="openLeadForm()">新增线索</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="leads" v-loading="loading" border>
        <el-table-column prop="title" label="标题" min-width="180" show-overflow-tooltip />
        <el-table-column prop="companyName" label="公司名称" min-width="160" show-overflow-tooltip />
        <el-table-column label="联系人" width="110">
          <template #default="{ row }">{{ (row as CrmLead).contactName || '—' }}</template>
        </el-table-column>
        <el-table-column label="联系电话" width="140">
          <template #default="{ row }">{{ (row as CrmLead).contactPhone || '—' }}</template>
        </el-table-column>
        <el-table-column label="负责人" width="110">
          <template #default="{ row }">{{ (row as CrmLead).ownerName || '—' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as CrmLead).createdAt) }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as CrmLead).updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as CrmLead)">详情</el-button>
            <el-button link type="primary" @click="openLeadForm(row as CrmLead)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadLeads" />
          <EmptyState
            v-else
            :description="query.keyword || query.ownerUserId ? '没有找到符合条件的线索' : '还没有线索，点击右上角「新增线索」录入第一条。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadLeads"
      />
    </el-card>

    <el-drawer v-model="formVisible" :title="form.id ? '编辑线索' : '新增线索'" size="520px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="线索标题" prop="title">
          <el-input v-model="form.title" maxlength="200" show-word-limit placeholder="如：××公司设备扩产意向" />
        </el-form-item>
        <el-form-item label="公司名称" prop="companyName">
          <el-input v-model="form.companyName" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item label="联系人" prop="contactName">
          <el-input v-model="form.contactName" maxlength="100" />
        </el-form-item>
        <el-form-item label="联系电话" prop="contactPhone">
          <el-input v-model="form.contactPhone" maxlength="50" />
        </el-form-item>
        <el-form-item label="负责人" prop="ownerUserId">
          <el-select
            v-model="form.ownerUserId"
            filterable
            remote
            placeholder="搜索本组织在职员工"
            style="width: 100%"
            :remote-method="(keyword: string) => loadOwnerOptions(keyword, 'form')"
            :loading="formOwnerLoading"
            @visible-change="onFormOwnerVisible"
          >
            <el-option v-for="item in formOwnerOptions" :key="item.userId" :label="ownerLabel(item)" :value="item.userId" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="4"
            maxlength="2000"
            show-word-limit
            placeholder="需求背景、预算、决策链等（选填）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveLead">保存</el-button>
      </template>
    </el-drawer>

    <el-drawer v-model="detailVisible" title="线索详情" size="640px">
      <el-skeleton v-if="detailLoading && !leadDetail" :rows="6" animated />
      <ErrorState
        v-else-if="!leadDetail && detailNotFound"
        :show-retry="false"
        description="这条线索无法查看，可能已不在你的数据范围内。"
      />
      <ErrorState v-else-if="!leadDetail" description="线索详情加载失败" @retry="reloadDetail" />
      <div v-else v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="标题">{{ leadDetail.title }}</el-descriptions-item>
          <el-descriptions-item label="公司名称">{{ leadDetail.companyName }}</el-descriptions-item>
          <el-descriptions-item label="联系人">{{ leadDetail.contactName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ leadDetail.contactPhone || '—' }}</el-descriptions-item>
          <el-descriptions-item label="负责人">{{ leadDetail.ownerName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="备注">
            <span class="description-text">{{ leadDetail.description || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(leadDetail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ fmtDateTime(leadDetail.updatedAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-header">
          <span class="section-title">跟进记录</span>
          <el-button type="primary" size="small" @click="toggleActivityForm">新增跟进</el-button>
        </div>

        <div v-if="activityFormVisible" class="activity-form">
          <el-form ref="activityFormRef" :model="activityForm" :rules="activityRules" label-position="top" @submit.prevent>
            <el-form-item label="发生时间" prop="occurredAt">
              <el-date-picker v-model="activityForm.occurredAt" type="datetime" placeholder="选择发生时间" style="width: 100%" />
            </el-form-item>
            <el-form-item label="跟进内容" prop="content">
              <el-input
                v-model="activityForm.content"
                type="textarea"
                :rows="3"
                maxlength="2000"
                show-word-limit
                placeholder="沟通要点、拜访结论、下一步计划"
              />
            </el-form-item>
            <div class="activity-form-actions">
              <el-button size="small" @click="activityFormVisible = false">取消</el-button>
              <el-button type="primary" size="small" :loading="activitySaving" @click="submitActivity">登记跟进</el-button>
            </div>
          </el-form>
        </div>

        <div v-loading="activityLoading">
          <el-timeline v-if="activities.length > 0" class="activity-timeline">
            <el-timeline-item v-for="item in activities" :key="item.id" :timestamp="fmtDateTime(item.occurredAt)" placement="top">
              <p class="activity-content">{{ item.content }}</p>
              <p class="activity-meta">{{ item.createdByName || '未知人员' }} 登记于 {{ fmtDateTime(item.createdAt) }}</p>
            </el-timeline-item>
          </el-timeline>
          <template v-else>
            <ErrorState v-if="activityError" description="跟进记录加载失败" @retry="loadActivities" />
            <EmptyState v-else description="还没有跟进记录，点击「新增跟进」登记第一条。" />
          </template>
          <PaginationBar
            v-if="activities.length > 0"
            :page-index="activityQuery.pageIndex ?? 1"
            :page-size="activityQuery.pageSize ?? 10"
            :total="activityTotal"
            :page-sizes="[10, 20, 50]"
            @change="handleActivityPageChange"
            @refresh="loadActivities"
          />
        </div>
      </div>
      <template v-if="leadDetail" #footer>
        <el-button plain @click="openLeadForm(leadDetail)">编辑线索</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import {
  getCrmLeadsApi, getCrmLeadApi, saveCrmLeadApi, getCrmOwnerOptionsApi,
  getCrmActivitiesApi, addCrmActivityApi, newCommandId,
  type CrmActivity, type CrmLead, type CrmLeadQuery, type CrmOwnerOption
} from '@/api/crm'

const query = reactive<CrmLeadQuery>({ pageIndex: 1, pageSize: 20 })
const leads = ref<CrmLead[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  expectedRevision: undefined as number | undefined,
  title: '',
  companyName: '',
  contactName: '',
  contactPhone: '',
  ownerUserId: '',
  description: ''
})
const formRules: FormRules = {
  title: [{ required: true, whitespace: true, message: '请输入线索标题', trigger: 'blur' }],
  companyName: [{ required: true, whitespace: true, message: '请输入公司名称', trigger: 'blur' }],
  ownerUserId: [{ required: true, message: '请选择负责人', trigger: 'change' }]
}

const filterOwnerOptions = ref<CrmOwnerOption[]>([])
const filterOwnerLoading = ref(false)
const formOwnerOptions = ref<CrmOwnerOption[]>([])
const formOwnerLoading = ref(false)

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref(false)
const detailNotFound = ref(false)
const leadDetail = ref<CrmLead | null>(null)
const activeLeadId = ref('')

const activityFormVisible = ref(false)
const activitySaving = ref(false)
const activityFormRef = ref<FormInstance>()
const activityForm = reactive({ content: '', occurredAt: new Date() as Date | null })
const activityRules: FormRules = {
  occurredAt: [{ required: true, message: '请选择发生时间', trigger: 'change' }],
  content: [{ required: true, whitespace: true, message: '请填写跟进内容', trigger: 'blur' }]
}
const activities = ref<CrmActivity[]>([])
const activityTotal = ref(0)
const activityLoading = ref(false)
const activityError = ref(false)
const activityQuery = reactive({ pageIndex: 1, pageSize: 10 })

// 同一提交（内容+时间不变）重试复用同 commandId，服务端按命令重放合并；改动内容后换新命令
let activityCommandId = newCommandId()
let lastActivityFingerprint = ''

function ownerLabel(item: CrmOwnerOption): string {
  return item.employeeNo ? `${item.name}（${item.employeeNo}）` : item.name
}

function searchLeads() {
  query.pageIndex = 1
  loadLeads()
}

async function loadLeads() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getCrmLeadsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword?.trim() || undefined,
      ownerUserId: query.ownerUserId || undefined
    })
    leads.value = result.items
    total.value = result.totalCount
  } catch {
    leads.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadLeads()
}

async function loadOwnerOptions(keyword: string, target: 'filter' | 'form') {
  const loadingRef = target === 'filter' ? filterOwnerLoading : formOwnerLoading
  const optionsRef = target === 'filter' ? filterOwnerOptions : formOwnerOptions
  loadingRef.value = true
  try {
    const result = await getCrmOwnerOptionsApi({ pageIndex: 1, pageSize: 50, keyword: keyword.trim() || undefined })
    optionsRef.value = result.items
  } catch {
    optionsRef.value = []
  } finally {
    loadingRef.value = false
  }
}

function onFilterOwnerVisible(visible: boolean) {
  if (visible && filterOwnerOptions.value.length === 0) loadOwnerOptions('', 'filter')
}

function onFormOwnerVisible(visible: boolean) {
  if (visible && formOwnerOptions.value.length === 0) loadOwnerOptions('', 'form')
}

function openLeadForm(row?: CrmLead) {
  detailVisible.value = false
  form.id = row?.id ?? null
  form.expectedRevision = row?.revision
  form.title = row?.title ?? ''
  form.companyName = row?.companyName ?? ''
  form.contactName = row?.contactName ?? ''
  form.contactPhone = row?.contactPhone ?? ''
  form.ownerUserId = row?.ownerUserId ?? ''
  form.description = row?.description ?? ''
  formOwnerOptions.value = row?.ownerUserId
    ? [{ userId: row.ownerUserId, employeeNo: '', name: row.ownerName || '' }]
    : []
  formVisible.value = true
}

async function saveLead() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await saveCrmLeadApi({
      id: form.id,
      expectedRevision: form.id ? form.expectedRevision : undefined,
      title: form.title.trim(),
      companyName: form.companyName.trim(),
      contactName: form.contactName.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      ownerUserId: form.ownerUserId,
      description: form.description.trim() || null
    })
    ElMessage.success('线索已保存')
    formVisible.value = false
    await loadLeads()
  } finally {
    saving.value = false
  }
}

function openDetail(row: CrmLead) {
  activeLeadId.value = row.id
  leadDetail.value = null
  detailNotFound.value = false
  detailError.value = false
  activities.value = []
  activityTotal.value = 0
  activityError.value = false
  activityFormVisible.value = false
  detailVisible.value = true
  reloadDetail()
  loadActivities()
}

let detailTicket = 0

async function reloadDetail() {
  const leadId = activeLeadId.value
  if (!leadId) return
  const ticket = ++detailTicket
  detailLoading.value = true
  detailError.value = false
  detailNotFound.value = false
  try {
    const result = await getCrmLeadApi(leadId)
    if (ticket !== detailTicket) return
    leadDetail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    leadDetail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    } else {
      detailError.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

async function loadActivities() {
  const leadId = activeLeadId.value
  if (!leadId) return
  const ticket = ++activityTicket
  activityLoading.value = true
  activityError.value = false
  try {
    const result = await getCrmActivitiesApi(leadId, activityQuery)
    if (ticket !== activityTicket) return
    activities.value = result.items
    activityTotal.value = result.totalCount
  } catch {
    if (ticket !== activityTicket) return
    activities.value = []
    activityTotal.value = 0
    activityError.value = true
  } finally {
    if (ticket === activityTicket) activityLoading.value = false
  }
}

let activityTicket = 0

function handleActivityPageChange(page: { pageIndex: number; pageSize: number }) {
  activityQuery.pageIndex = page.pageIndex
  activityQuery.pageSize = page.pageSize
  loadActivities()
}

function toggleActivityForm() {
  activityFormVisible.value = !activityFormVisible.value
  if (activityFormVisible.value) resetActivityForm()
}

function resetActivityForm() {
  activityForm.content = ''
  activityForm.occurredAt = new Date()
  activityCommandId = newCommandId()
  lastActivityFingerprint = ''
  activityFormRef.value?.clearValidate()
}

/** 本地时区 ISO8601（带偏移量），服务端按 DateTimeOffset 归一到 UTC 微秒精度 */
function toOffsetIso(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const offset = -value.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const abs = Math.abs(offset)
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

async function submitActivity() {
  const detail = leadDetail.value
  if (!detail) return
  const valid = await activityFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const occurredAt = activityForm.occurredAt
  if (!occurredAt) return
  const content = activityForm.content.trim()
  const fingerprint = `${occurredAt.getTime()}|${content}`
  if (fingerprint !== lastActivityFingerprint) {
    activityCommandId = newCommandId()
    lastActivityFingerprint = fingerprint
  }
  activitySaving.value = true
  try {
    const result = await addCrmActivityApi(detail.id, {
      commandId: activityCommandId,
      expectedRevision: detail.revision,
      content,
      occurredAt: toOffsetIso(occurredAt)
    })
    // 成功后以服务端返回的新版本为准，列表行同步修正，避免下次编辑误报冲突
    detail.revision = result.leadRevision
    const row = leads.value.find(item => item.id === detail.id)
    if (row) row.revision = result.leadRevision
    ElMessage.success(result.replayed ? '跟进已登记（重复提交已合并）' : '跟进已登记')
    activityFormVisible.value = false
    activityQuery.pageIndex = 1
    await loadActivities()
  } finally {
    activitySaving.value = false
  }
}

onMounted(loadLeads)
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20px 0 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.activity-form {
  padding: 12px;
  margin-bottom: 4px;
  background: var(--el-fill-color-light);
  border-radius: 6px;
}

.activity-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.activity-timeline {
  margin-top: 4px;
  padding-left: 4px;
}

.activity-content {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.activity-meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.description-text {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
