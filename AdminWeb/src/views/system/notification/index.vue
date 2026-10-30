<template>
  <div class="notification-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">系统通知中心</h2>
        <p class="page-desc">面向用户推送站内通知，并查看历史通知发送记录</p>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="notification-tabs">
      <!-- Tab 1: 发送系统通知 -->
      <el-tab-pane label="发送系统通知" name="send">
        <el-row :gutter="16">
          <el-col :xs="24" :lg="14">
            <div class="panel-card">
              <div class="table-header">
                <div class="left-actions">
                  <div class="table-title-group">
                    <span class="table-title">新建系统通知</span>
                    <span class="table-desc">面向用户推送站内通知；用户 ID 留空时向全体启用用户广播</span>
                  </div>
                </div>
              </div>

              <el-form
                ref="formRef"
                :model="form"
                :rules="rules"
                label-width="90px"
                label-position="right"
              >
                <el-form-item label="接收用户" prop="userId">
                  <el-input
                    v-model="form.userId"
                    placeholder="留空则广播给全体启用用户，可填入指定用户 ID"
                    clearable
                    maxlength="64"
                  />
                  <div class="field-tip">填入用户 ID 时仅推送给该用户；留空表示全量广播。</div>
                </el-form-item>
                <el-form-item label="通知标题" prop="title">
                  <el-input
                    v-model="form.title"
                    placeholder="请输入通知标题"
                    maxlength="100"
                    show-word-limit
                    clearable
                  />
                </el-form-item>
                <el-form-item label="通知内容" prop="content">
                  <el-input
                    v-model="form.content"
                    type="textarea"
                    :rows="6"
                    maxlength="1000"
                    show-word-limit
                    placeholder="请输入通知正文内容"
                  />
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" :loading="submitting" :icon="Promotion" @click="handleSubmit">
                    发送通知
                  </el-button>
                  <el-button :icon="Refresh" @click="handleReset">清空</el-button>
                </el-form-item>
              </el-form>

              <el-alert
                v-if="lastResult"
                :title="lastResult"
                type="success"
                :closable="false"
                show-icon
                class="result-alert"
              />
            </div>
          </el-col>

          <!-- 通知类型参考 -->
          <el-col :xs="24" :lg="10">
            <div class="panel-card">
              <div class="table-header">
                <div class="left-actions">
                  <div class="table-title-group">
                    <span class="table-title">通知类型参考</span>
                    <span class="table-desc">sys_notification.type 取值，业务消息由各模块自动产生</span>
                  </div>
                </div>
              </div>
              <el-table :data="notificationTypes" border size="small" style="width: 100%">
                <el-table-column prop="code" label="类型" width="140">
                  <template #default="{ row }">
                    <el-tag size="small" :type="row.tag">{{ row.code }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="desc" label="说明" min-width="180" />
              </el-table>
            </div>
          </el-col>
        </el-row>
      </el-tab-pane>

      <!-- Tab 2: 通知发送流水与审计 -->
      <el-tab-pane label="通知历史流水" name="history">
        <div class="panel-card">
          <!-- 筛选栏 -->
          <el-form :inline="true" :model="queryParam" class="filter-form">
            <el-form-item label="关键词">
              <el-input
                v-model="queryParam.keyword"
                placeholder="标题 / 内容"
                clearable
                style="width: 180px"
                @keyup.enter="handleSearchHistory"
              />
            </el-form-item>
            <el-form-item label="用户 ID">
              <el-input
                v-model="queryParam.userId"
                placeholder="接收人 ID"
                clearable
                style="width: 180px"
                @keyup.enter="handleSearchHistory"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="handleSearchHistory">查询</el-button>
              <el-button :icon="Refresh" @click="handleResetHistory">重置</el-button>
            </el-form-item>
          </el-form>

          <!-- 数据表格 -->
          <el-table v-loading="loadingHistory" :data="historyList" border stripe style="width: 100%">
            <el-table-column label="接收人" width="160">
              <template #default="{ row }">
                <span>{{ row.userName || (row.isBroadcast ? '全体广播' : '未知用户') }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="title" label="通知标题" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">
                <strong>{{ row.title }}</strong>
              </template>
            </el-table-column>
            <el-table-column prop="content" label="通知内容" min-width="260" show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.content || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="阅读状态" width="120" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.isBroadcast" size="small" type="primary" effect="plain">广播</el-tag>
                <el-tag v-else size="small" :type="row.isRead ? 'success' : 'info'" effect="plain">
                  {{ row.isRead ? '已读' : '未读' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="readAt" label="阅读时间" width="160" align="center">
              <template #default="{ row }">
                <span>{{ row.isBroadcast ? '-' : (row.readAt || '-') }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="createdAt" label="发送时间" width="160" align="center" />
            <el-table-column label="操作" width="90" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="handleViewDetail(row as any)">
                  详情
                </el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="loadErrorHistory" @retry="loadHistory" />
              <EmptyState v-else description="暂无系统通知记录" />
            </template>
          </el-table>

          <!-- 分页栏 -->
          <div class="pagination-wrapper">
            <PaginationBar
              :page-index="queryParam.pageIndex ?? 1"
              :page-size="queryParam.pageSize ?? 20"
              :total="totalHistory"
              @change="handleHistoryPageChange"
              @refresh="loadHistory"
            />
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="通知明细快照" width="500px">
      <el-descriptions v-if="currentNotification" :column="1" border size="default">
        <el-descriptions-item label="接收用户">
          <template v-if="currentNotification.isBroadcast">{{ currentNotification.userName }}</template>
          <template v-else>{{ currentNotification.userName }} (<code>{{ currentNotification.userId }}</code>)</template>
        </el-descriptions-item>
        <el-descriptions-item label="通知标题">
          {{ currentNotification.title }}
        </el-descriptions-item>
        <el-descriptions-item label="正文内容">
          <div class="detail-content-text">{{ currentNotification.content || '无正文' }}</div>
        </el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag v-if="currentNotification.isBroadcast" size="small" type="primary">广播</el-tag>
          <el-tag v-else size="small" :type="currentNotification.isRead ? 'success' : 'info'">
            {{ currentNotification.isRead ? '已读' : '未读' }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="阅读时间">
          {{ currentNotification.isBroadcast ? '-' : (currentNotification.readAt || '-') }}
        </el-descriptions-item>
        <el-descriptions-item label="发送时间">
          {{ currentNotification.createdAt }}
        </el-descriptions-item>
      </el-descriptions>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, watch } from 'vue'
import { Promotion, Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  sendSystemNotificationApi,
  getAdminNotificationsApi,
  type SendNotificationInput,
  type AdminNotificationItem,
  type AdminNotificationQuery
} from '@/api/notification'

const activeTab = ref<'send' | 'history'>('send')

// 发送表单
const formRef = ref<FormInstance>()
const submitting = ref(false)
const lastResult = ref('')

const form = reactive<SendNotificationInput>({
  userId: '',
  title: '',
  content: ''
})

const rules: FormRules = {
  title: [{ required: true, message: '请输入通知标题', trigger: 'blur' }],
  content: [{ required: true, message: '请输入通知内容', trigger: 'blur' }]
}

const notificationTypes: Array<{
  code: string
  desc: string
  tag: 'primary' | 'success' | 'warning' | 'info' | 'danger'
}> = [
  { code: 'system', desc: '系统公告 / 运营通知，管理员主动推送', tag: 'danger' },
  { code: 'comment', desc: '评论、回复等互动行为触发的提醒', tag: 'primary' },
  { code: 'reply', desc: '帖子或动态被回复时推送给作者', tag: 'success' },
  { code: 'like', desc: '内容被点赞时推送给作者', tag: 'warning' },
  { code: 'follow', desc: '被其他用户关注时推送', tag: 'info' },
  { code: 'friend-request', desc: '好友申请相关通知', tag: 'primary' }
]

// 历史流水
const loadingHistory = ref(false)
const loadErrorHistory = ref(false)
const historyList = ref<AdminNotificationItem[]>([])
const totalHistory = ref(0)
const detailVisible = ref(false)
const currentNotification = ref<AdminNotificationItem | null>(null)

const queryParam = reactive<AdminNotificationQuery>({
  keyword: '',
  userId: '',
  pageIndex: 1,
  pageSize: 20
})

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()

  const scope = form.userId ? `用户 ${form.userId}` : '全体启用用户'
  try {
    await ElMessageBox.confirm(`确认向「${scope}」发送该通知？`, '发送确认', {
      type: 'warning',
      confirmButtonText: '确认发送',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }

  submitting.value = true
  try {
    const receiverCount = await sendSystemNotificationApi({
      userId: form.userId ? form.userId : null,
      title: form.title,
      content: form.content ? form.content : null
    })
    lastResult.value = `通知已发送，实际接收用户数：${receiverCount}`
    ElMessage.success('系统通知发送成功')
    form.title = ''
    form.content = ''
  } finally {
    submitting.value = false
  }
}

function handleReset() {
  form.userId = ''
  form.title = ''
  form.content = ''
  lastResult.value = ''
  formRef.value?.clearValidate()
}

function handleHistoryPageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadHistory()
}

async function loadHistory() {
  loadingHistory.value = true
  loadErrorHistory.value = false
  try {
    const res = await getAdminNotificationsApi({
      keyword: queryParam.keyword || undefined,
      userId: queryParam.userId || undefined,
      pageIndex: queryParam.pageIndex,
      pageSize: queryParam.pageSize
    })
    historyList.value = res.items
    totalHistory.value = res.totalCount
  } catch {
    loadErrorHistory.value = true
  } finally {
    loadingHistory.value = false
  }
}

function handleSearchHistory() {
  queryParam.pageIndex = 1
  loadHistory()
}

function handleResetHistory() {
  queryParam.keyword = ''
  queryParam.userId = ''
  queryParam.pageIndex = 1
  loadHistory()
}

function handleViewDetail(row: AdminNotificationItem) {
  currentNotification.value = row
  detailVisible.value = true
}

watch(activeTab, val => {
  if (val === 'history' && historyList.value.length === 0) {
    loadHistory()
  }
})
</script>

<style scoped>
.notification-tabs {
  background: var(--el-bg-color);
  padding: 16px;
  border-radius: var(--pems-radius);
  border: 1px solid var(--el-border-color-light);
}

.panel-card {
  background: var(--el-bg-color);
  padding: 4px;
}

.field-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}

.result-alert {
  margin-top: 12px;
}

.filter-form {
  margin-bottom: 16px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.detail-content-text {
  white-space: pre-wrap;
  word-break: break-all;
  line-height: 1.6;
}
</style>
