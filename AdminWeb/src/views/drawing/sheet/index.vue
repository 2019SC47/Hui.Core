<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">图纸管理</h2>
        <p class="page-desc">ERP 物料图纸的草稿登记与版次历史；发布与冻结未开放</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="图号 / 物料编码 / 名称"
            clearable
            style="width: 220px"
            @keyup.enter="searchSheets"
          />
        </el-form-item>
        <el-form-item label="物料">
          <el-select
            v-model="query.materialId"
            filterable
            remote
            clearable
            placeholder="全部"
            style="width: 220px"
            :remote-method="loadFilterMaterials"
            :loading="filterMaterialLoading"
            @visible-change="onFilterMaterialVisible"
            @change="searchSheets"
          >
            <el-option v-for="item in filterMaterials" :key="item.id" :label="materialLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchSheets">查询</el-button>
          <el-button type="success" @click="openSheetForm()">登记图纸</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="sheets" v-loading="loading" border>
        <el-table-column prop="drawingNo" label="图号" width="150" show-overflow-tooltip />
        <el-table-column prop="materialCode" label="物料编码" width="130" show-overflow-tooltip />
        <el-table-column prop="materialName" label="物料名称" min-width="160" show-overflow-tooltip />
        <el-table-column label="规格" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ (row as DrawingSheet).specification || '—' }}</template>
        </el-table-column>
        <el-table-column label="当前版次" width="90" align="center">
          <template #default="{ row }">
            <el-tag effect="plain" type="warning">第 {{ (row as DrawingSheet).revisionNo }} 版草稿</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="附件" width="70" align="center">
          <template #default="{ row }">{{ (row as DrawingSheet).attachmentCount }}</template>
        </el-table-column>
        <el-table-column label="登记人" width="100">
          <template #default="{ row }">{{ (row as DrawingSheet).createdByName || '—' }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as DrawingSheet).updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as DrawingSheet)">详情</el-button>
            <el-button link type="primary" @click="openSheetForm(row as DrawingSheet)">编辑</el-button>
            <el-button link type="warning" @click="openReviseDialog(row as DrawingSheet)">开新版次</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadSheets" />
          <EmptyState
            v-else
            :description="query.keyword || query.materialId ? '没有找到符合条件的图纸' : '还没有图纸，点击右上角「登记图纸」登记第一张。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadSheets"
      />
    </el-card>

    <el-drawer v-model="formVisible" :title="form.id ? '编辑图纸草稿' : '登记图纸'" size="520px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="图号" prop="drawingNo">
          <el-input v-model="form.drawingNo" maxlength="50" show-word-limit :disabled="!!form.id" placeholder="图纸上独立的图号，同一物料下唯一" />
        </el-form-item>
        <el-form-item label="物料" prop="materialId">
          <el-select
            v-model="form.materialId"
            filterable
            remote
            placeholder="输入物料编码或名称搜索"
            style="width: 100%"
            :remote-method="loadFormMaterials"
            :loading="formMaterialLoading"
            :disabled="!!form.id"
            @visible-change="onFormMaterialVisible"
          >
            <el-option v-for="item in formMaterials" :key="item.id" :label="materialLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.id" label="版次">
          <el-tag effect="plain" type="warning">第 {{ form.revisionNo }} 版草稿</el-tag>
        </el-form-item>
        <el-form-item label="备注" prop="note">
          <el-input v-model="form.note" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="选填" />
        </el-form-item>
        <el-form-item v-if="form.id && draftAttachmentCount > 0">
          <span class="attachment-hint">当前草稿已有 {{ draftAttachmentCount }} 个附件，保存后原样保留。</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveSheet">保存</el-button>
      </template>
    </el-drawer>

    <el-dialog v-model="reviseVisible" title="开新版次" width="520px" :close-on-click-modal="false">
      <el-alert
        type="warning"
        :closable="false"
        :title="`第 ${reviseForm.revisionNo} 版草稿将收为历史版次，并生成第 ${reviseForm.revisionNo + 1} 版空白草稿。这不是发布。`"
        class="revise-alert"
      />
      <el-form label-width="90px">
        <el-form-item label="图号">
          <span>{{ reviseForm.drawingNo }}</span>
        </el-form-item>
        <el-form-item label="新版备注">
          <el-input v-model="reviseForm.note" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="新版草稿的备注，选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reviseVisible = false">取消</el-button>
        <el-button type="primary" :loading="revising" @click="reviseSheet">开新版次</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="图纸详情" size="640px">
      <el-skeleton v-if="detailLoading && !sheetDetail" :rows="6" animated />
      <ErrorState
        v-else-if="!sheetDetail && detailNotFound"
        :show-retry="false"
        description="这张图纸无法查看，可能已不在你的数据范围内。"
      />
      <ErrorState v-else-if="!sheetDetail" description="图纸详情加载失败" @retry="reloadDetail" />
      <div v-else v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="图号">{{ sheetDetail.drawingNo }}</el-descriptions-item>
          <el-descriptions-item label="物料">{{ sheetDetail.materialName }}（{{ sheetDetail.materialCode }}）</el-descriptions-item>
          <el-descriptions-item label="规格">{{ sheetDetail.specification || '—' }}</el-descriptions-item>
          <el-descriptions-item label="当前版次">第 {{ sheetDetail.revisionNo }} 版草稿</el-descriptions-item>
          <el-descriptions-item label="登记人">{{ sheetDetail.createdByName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(sheetDetail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ fmtDateTime(sheetDetail.updatedAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-header">
          <span class="section-title">版次历史</span>
          <span class="section-subtitle">按版次号降序，最上为当前草稿</span>
        </div>
        <el-timeline>
          <el-timeline-item
            v-for="revision in sheetDetail.revisions"
            :key="revision.id"
            :timestamp="`第 ${revision.revisionNo} 版 · ${fmtDateTime(revision.createdAt)}`"
            :type="revision.status === 'draft' ? 'warning' : 'info'"
            :hollow="revision.status !== 'draft'"
            placement="top"
          >
            <div class="revision-head">
              <el-tag :type="revision.status === 'draft' ? 'warning' : 'info'" effect="plain">
                {{ revision.status === 'draft' ? '草稿' : '历史' }}
              </el-tag>
              <span class="revision-author">{{ revision.createdByName || '未知人员' }}</span>
            </div>
            <p class="revision-note">{{ revision.note || '无备注' }}</p>
            <div v-if="revision.attachments.length > 0" class="revision-attachments">
              <div v-for="attachment in revision.attachments" :key="attachment.fileId" class="revision-attachment">
                <span class="attachment-name">{{ attachment.fileName }}</span>
                <span class="attachment-size">{{ fmtFileSize(attachment.fileSize) }}</span>
              </div>
            </div>
          </el-timeline-item>
        </el-timeline>
      </div>
      <template v-if="sheetDetail" #footer>
        <el-button plain @click="openSheetForm(sheetDetail)">编辑草稿</el-button>
        <el-button type="warning" plain @click="openReviseDialog(sheetDetail)">开新版次</el-button>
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
import { getMaterialOptionsApi, type MasterOption } from '@/api/procurement'
import {
  getDrawingSheetsApi, getDrawingSheetApi, saveDrawingSheetApi, reviseDrawingSheetApi, newCommandId,
  type DrawingAttachmentInput, type DrawingQuery, type DrawingSheet, type DrawingSheetDetail
} from '@/api/drawing'

const query = reactive<DrawingQuery>({ pageIndex: 1, pageSize: 20 })
const sheets = ref<DrawingSheet[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const filterMaterials = ref<MasterOption[]>([])
const filterMaterialLoading = ref(false)
const formMaterials = ref<MasterOption[]>([])
const formMaterialLoading = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  expectedRevision: 0,
  revisionNo: 0,
  drawingNo: '',
  materialId: '',
  note: '',
  materialCode: '',
  materialName: ''
})
const formRules: FormRules = {
  drawingNo: [{ required: true, whitespace: true, message: '请输入图号', trigger: 'blur' }],
  materialId: [{ required: true, message: '请选择物料', trigger: 'change' }]
}

// 编辑保存按快照原样回传附件：save 端全量替换草稿附件，不传会清空
let draftAttachments: DrawingAttachmentInput[] = []
const draftAttachmentCount = ref(0)
// 同一提交重试复用同 commandId，内容变更后换新命令
let saveCommandId = newCommandId()
let lastSaveFingerprint = ''

const reviseVisible = ref(false)
const revising = ref(false)
const reviseForm = reactive({ id: '', drawingNo: '', revisionNo: 0, expectedRevision: 0, note: '' })
let reviseCommandId = newCommandId()
let lastReviseFingerprint = ''

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailNotFound = ref(false)
const sheetDetail = ref<DrawingSheetDetail | null>(null)

function materialLabel(item: MasterOption): string {
  return item.code ? `${item.name}（${item.code}）` : item.name
}

function searchSheets() {
  query.pageIndex = 1
  loadSheets()
}

async function loadSheets() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getDrawingSheetsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword?.trim() || undefined,
      materialId: query.materialId || undefined
    })
    sheets.value = result.items
    total.value = result.totalCount
  } catch {
    sheets.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadSheets()
}

