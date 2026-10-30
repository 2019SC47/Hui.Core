<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">知识文档</h2>
        <p class="page-desc">团队可见的知识文档与只追加版本；修改正文会生成新版本，历史版本不可改写</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="标题"
            clearable
            style="width: 200px"
            @keyup.enter="searchDocuments"
          />
        </el-form-item>
        <el-form-item label="所属项目">
          <el-select
            v-model="query.projectId"
            clearable
            filterable
            placeholder="全部"
            style="width: 220px"
            @change="searchDocuments"
          >
            <el-option
              v-for="project in projectOptions"
              :key="project.id"
              :label="`${project.code} ${project.name}`"
              :value="project.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 120px" @change="searchDocuments">
            <el-option label="草稿" value="DRAFT" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchDocuments">查询</el-button>
          <el-button type="success" @click="openCreateForm">新建文档</el-button>
        </el-form-item>
      </el-form>
      <p v-if="projectError" class="inline-hint">
        项目候选项加载失败，按项目筛选暂不可用
        <el-button link type="primary" @click="loadProjectOptions">重试</el-button>
      </p>

      <el-table :data="documents" v-loading="loading" border>
        <el-table-column label="标题" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail((row as KnowledgeDocument).id)">
              {{ (row as KnowledgeDocument).title }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column label="所属项目" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ projectLabel((row as KnowledgeDocument).projectId) }}</template>
        </el-table-column>
        <el-table-column label="可见范围" width="110">
          <template #default="{ row }">{{ visibilityText((row as KnowledgeDocument).visibility) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag type="info" effect="plain">{{ statusText((row as KnowledgeDocument).status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="修订号" width="90">
          <template #default="{ row }">{{ (row as KnowledgeDocument).revision }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="180">
          <template #default="{ row }">{{ formatDateTime((row as KnowledgeDocument).updatedAt || (row as KnowledgeDocument).createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail((row as KnowledgeDocument).id)">查看</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadDocuments" />
          <EmptyState
            v-else
            :description="
              query.keyword || query.projectId || query.status
                ? '没有找到符合条件的知识文档'
                : '还没有知识文档，点击右上角「新建文档」创建第一条。'
            "
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadDocuments"
      />
    </el-card>

    <el-dialog
      v-model="createVisible"
      title="新建知识文档"
      width="520px"
      :close-on-click-modal="false"
      @closed="createFormRef?.clearValidate()"
    >
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="90px">
        <el-form-item label="标题" prop="title">
          <el-input v-model="createForm.title" maxlength="200" show-word-limit placeholder="如：来料检验作业指引" />
        </el-form-item>
        <el-form-item label="所属项目" prop="projectId">
          <el-select v-model="createForm.projectId" clearable filterable placeholder="不选则全组织可见" style="width: 100%">
            <el-option
              v-for="project in projectOptions"
              :key="project.id"
              :label="`${project.code} ${project.name}`"
              :value="project.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="可见范围">
          <el-tag type="info" effect="plain">团队可见</el-tag>
          <span class="field-hint">后端当前只支持团队可见（TEAM）</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" :title="detail?.title || '知识文档'" size="760px" @closed="resetDetail">
      <div v-loading="detailLoading" class="detail-body">
        <ErrorState v-if="detailFailed" description="文档详情加载失败，请稍后重试" @retry="reloadDetail" />
        <EmptyState
          v-else-if="detailNotFound"
          description="这条知识文档不存在或你无权访问，可能所属项目已不在你的参与范围内。"
        />
        <template v-else-if="detail">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="所属项目">{{ projectLabel(detail.projectId) }}</el-descriptions-item>
            <el-descriptions-item label="可见范围">{{ visibilityText(detail.visibility) }}</el-descriptions-item>
            <el-descriptions-item label="状态">{{ statusText(detail.status) }}</el-descriptions-item>
            <el-descriptions-item label="修订号">{{ detail.revision }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatDateTime(detail.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="更新时间">{{ formatDateTime(detail.updatedAt) }}</el-descriptions-item>
          </el-descriptions>

          <section class="detail-section">
            <h3 class="section-title">当前版本</h3>
            <template v-if="detail.currentVersion">
              <p class="version-meta">
                v{{ detail.currentVersion.versionNo }}
                <span v-if="detail.currentVersion.versionNote">· {{ detail.currentVersion.versionNote }}</span>
                <span class="version-checksum">校验和 {{ shortChecksum(detail.currentVersion.checksum) }}</span>
              </p>
              <pre class="version-content">{{ detail.currentVersion.content }}</pre>
            </template>
            <EmptyState v-else description="还没有正文版本，在下方添加第一个版本后即可查看内容。" />
          </section>

          <section class="detail-section">
            <h3 class="section-title">版本历史</h3>
            <el-table :data="versions" v-loading="versionsLoading" border size="small">
              <el-table-column type="expand">
                <template #default="{ row }">
                  <pre class="version-content version-content--inline">{{ (row as KnowledgeVersion).content }}</pre>
                </template>
              </el-table-column>
              <el-table-column label="版本号" width="90">
                <template #default="{ row }">v{{ (row as KnowledgeVersion).versionNo }}</template>
              </el-table-column>
              <el-table-column label="版本说明" min-width="160" show-overflow-tooltip>
                <template #default="{ row }">{{ (row as KnowledgeVersion).versionNote || '—' }}</template>
              </el-table-column>
              <el-table-column label="校验和" width="150">
                <template #default="{ row }">
                  <span class="version-checksum">{{ shortChecksum((row as KnowledgeVersion).checksum) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="创建时间" width="170">
                <template #default="{ row }">{{ formatDateTime((row as KnowledgeVersion).createdAt) }}</template>
              </el-table-column>
              <template #empty>
                <ErrorState v-if="versionsError" @retry="loadVersions" />
                <EmptyState v-else description="还没有历史版本" />
              </template>
            </el-table>
            <PaginationBar
              :page-index="versionQuery.pageIndex ?? 1"
              :page-size="versionQuery.pageSize ?? 10"
              :total="versionTotal"
              @change="handleVersionPageChange"
              @refresh="loadVersions"
            />
          </section>

          <section class="detail-section">
            <h3 class="section-title">新增版本</h3>
            <p v-if="detail.status !== 'DRAFT'" class="inline-hint">当前状态不允许新增版本。</p>
            <template v-else>
              <el-input
                v-model="versionForm.content"
                type="textarea"
                :rows="8"
                placeholder="填写该版本的完整正文，保存后生成新版本"
              />
              <el-input
                v-model="versionForm.versionNote"
                maxlength="500"
                show-word-limit
                placeholder="版本说明（可选），如：补充来料抽样比例"
                class="version-note-input"
              />
              <p v-if="versionError" class="inline-error">{{ versionError }}</p>
              <div class="version-actions">
                <el-button type="primary" :loading="savingVersion" @click="submitVersion">保存新版本</el-button>
              </div>
            </template>
          </section>
        </template>
      </div>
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
import {
  createKnowledgeDocumentApi,
  createKnowledgeVersionApi,
  getKnowledgeDocumentApi,
  getKnowledgeDocumentsApi,
  getKnowledgeVersionsApi,
  getOaProjectOptionsApi,
  type KnowledgeDocument,
  type KnowledgeDocumentQuery,
  type KnowledgeVersion,
  type KnowledgeVersionQuery,
  type OaProjectOption
} from '@/api/oa-knowledge'

const query = reactive<KnowledgeDocumentQuery>({ pageIndex: 1, pageSize: 20 })

const documents = ref<KnowledgeDocument[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
let documentsTicket = 0

const projectOptions = ref<OaProjectOption[]>([])
const projectError = ref(false)
let projectTicket = 0

const createVisible = ref(false)
const creating = ref(false)
const createFormRef = ref<FormInstance>()
const createForm = reactive({
  title: '',
  projectId: undefined as string | undefined
})
const createRules: FormRules = {
  title: [{ required: true, whitespace: true, message: '请输入文档标题', trigger: 'blur' }]
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailFailed = ref(false)
const detailNotFound = ref(false)
const detail = ref<KnowledgeDocument | null>(null)
const currentDetailId = ref('')
let detailTicket = 0

const versions = ref<KnowledgeVersion[]>([])
const versionTotal = ref(0)
const versionsLoading = ref(false)
const versionsError = ref(false)
const versionQuery = reactive<KnowledgeVersionQuery>({ pageIndex: 1, pageSize: 10 })
let versionsTicket = 0

const savingVersion = ref(false)
const versionError = ref('')
const versionForm = reactive({ content: '', versionNote: '' })

function formatDateTime(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function shortChecksum(value?: string | null) {
  if (!value) return '—'
  return value.length > 12 ? `${value.slice(0, 12)}…` : value
}

function statusText(status?: string | null) {
  if (!status) return '未知状态'
  return status === 'DRAFT' ? '草稿' : status
}

function visibilityText(visibility?: string | null) {
  if (!visibility) return '—'
  return visibility === 'TEAM' ? '团队可见' : visibility
}

function projectLabel(projectId?: string | null) {
  if (!projectId) return '全组织'
  const matched = projectOptions.value.find(item => item.id === projectId)
  return matched ? `${matched.code} ${matched.name}` : '项目（不在当前候选内）'
}

async function loadProjectOptions() {
  const ticket = ++projectTicket
  projectError.value = false
  try {
    const result = await getOaProjectOptionsApi()
    if (ticket !== projectTicket) return
    projectOptions.value = result.items
  } catch {
    if (ticket !== projectTicket) return
    projectOptions.value = []
    projectError.value = true
  }
}

function searchDocuments() {
  query.pageIndex = 1
  loadDocuments()
}

async function loadDocuments() {
  const ticket = ++documentsTicket
  const projectId = query.projectId
  const status = query.status
  loading.value = true
  loadError.value = false
  try {
    const result = await getKnowledgeDocumentsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword?.trim() || undefined,
      projectId: projectId || undefined,
      status: status || undefined
    })
    if (ticket !== documentsTicket) return
    documents.value = result.items
    total.value = result.totalCount
  } catch {
    if (ticket !== documentsTicket) return
    documents.value = []
    total.value = 0
    loadError.value = true
  } finally {
    if (ticket === documentsTicket) loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadDocuments()
}

function openCreateForm() {
  createForm.title = ''
  createForm.projectId = undefined
  createVisible.value = true
}

async function submitCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false)
  if (!valid) return
  creating.value = true
  try {
    const id = await createKnowledgeDocumentApi({
      title: createForm.title.trim(),
      visibility: 'TEAM',
      projectId: createForm.projectId || null
    })
    ElMessage.success('文档已创建，可继续添加第一个版本')
    createVisible.value = false
    await loadDocuments()
    await openDetail(id)
  } finally {
    creating.value = false
  }
}

async function openDetail(id: string) {
  detailVisible.value = true
  detail.value = null
  versionForm.content = ''
  versionForm.versionNote = ''
  versionError.value = ''
  versionQuery.pageIndex = 1
  await Promise.all([loadDetail(id), loadVersions(id)])
}

function reloadDetail() {
  if (currentDetailId.value) loadDetail(currentDetailId.value)
}

async function loadDetail(id: string) {
  const ticket = ++detailTicket
  currentDetailId.value = id
  detailLoading.value = true
  detailFailed.value = false
  detailNotFound.value = false
  try {
    const result = await getKnowledgeDocumentApi(id)
    if (ticket !== detailTicket) return
    detail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    detail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    } else {
      detailFailed.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

async function loadVersions(documentId?: string) {
  const targetId = documentId || detail.value?.id
  if (!targetId) return
  const ticket = ++versionsTicket
  versionsLoading.value = true
  versionsError.value = false
  try {
    const result = await getKnowledgeVersionsApi(targetId, {
      pageIndex: versionQuery.pageIndex,
      pageSize: versionQuery.pageSize
    })
    if (ticket !== versionsTicket) return
    versions.value = result.items
    versionTotal.value = result.totalCount
  } catch {
    if (ticket !== versionsTicket) return
    versions.value = []
    versionTotal.value = 0
    versionsError.value = true
  } finally {
    if (ticket === versionsTicket) versionsLoading.value = false
  }
}

function handleVersionPageChange(page: { pageIndex: number; pageSize: number }) {
  versionQuery.pageIndex = page.pageIndex
  versionQuery.pageSize = page.pageSize
  loadVersions()
}

function resetDetail() {
  detailTicket += 1
  versionsTicket += 1
  currentDetailId.value = ''
  detail.value = null
  detailFailed.value = false
  detailNotFound.value = false
  versions.value = []
  versionTotal.value = 0
  versionsError.value = false
  versionError.value = ''
  detailLoading.value = false
  versionsLoading.value = false
}

async function submitVersion() {
  const current = detail.value
  if (!current) return
  if (!versionForm.content.trim()) {
    versionError.value = '请填写版本正文后再保存'
    return
  }
  const documentId = current.id
  const expectedRevision = current.revision
  savingVersion.value = true
  versionError.value = ''
  try {
    await createKnowledgeVersionApi(documentId, {
      expectedRevision,
      content: versionForm.content,
      versionNote: versionForm.versionNote.trim() || null
    })
    ElMessage.success('已保存新版本')
    versionForm.content = ''
    versionForm.versionNote = ''
    versionQuery.pageIndex = 1
    await Promise.all([loadDetail(documentId), loadVersions(documentId), loadDocuments()])
  } catch {
    // 修订冲突时服务端已给出原因，这里同步刷新详情把最新修订号带回来，避免用户拿着旧号反复提交
    versionError.value = '版本未保存，请核对下方最新修订号后重新提交'
    await loadDetail(documentId)
  } finally {
    savingVersion.value = false
  }
}

onMounted(() => {
  loadProjectOptions()
  loadDocuments()
})
</script>

<style scoped>
.inline-hint {
  margin: 4px 0 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.inline-error {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--el-color-danger);
}

.field-hint {
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.detail-body {
  min-height: 200px;
}

.detail-section {
  margin-top: 20px;
}

.section-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.version-meta {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.version-checksum {
  margin-left: 8px;
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.version-content {
  margin: 0;
  padding: 12px;
  max-height: 320px;
  overflow: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  background: var(--el-fill-color-lighter);
  font-family: var(--el-font-family-mono, monospace);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.version-content--inline {
  margin: 8px 12px;
  max-height: 240px;
}

.version-note-input {
  margin-top: 10px;
}

.version-actions {
  margin-top: 12px;
  text-align: right;
}
</style>
