<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>公告管理</h2>
        <p>面向全员、部门或指定用户的公告下发</p>
      </div>
      <el-button type="primary" @click="openCreate">新建公告</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="标题关键字" clearable style="width: 200px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option label="草稿" :value="0" />
        <el-option label="已发布" :value="1" />
        <el-option label="已下线" :value="2" />
      </el-select>
      <el-select v-model="query.noticeType" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in noticeTypes" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="title" label="标题" min-width="220" show-overflow-tooltip />
      <el-table-column label="类型" width="100">
        <template #default="{ row }">{{ noticeTypes[row.noticeType] || row.noticeType }}</template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="statusMeta(row.status).tag" size="small">{{ statusMeta(row.status).text }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="置顶" width="70" align="center">
        <template #default="{ row }">{{ row.isTop ? '是' : '—' }}</template>
      </el-table-column>
      <el-table-column label="发布时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.publishAt) }}</template>
      </el-table-column>
      <el-table-column label="失效时间" width="110">
        <template #default="{ row }">{{ fmtDate(row.expireAt) }}</template>
      </el-table-column>
      <el-table-column prop="readCount" label="阅读" width="80" align="right" />
      <el-table-column label="创建时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status !== 1" link type="primary" @click="openEdit(row as OaNotice)">编辑</el-button>
          <el-button v-if="row.status === 0" link type="warning" @click="publish(row as OaNotice)">发布</el-button>
          <el-button v-if="row.status === 1" link type="info" @click="offline(row as OaNotice)">下线</el-button>
          <el-button v-if="row.status !== 1" link type="danger" @click="remove(row as OaNotice)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无公告" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑公告' : '新建公告'" width="760px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="标题" prop="title">
          <el-input v-model="form.title" maxlength="200" show-word-limit />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="类型">
              <el-select v-model="form.noticeType" style="width: 100%">
                <el-option v-for="(text, key) in noticeTypes" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="失效时间">
              <el-date-picker v-model="form.expireAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="置顶">
              <el-switch v-model="form.isTop" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="内容" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="6" />
        </el-form-item>
        <el-form-item label="可见范围">
          <div class="targets-editor">
            <el-row v-for="(target, index) in form.targets" :key="index" :gutter="8" class="target-row">
              <el-col :span="8">
                <el-select v-model="target.targetType" @change="target.targetId = null">
                  <el-option label="全员" value="ALL" />
                  <el-option label="指定部门" value="DEPARTMENT" />
                  <el-option label="指定用户" value="USER" />
                </el-select>
              </el-col>
              <el-col :span="14">
                <el-select v-if="target.targetType === 'DEPARTMENT'" v-model="target.targetId" filterable placeholder="选择部门" style="width: 100%">
                  <el-option v-for="item in departments" :key="item.id" :label="item.name" :value="item.id" />
                </el-select>
                <el-select v-else-if="target.targetType === 'USER'" v-model="target.targetId" filterable remote :remote-method="searchUsers" :loading="userSearching"
                  placeholder="输入账号或姓名搜索" style="width: 100%">
                  <el-option v-for="item in userOptions" :key="item.id" :label="`${item.name || item.account}（${item.account}）`" :value="item.id" />
                </el-select>
                <span v-else class="target-hint">不限定具体对象</span>
              </el-col>
              <el-col :span="2">
                <el-button link type="danger" @click="form.targets.splice(index, 1)">删</el-button>
              </el-col>
            </el-row>
            <el-button size="small" @click="addTarget">加一条范围</el-button>
            <p class="target-hint">包含「全员」时忽略其他范围；不填任何范围则仅存草稿内容不可下发。</p>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getNoticesApi, getNoticeApi, saveNoticeApi, publishNoticeApi, offlineNoticeApi, deleteNoticeApi,
  type OaNotice, type OaNoticeQuery, type SaveOaNoticeInput, type NoticeTargetInput
} from '@/api/oa'
import { getUsersApi, type UserListItem } from '@/api/system'
import { getDepartmentsApi, type DepartmentItem } from '@/api/internalOrg'
import { useAuthStore } from '@/stores/auth'
import { fmtDate, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const noticeTypes: Record<string, string> = {
  GENERAL: '综合', POLICY: '制度', ACTIVITY: '活动', URGENT: '紧急'
}

function statusMeta(status: number): { text: string; tag: 'info' | 'success' | 'warning' } {
  if (status === 1) return { text: '已发布', tag: 'success' }
  if (status === 2) return { text: '已下线', tag: 'info' }
  return { text: '草稿', tag: 'warning' }
}

const query = reactive<OaNoticeQuery>({ pageIndex: 1, pageSize: 20, keyword: '', status: null, noticeType: '' })
const items = ref<OaNotice[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()

const departments = ref<DepartmentItem[]>([])
const userOptions = ref<UserListItem[]>([])
const userSearching = ref(false)

const form = reactive<SaveOaNoticeInput>(emptyForm())

function emptyForm(): SaveOaNoticeInput {
  return { id: null, title: '', content: '', noticeType: 'GENERAL', isTop: false, expireAt: null, targets: [] }
}

const rules: FormRules = {
  title: [{ required: true, message: '请填写公告标题', trigger: 'blur' }],
  content: [{ required: true, message: '请填写公告内容', trigger: 'blur' }]
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getNoticesApi({ ...query, keyword: query.keyword?.trim() || undefined })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadData() }
function resetQuery() {
  query.keyword = ''
  query.status = null
  query.noticeType = ''
  search()
}

function addTarget() {
  form.targets.push({ targetType: 'ALL', targetId: null })
}

async function searchUsers(keyword: string) {
  if (!keyword) return
  userSearching.value = true
  try {
    const result = await getUsersApi({ pageIndex: 1, pageSize: 20, keyword })
    userOptions.value = result.items
  } finally {
    userSearching.value = false
  }
}

function openCreate() {
  Object.assign(form, emptyForm(), { targets: [{ targetType: 'ALL' as const, targetId: null }] })
  dialogVisible.value = true
}

async function openEdit(row: OaNotice) {
  try {
    const detail = await getNoticeApi(row.id)
    Object.assign(form, emptyForm(), {
      id: detail.id,
      title: detail.title,
      content: detail.content,
      noticeType: detail.noticeType,
      isTop: detail.isTop,
      expireAt: detail.expireAt,
      targets: detail.targets.map(target => ({ targetType: target.targetType, targetId: target.targetId }))
    })
    dialogVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveNoticeApi({
      ...form,
      title: form.title.trim(),
      content: form.content.trim(),
      expireAt: form.expireAt || null
    })
    dialogVisible.value = false
    ElMessage.success('公告已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function publish(row: OaNotice) {
  try {
    await ElMessageBox.confirm(`确认发布公告「${row.title}」？`, '发布', { type: 'warning' })
  } catch { return }
  await publishNoticeApi(row.id)
  ElMessage.success('公告已发布')
  await loadData()
}

async function offline(row: OaNotice) {
  try {
    await ElMessageBox.confirm(`确认下线公告「${row.title}」？下线后员工端不再展示。`, '下线', { type: 'warning' })
  } catch { return }
  await offlineNoticeApi(row.id)
  ElMessage.success('公告已下线')
  await loadData()
}

async function remove(row: OaNotice) {
  try {
    await ElMessageBox.confirm(`确认删除公告「${row.title}」？删除后不可恢复。`, '删除', { type: 'warning' })
  } catch { return }
  await deleteNoticeApi(row.id)
  ElMessage.success('公告已删除')
  await loadData()
}

onMounted(async () => {
  const orgId = useAuthStore().currentOrg?.orgId
  if (orgId) {
    getDepartmentsApi(orgId).then(list => { departments.value = list }).catch(() => {})
  }
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.targets-editor { width: 100%; }
.target-row { margin-bottom: 8px; }
.target-hint { font-size: 12px; color: var(--el-text-color-secondary); }
</style>