async function loadFilterMaterials(keyword: string) {
  filterMaterialLoading.value = true
  try {
    const result = await getMaterialOptionsApi({ pageIndex: 1, pageSize: 50, keyword: keyword.trim() || undefined })
    filterMaterials.value = result.items
  } catch {
    filterMaterials.value = []
  } finally {
    filterMaterialLoading.value = false
  }
}

function onFilterMaterialVisible(visible: boolean) {
  if (visible && filterMaterials.value.length === 0) loadFilterMaterials('')
}

async function loadFormMaterials(keyword: string) {
  formMaterialLoading.value = true
  try {
    const result = await getMaterialOptionsApi({ pageIndex: 1, pageSize: 50, keyword: keyword.trim() || undefined })
    formMaterials.value = result.items
  } catch {
    formMaterials.value = []
  } finally {
    formMaterialLoading.value = false
  }
}

function onFormMaterialVisible(visible: boolean) {
  if (visible && formMaterials.value.length === 0) loadFormMaterials('')
}

async function openSheetForm(row?: DrawingSheet) {
  detailVisible.value = false
  formRef.value?.clearValidate()
  saveCommandId = newCommandId()
  lastSaveFingerprint = ''
  draftAttachments = []
  draftAttachmentCount.value = 0
  if (row) {
    form.id = row.id
    form.expectedRevision = row.revision
    form.revisionNo = row.revisionNo
    form.drawingNo = row.drawingNo
    form.materialId = row.materialId
    form.materialCode = row.materialCode
    form.materialName = row.materialName
    form.note = row.note ?? ''
    formMaterials.value = [{ id: row.materialId, code: row.materialCode, name: row.materialName }]
    formVisible.value = true
    // 列表行不含当前草稿的完整附件快照，编辑前回查详情，避免保存时清空附件
    try {
      const detail = await getDrawingSheetApi(row.id)
      draftAttachments = detail.revisions
        .find(revision => revision.status === 'draft')?.attachments
        .map(attachment => ({ fileId: attachment.fileId, sortOrder: attachment.sortOrder })) ?? []
      draftAttachmentCount.value = draftAttachments.length
      form.note = detail.note ?? ''
    } catch {
      // 详情加载失败由拦截器提示；附件快照缺失时保存会被服务端按全量替换处理
    }
  } else {
    form.id = null
    form.expectedRevision = 0
    form.revisionNo = 0
    form.drawingNo = ''
    form.materialId = ''
    form.note = ''
    form.materialCode = ''
    form.materialName = ''
    formVisible.value = true
    loadFormMaterials('')
  }
}

