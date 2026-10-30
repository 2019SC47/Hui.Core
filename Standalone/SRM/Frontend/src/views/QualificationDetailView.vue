<template>
  <div class="page">
    <div class="detail-head">
      <el-button text @click="goBack">← 返回列表</el-button>
    </div>

    <template v-if="detail">
      <div class="detail-card">
        <div class="detail-title-row">
          <div>
            <h2 class="detail-title">{{ detail.name }}</h2>
            <p class="detail-sub">{{ detail.supplierCode }} · {{ detail.supplierName }} · {{ detail.category }}</p>
          </div>
          <div class="detail-title-actions">
            <ExpireStateTag :value="detail.expireState" />
            <el-button size="small" @click="openEdit">编辑</el-button>
          </div>
        </div>

        <el-descriptions :column="2" border class="detail-descriptions">
          <el-descriptions-item label="生效日期">{{ formatDate(detail.effectiveFrom) }}</el-descriptions-item>
          <el-descriptions-item label="有效期至">
            {{ detail.validUntil ? formatDate(detail.validUntil) : '长期有效' }}
          </el-descriptions-item>
          <el-descriptions-item label="登记人">{{ detail.createdByName ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="登记时间">{{ formatDate(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="最近更新">{{ detail.updatedAt ? formatDate(detail.updatedAt) : '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ detail.status === 'active' ? '有效' : detail.status }}</el-descriptions-item>
          <el-descriptions-item label="备注" :span="2">{{ detail.remark ?? '—' }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="detail-card">
        <h3 class="section-title">附件（{{ detail.attachments.length }}）</h3>
        <el-table v-if="detail.attachments.length > 0" :data="detail.attachments" size="small">
          <el-table-column type="index" label="#" width="48" />
          <el-table-column prop="fileName" label="文件名" min-width="240" show-overflow-tooltip />
          <el-table-column label="大小" width="110">
            <template #default="{ row }">{{ formatSize(row.fileSize) }}</template>
          </el-table-column>
          <el-table-column prop="sortOrder" label="排序" width="72" align="center" />
        </el-table>
        <p v-else class="section-empty">该资质暂无附件。</p>
        <p class="section-note">附件为登记时的名称与大小快照；在线查看与下载通道待定，当前不提供下载入口。</p>
      </div>
    </template>

    <el-skeleton v-else-if="loading" :rows="6" animated class="detail-skeleton" />

    <StateBlock v-else :state="stateKind" :description="errorText" @retry="load" />

    <QualificationFormDialog v-model:visible="dialogVisible" :editing="detail" @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '../api/client'
import { getQualificationApi, type QualificationDetail } from '../api/srm'
import ExpireStateTag from '../components/ExpireStateTag.vue'
import StateBlock from '../components/StateBlock.vue'
import QualificationFormDialog from '../components/QualificationFormDialog.vue'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const detail = ref<QualificationDetail | null>(null)
const errorText = ref('')
const forbidden = ref(false)
const dialogVisible = ref(false)

const stateKind = computed(() => (forbidden.value ? 'forbidden' : 'empty'))
const stateDescription = computed(() => errorText.value || '资质不存在')

function formatDate(value: string): string {
  return value.slice(0, 10)
}

function formatSize(size: number): string {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(0)} KB`
  return `${size} B`
}

async function load(): Promise<void> {
  const id = route.params.id as string
  loading.value = true
  errorText.value = ''
  forbidden.value = false
  try {
    detail.value = await getQualificationApi(id)
  } catch (error) {
    detail.value = null
    if (error instanceof ApiError && error.httpStatus === 403) {
      forbidden.value = true
      errorText.value = error.message
    } else {
      errorText.value = error instanceof ApiError ? error.message : '加载失败，请检查网络后重试。'
    }
  } finally {
    loading.value = false
  }
}

function openEdit(): void {
  dialogVisible.value = true
}

function goBack(): void {
  void router.push('/qualifications')
}

onMounted(load)
</script>

<style scoped>
.detail-head { margin-bottom: 8px; }
.detail-card {
  background: #fff; border: 1px solid #e9eef4; border-radius: 6px;
  padding: 20px 24px; margin-bottom: 16px;
}
.detail-title-row { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 16px; }
.detail-title { margin: 0 0 4px; font-size: 18px; font-weight: 600; color: #263446; }
.detail-sub { margin: 0; font-size: 13px; color: #7b8a9c; }
.detail-title-actions { display: flex; align-items: center; gap: 12px; }
.detail-descriptions { margin-top: 4px; }
.section-title { margin: 0 0 12px; font-size: 15px; font-weight: 600; color: #263446; }
.section-empty { margin: 0; font-size: 13px; color: #8b99a9; }
.section-note { margin: 10px 0 0; font-size: 12px; color: #9aa8b8; }
.detail-skeleton { background: #fff; border: 1px solid #e9eef4; border-radius: 6px; padding: 24px; }
</style>
