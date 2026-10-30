<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2>会议室与会议调度</h2>
        <p>维护会议室档案信息及全校/全企业会议预约调度治理</p>
      </div>
      <div class="header-actions" v-if="activeTab === 'rooms'">
        <el-button type="primary" @click="openCreate">新增会议室</el-button>
      </div>
    </header>

    <el-tabs v-model="activeTab" class="page-tabs" @tab-change="onTabChange">
      <el-tab-pane label="会议室档案" name="rooms">
        <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
          <GridColumnSetting grid-key="oa-meeting-room-index" :columns="columns" @change="columns = $event" />
        </div>
        <el-table v-loading="loading" :data="items" border>
          <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="160" />
          <el-table-column v-if="isColVisible('location')" prop="location" label="位置" min-width="180" show-overflow-tooltip />
          <el-table-column v-if="isColVisible('capacity')" prop="capacity" label="容纳人数" width="100" align="right" />
          <el-table-column v-if="isColVisible('equipment')" prop="equipment" label="设备" min-width="180" show-overflow-tooltip />
          <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序" width="80" align="center" />
          <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="130" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row as OaMeetingRoom)">编辑</el-button>
              <el-button link type="danger" @click="remove(row as OaMeetingRoom)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="loadError" @retry="loadData" />
            <EmptyState v-else description="暂无会议室档案" />
          </template>
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="会议治理调度" name="meetings">
        <el-card shadow="never" class="filter-card">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="meetingQuery.keyword" placeholder="会议主题" clearable style="width: 180px" @keyup.enter="loadMeetings" />
            </el-form-item>
            <el-form-item label="会议室">
              <el-select v-model="meetingQuery.roomId" clearable placeholder="全部会议室" style="width: 180px">
                <el-option v-for="room in items" :key="room.id" :label="room.name" :value="room.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="meetingQuery.status" clearable placeholder="全部" style="width: 120px">
                <el-option v-for="(item, key) in OA_MEETING_STATUS_MAP" :key="key" :label="item.text" :value="Number(key)" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadMeetings">查询</el-button>
              <el-button @click="resetMeetingQuery">重置</el-button>
            </el-form-item>
          </el-form>

          <el-table v-loading="meetingLoading" :data="meetingItems" border>
            <el-table-column prop="title" label="会议主题" min-width="180" show-overflow-tooltip />
            <el-table-column prop="roomName" label="会议室" min-width="140">
              <template #default="{ row }">{{ (row as OaMeetingAdminRow).roomName || '未指定' }}</template>
            </el-table-column>
            <el-table-column prop="organizerName" label="发起人" width="120">
              <template #default="{ row }">{{ (row as OaMeetingAdminRow).organizerName || '—' }}</template>
            </el-table-column>
            <el-table-column prop="startAt" label="开始时间" width="170">
              <template #default="{ row }">{{ fmtDate((row as OaMeetingAdminRow).startAt) }}</template>
            </el-table-column>
            <el-table-column prop="endAt" label="结束时间" width="170">
              <template #default="{ row }">{{ fmtDate((row as OaMeetingAdminRow).endAt) }}</template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="100" align="center">
              <template #default="{ row }">
                <el-tag :type="OA_MEETING_STATUS_MAP[(row as OaMeetingAdminRow).status]?.tag ?? 'info'" size="small">
                  {{ OA_MEETING_STATUS_MAP[(row as OaMeetingAdminRow).status]?.text ?? (row as OaMeetingAdminRow).status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openMeetingDetail(row as OaMeetingAdminRow)">详情</el-button>
                <el-button link type="info" @click="openMeetingActions(row as OaMeetingAdminRow)">记录</el-button>
                <el-button
                  v-if="(row as OaMeetingAdminRow).status === OA_MEETING_STATUSES.scheduled"
                  link
                  type="danger"
                  @click="openCancelMeeting(row as OaMeetingAdminRow)"
                >取消</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <EmptyState description="暂无会议预约记录" />
            </template>
          </el-table>

          <PaginationBar
            :page-index="meetingQuery.pageIndex ?? 1"
            :page-size="meetingQuery.pageSize ?? 20"
            :total="meetingTotal"
            @change="handleMeetingPageChange"
            @refresh="loadMeetings"
          />
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 会议室新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑会议室' : '新增会议室'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="位置" prop="location">
          <el-input v-model="form.location" maxlength="200" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="容纳人数" prop="capacity">
              <el-input-number v-model="form.capacity" :min="1" :max="10000" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序">
              <el-input-number v-model="form.sort" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="设备">
          <el-input v-model="form.equipment" maxlength="1000" placeholder="如：投屏、视频会议、白板" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="1000" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 会议详情抽屉 -->
    <el-drawer v-model="detailVisible" title="会议详情" size="520px" destroy-on-close>
      <div v-if="meetingDetail" class="meeting-detail">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="会议主题">{{ meetingDetail.title }}</el-descriptions-item>
          <el-descriptions-item label="会议室">{{ meetingDetail.roomName || '未指定' }}</el-descriptions-item>
          <el-descriptions-item label="发起人">{{ meetingDetail.organizerName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="开始时间">{{ fmtDate(meetingDetail.startAt) }}</el-descriptions-item>
          <el-descriptions-item label="结束时间">{{ fmtDate(meetingDetail.endAt) }}</el-descriptions-item>
          <el-descriptions-item label="当前状态">
            <el-tag :type="OA_MEETING_STATUS_MAP[meetingDetail.status]?.tag ?? 'info'" size="small">
              {{ OA_MEETING_STATUS_MAP[meetingDetail.status]?.text ?? meetingDetail.status }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="参会人员">
            <span v-if="meetingDetail.memberNames?.length">
              {{ meetingDetail.memberNames.filter(Boolean).join('、') }}
            </span>
            <span v-else class="text-muted">无固定名单</span>
          </el-descriptions-item>
          <el-descriptions-item label="会议说明">
            {{ meetingDetail.description || '无说明' }}
          </el-descriptions-item>
          <el-descriptions-item label="会议纪要">
            {{ meetingDetail.minutes || '暂未录入纪要' }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>

    <!-- 处置记录弹窗 -->
    <el-dialog v-model="actionsVisible" title="会议处置记录" width="560px" destroy-on-close>
      <div v-loading="actionsLoading">
        <el-timeline v-if="meetingActions.length">
          <el-timeline-item
            v-for="(action, index) in meetingActions"
            :key="index"
            :timestamp="fmtDate(action.occurredAt)"
            placement="top"
          >
            <div class="action-item">
              <span class="operator">操作人：{{ action.operatorName || '系统管理员' }}</span>
              <p class="reason">原因：{{ action.reason }}</p>
            </div>
          </el-timeline-item>
        </el-timeline>
        <EmptyState v-else description="暂无处置记录" />
      </div>
    </el-dialog>

    <!-- 强制取消会议确认弹窗 -->
    <el-dialog v-model="cancelVisible" title="强制取消会议" width="460px" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="会议主题">
          <span>{{ cancelingMeeting?.title }}</span>
        </el-form-item>
        <el-form-item label="取消原因" required>
          <el-input
            v-model="cancelReason"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="请输入取消原因（将通知所有参会人）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="cancelVisible = false">取消</el-button>
        <el-button type="danger" :loading="cancelSubmitting" @click="submitCancelMeeting">确认取消</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getMeetingRoomsApi, saveMeetingRoomApi, deleteMeetingRoomApi,
  type OaMeetingRoom, type SaveOaMeetingRoomInput
} from '@/api/oa'
import {
  getOaMeetingsAdminApi, getOaMeetingAdminApi, cancelOaMeetingAdminApi, getOaMeetingActionsAdminApi,
  newCommandId, OA_MEETING_STATUSES, OA_MEETING_STATUS_MAP,
  type OaMeetingAdminQuery, type OaMeetingAdminRow, type OaMeetingActionRow
} from '@/api/oa-admin'

const activeTab = ref('rooms')

// ---------------- 会议室管理 ----------------
const items = ref<OaMeetingRoom[]>([])
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()

const form = reactive<SaveOaMeetingRoomInput>(emptyForm())

function emptyForm(): SaveOaMeetingRoomInput {
  return { id: null, name: '', location: '', capacity: 8, equipment: null, description: null, enabled: true, sort: 0 }
}

const rules: FormRules = {
  name: [{ required: true, message: '请填写会议室名称', trigger: 'blur' }],
  location: [{ required: true, message: '请填写会议室位置', trigger: 'blur' }],
  capacity: [{ required: true, message: '请填写容纳人数', trigger: 'change' }]
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    items.value = await getMeetingRoomsApi()
  } catch {
    loadError.value = true
    items.value = []
  } finally {
    loading.value = false
  }
}

function openCreate() {
  Object.assign(form, emptyForm())
  dialogVisible.value = true
}

function openEdit(row: OaMeetingRoom) {
  Object.assign(form, emptyForm(), row)
  dialogVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveMeetingRoomApi(form)
    dialogVisible.value = false
    ElMessage.success('会议室已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: OaMeetingRoom) {
  try {
    await ElMessageBox.confirm(`确认删除会议室「${row.name}」？`, '删除', { type: 'warning' })
  } catch { return }
  await deleteMeetingRoomApi(row.id)
  ElMessage.success('会议室已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '名称', visible: true },
  { prop: 'location', label: '位置', visible: true },
  { prop: 'capacity', label: '容纳人数', visible: true },
  { prop: 'equipment', label: '设备', visible: true },
  { prop: 'sort', label: '排序', visible: true },
  { prop: '状态', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

// ---------------- 会议治理调度 ----------------
const meetingItems = ref<OaMeetingAdminRow[]>([])
const meetingLoading = ref(false)
const meetingTotal = ref(0)
const meetingQuery = reactive<OaMeetingAdminQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  status: undefined,
  roomId: undefined
})

const detailVisible = ref(false)
const meetingDetail = ref<OaMeetingAdminRow | null>(null)

const actionsVisible = ref(false)
const actionsLoading = ref(false)
const meetingActions = ref<OaMeetingActionRow[]>([])

const cancelVisible = ref(false)
const cancelingMeeting = ref<OaMeetingAdminRow | null>(null)
const cancelReason = ref('')
const cancelSubmitting = ref(false)

function fmtDate(val?: string | null): string {
  if (!val) return '—'
  const d = new Date(val)
  return isNaN(d.getTime()) ? val : d.toLocaleString('zh-CN', { hour12: false })
}

async function loadMeetings() {
  meetingLoading.value = true
  try {
    const res = await getOaMeetingsAdminApi(meetingQuery)
    meetingItems.value = res.items
    meetingTotal.value = res.totalCount
  } finally {
    meetingLoading.value = false
  }
}

function handleMeetingPageChange(page: { pageIndex: number; pageSize: number }) {
  meetingQuery.pageIndex = page.pageIndex
  meetingQuery.pageSize = page.pageSize
  loadMeetings()
}

function resetMeetingQuery() {
  meetingQuery.keyword = ''
  meetingQuery.status = undefined
  meetingQuery.roomId = undefined
  meetingQuery.pageIndex = 1
  loadMeetings()
}

async function openMeetingDetail(row: OaMeetingAdminRow) {
  try {
    const detail = await getOaMeetingAdminApi(row.id)
    meetingDetail.value = detail
  } catch {
    meetingDetail.value = row
  }
  detailVisible.value = true
}

async function openMeetingActions(row: OaMeetingAdminRow) {
  actionsVisible.value = true
  actionsLoading.value = true
  try {
    meetingActions.value = await getOaMeetingActionsAdminApi(row.id)
  } catch {
    meetingActions.value = []
  } finally {
    actionsLoading.value = false
  }
}

function openCancelMeeting(row: OaMeetingAdminRow) {
  cancelingMeeting.value = row
  cancelReason.value = ''
  cancelVisible.value = true
}

async function submitCancelMeeting() {
  if (!cancelingMeeting.value) return
  const reason = cancelReason.value.trim()
  if (!reason) {
    ElMessage.warning('请输入取消原因')
    return
  }
  cancelSubmitting.value = true
  try {
    await cancelOaMeetingAdminApi(cancelingMeeting.value.id, {
      commandId: newCommandId(),
      expectedRevision: cancelingMeeting.value.revision,
      reason
    })
    ElMessage.success('会议已取消')
    cancelVisible.value = false
    await loadMeetings()
  } finally {
    cancelSubmitting.value = false
  }
}

function onTabChange(tabName: string | number) {
  if (tabName === 'meetings' && meetingItems.value.length === 0) {
    loadMeetings()
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.page-tabs {
  margin-top: 12px;
}
.filter-card {
  margin-bottom: 12px;
}
.meeting-detail {
  padding: 8px;
}
.text-muted {
  color: #909399;
}
.action-item {
  .operator {
    font-weight: 500;
  }
  .reason {
    margin: 4px 0 0;
    color: #606266;
    font-size: 13px;
  }
}
</style>