async function saveSheet() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const note = form.note.trim() || null
  const fingerprint = `${form.id ?? 'new'}|${form.materialId}|${form.drawingNo.trim()}|${note ?? ''}`
  if (fingerprint !== lastSaveFingerprint) {
    saveCommandId = newCommandId()
    lastSaveFingerprint = fingerprint
  }
  saving.value = true
  try {
    const result = await saveDrawingSheetApi({
      id: form.id,
      commandId: saveCommandId,
      expectedRevision: form.id ? form.expectedRevision : 0,
      materialId: form.materialId,
      drawingNo: form.drawingNo.trim(),
      note,
      attachments: form.id ? draftAttachments : null
    })
    if (form.id) {
      const row = sheets.value.find(item => item.id === form.id)
      if (row) {
        row.revision = result.revision
        row.note = note
      }
    }
    ElMessage.success(result.replayed ? '该保存命令此前已生效，未重复写入' : '图纸已保存')
    formVisible.value = false
    await loadSheets()
  } finally {
    saving.value = false
  }
}

function openReviseDialog(row: DrawingSheet) {
  detailVisible.value = false
  reviseForm.id = row.id
  reviseForm.drawingNo = row.drawingNo
  reviseForm.revisionNo = row.revisionNo
  reviseForm.expectedRevision = row.revision
  reviseForm.note = ''
  reviseCommandId = newCommandId()
  lastReviseFingerprint = ''
  reviseVisible.value = true
}

async function reviseSheet() {
  const note = reviseForm.note.trim() || null
  const fingerprint = `${reviseForm.id}|${note ?? ''}`
  if (fingerprint !== lastReviseFingerprint) {
    reviseCommandId = newCommandId()
    lastReviseFingerprint = fingerprint
  }
  revising.value = true
  try {
    const result = await reviseDrawingSheetApi(reviseForm.id, {
      commandId: reviseCommandId,
      expectedRevision: reviseForm.expectedRevision,
      note
    })
    ElMessage.success(
      result.replayed
        ? '该开版命令此前已生效，未重复写入'
        : `已生成第 ${result.revisionNo} 版草稿`
    )
    reviseVisible.value = false
    await loadSheets()
  } finally {
    revising.value = false
  }
}

let detailTicket = 0
let activeSheetId = ''

function openDetail(row: DrawingSheet) {
  activeSheetId = row.id
  sheetDetail.value = null
  detailNotFound.value = false
  detailVisible.value = true
  reloadDetail()
}

async function reloadDetail() {
  const sheetId = activeSheetId
  if (!sheetId) return
  const ticket = ++detailTicket
  detailLoading.value = true
  try {
    const result = await getDrawingSheetApi(sheetId)
    if (ticket !== detailTicket) return
    sheetDetail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    sheetDetail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

function fmtFileSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

onMounted(loadSheets)
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 20px 0 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.section-subtitle {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.revision-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.revision-author {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.revision-note {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.revision-attachments {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.revision-attachment {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.attachment-name {
  color: var(--el-text-color-regular);
  word-break: break-all;
}

.attachment-size {
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}

.attachment-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.revise-alert {
  margin-bottom: 16px;
}
</style>
