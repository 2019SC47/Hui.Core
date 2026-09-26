<template>
  <div class="notification-container">
    <el-row :gutter="16">
      <!-- 发送表单 -->
      <el-col :xs="24" :lg="14">
        <div class="panel-card">
          <div class="table-toolbar">
            <div class="toolbar-title">
              <span class="main-title">发送系统通知</span>
              <span class="sub-title">面向用户推送站内通知；用户 ID 留空时向全体启用用户广播</span>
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
          <div class="table-toolbar">
            <div class="toolbar-title">
              <span class="main-title">通知类型参考</span>
              <span class="sub-title">sys_notification.type 取值，业务消息由各模块自动产生</span>
            </div>
          </div>
          <el-table :data="notificationTypes" border size="small" style="width: 100%">
            <el-table-column prop="code" label="类型" width="150">
              <template #default="{ row }">
                <el-tag size="small" :type="row.tag">{{ row.code }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="desc" label="说明" min-width="180" />
          </el-table>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { Promotion, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { sendSystemNotificationApi, type SendNotificationInput } from '@/api/notification'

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
</script>

<style scoped>
.notification-container {
  padding: 16px;
}

.panel-card {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 16px;
  height: 100%;
}

.table-toolbar {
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

.field-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}

.result-alert {
  margin-top: 8px;
}
</style>
