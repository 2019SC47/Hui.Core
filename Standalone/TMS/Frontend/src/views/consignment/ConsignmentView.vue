<template>
  <main class="page">
    <header class="heading">
      <div>
        <h1>运输委托</h1>
        <p>登记发运草稿、追加轨迹和回单引用。不签收，不计费，不改发运单。</p>
      </div>
      <el-button type="primary" :disabled="state === 'forbidden'" @click="openCreate">新建委托</el-button>
    </header>

    <form class="filter" @submit.prevent="load">
      <el-input v-model="keyword" clearable placeholder="委托号、发运单号或承运名称" />
      <el-button native-type="submit">查询</el-button>
    </form>

    <div v-if="state === 'loading'" class="panel">正在加载委托</div>
    <div v-else-if="state === 'forbidden'" class="panel warn">{{ message || '无权限' }}</div>
    <div v-else-if="state === 'error'" class="panel warn">
      <p>{{ message || '加载失败' }}</p>
      <el-button @click="load">重试</el-button>
    </div>
    <div v-else-if="state === 'empty'" class="panel">没有运输委托</div>
    <el-table v-else :data="rows" @row-click="openDetail">
      <el-table-column prop="consignmentNo" label="委托号" min-width="140" />
      <el-table-column prop="deliveryNo" label="发运单号" min-width="140" />
      <el-table-column prop="carrierName" label="承运名称" min-width="140" />
      <el-table-column prop="status" label="状态" width="90" />
      <el-table-column prop="trackCount" label="轨迹" width="80" />
      <el-table-column prop="podCount" label="回单" width="80" />
    </el-table>

    <el-dialog v-model="creating" title="新建委托" width="560px">
      <el-form label-position="top">
        <el-form-item label="发运单">
          <el-select v-model="draft.deliveryId" filterable placeholder="选择已有发运单" style="width: 100%">
            <el-option v-for="item in deliveries" :key="item.id" :label="`${item.deliveryNo} · ${item.status}`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="委托号"><el-input v-model="draft.consignmentNo" maxlength="50" /></el-form-item>
        <el-form-item label="承运名称"><el-input v-model="draft.carrierName" maxlength="100" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="draft.note" type="textarea" maxlength="500" /></el-form-item>
        <p v-if="dialogError" class="warn-text">{{ dialogError }}</p>
      </el-form>
      <template #footer>
        <el-button @click="creating = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="create">保存草稿</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailOpen" :title="detail?.consignmentNo || '委托详情'" size="520px">
      <div v-if="detailState === 'loading'" class="panel">正在加载详情</div>
      <div v-else-if="detailState === 'error'" class="panel warn">
        <p>{{ detailMessage }}</p>
        <el-button @click="reloadDetail()">重试</el-button>
      </div>
      <template v-else-if="detail">
        <section>
          <h2>来源</h2>
          <p>发运单 {{ detail.deliveryNo }}，登记时状态 {{ detail.deliveryStatus }}</p>
          <p>承运 {{ detail.carrierName || '未填' }} · 版本 {{ detail.revision }} · 轨迹守卫 {{ detail.trackGuard }}</p>
        </section>
        <section>
          <h2>轨迹</h2>
          <p v-if="detail.tracks.length === 0">还没有轨迹</p>
          <ol v-else>
            <li v-for="track in detail.tracks" :key="track.id">
              {{ track.occurredAt }} · {{ eventLabel(track.eventCode) }} · {{ track.place }}
              <span v-if="track.note"> · {{ track.note }}</span>
            </li>
          </ol>
          <el-form label-position="top">
            <el-form-item label="时间"><el-date-picker v-model="trackForm.occurredAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss[Z]" /></el-form-item>
            <el-form-item label="地点"><el-input v-model="trackForm.place" maxlength="200" /></el-form-item>
            <el-form-item label="事件">
              <el-select v-model="trackForm.eventCode">
                <el-option label="发出" value="departed" />
                <el-option label="到达" value="arrived" />
                <el-option label="异常记录" value="exception" />
                <el-option label="备注" value="note" />
              </el-select>
            </el-form-item>
            <el-button :loading="saving" @click="addTrack">追加轨迹</el-button>
          </el-form>
        </section>
        <section>
          <h2>回单</h2>
          <p v-if="detail.pods.length === 0">还没有回单。这里只保存文件引用，不下载文件。</p>
          <ul v-else>
            <li v-for="pod in detail.pods" :key="pod.fileId">{{ pod.fileName }} · {{ pod.fileSize }} 字节</li>
          </ul>
          <el-input v-model="podFileId" placeholder="已有文件 ID" />
          <div class="actions">
            <el-button :loading="saving" @click="attachPod">登记回单</el-button>
            <el-button :disabled="detail.pods.length === 0" @click="clearPods">清空回单</el-button>
          </div>
        </section>
        <p v-if="detailMessage" class="warn-text">{{ detailMessage }}</p>
      </template>
    </el-drawer>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { viewState } from '../../api/view-state'
import {
  appendTrack, getConsignment, listConsignments, listDeliveries, saveConsignment, savePods,
  type Consignment, type ConsignmentDetail, type DeliveryOption, TmsRequestError
} from '../../api/tms'

const keyword = ref('')
const rows = ref<Consignment[]>([])
const loading = ref(false)
const forbidden = ref(false)
const failed = ref(false)
const message = ref('')
const state = computed(() => viewState({
  loading: loading.value, forbidden: forbidden.value, failed: failed.value, total: rows.value.length
}))

const creating = ref(false)
const saving = ref(false)
const dialogError = ref('')
const deliveries = ref<DeliveryOption[]>([])
const draft = reactive({ deliveryId: '', consignmentNo: '', carrierName: '', note: '' })

const detailOpen = ref(false)
const detail = ref<ConsignmentDetail | null>(null)
const detailLoading = ref(false)
const detailFailed = ref(false)
const detailMessage = ref('')
const detailState = computed(() => detailLoading.value ? 'loading' : detailFailed.value ? 'error' : 'ready')
const podFileId = ref('')
const trackForm = reactive({ occurredAt: '', place: '', eventCode: 'departed' })

const eventLabels: Record<string, string> = { departed: '发出', arrived: '到达', exception: '异常记录', note: '备注' }
const eventLabel = (code: string) => eventLabels[code] || code

onMounted(load)

async function load() {
  loading.value = true
  forbidden.value = false
  failed.value = false
  message.value = ''
  try {
    const page = await listConsignments(keyword.value.trim())
    rows.value = page.items
  } catch (error) {
    rows.value = []
    applyFailure(error, (text, kind) => {
      message.value = text
      forbidden.value = kind === 'forbidden'
      failed.value = kind !== 'forbidden'
    })
  } finally {
    loading.value = false
  }
}

async function openCreate() {
  dialogError.value = ''
  creating.value = true
  try {
    deliveries.value = (await listDeliveries()).items
  } catch (error) {
    deliveries.value = []
    applyFailure(error, (text) => { dialogError.value = text })
  }
}

async function create() {
  saving.value = true
  dialogError.value = ''
  try {
    await saveConsignment({
      commandId: crypto.randomUUID(),
      expectedRevision: 0,
      deliveryId: draft.deliveryId,
      consignmentNo: draft.consignmentNo,
      carrierName: draft.carrierName,
      note: draft.note
    })
    creating.value = false
    await load()
  } catch (error) {
    applyFailure(error, (text) => { dialogError.value = text })
  } finally {
    saving.value = false
  }
}

async function openDetail(row: Consignment) {
  detailOpen.value = true
  detail.value = null
  detailMessage.value = ''
  await reloadDetail(row.id)
}

async function reloadDetail(id = detail.value?.id) {
  if (!id) return
  detailLoading.value = true
  detailFailed.value = false
  detailMessage.value = ''
  try {
    detail.value = await getConsignment(id)
  } catch (error) {
    detailFailed.value = true
    applyFailure(error, (text) => { detailMessage.value = text })
  } finally {
    detailLoading.value = false
  }
}

async function addTrack() {
  if (!detail.value) return
  saving.value = true
  detailMessage.value = ''
  try {
    await appendTrack(detail.value.id, {
      commandId: crypto.randomUUID(),
      expectedTrackGuard: detail.value.trackGuard,
      occurredAt: trackForm.occurredAt,
      place: trackForm.place,
      eventCode: trackForm.eventCode
    })
    await reloadDetail()
    await load()
  } catch (error) {
    applyFailure(error, (text) => { detailMessage.value = text })
  } finally {
    saving.value = false
  }
}

async function attachPod() {
  if (!detail.value) return
  await writePods([{ fileId: podFileId.value, sortOrder: 0 }])
}

async function clearPods() {
  await writePods([])
}

async function writePods(pods: { fileId: string, sortOrder: number }[]) {
  if (!detail.value) return
  saving.value = true
  detailMessage.value = ''
  try {
    await savePods(detail.value.id, {
      commandId: crypto.randomUUID(),
      expectedRevision: detail.value.revision,
      pods
    })
    podFileId.value = ''
    await reloadDetail()
    await load()
  } catch (error) {
    applyFailure(error, (text) => { detailMessage.value = text })
  } finally {
    saving.value = false
  }
}

function applyFailure(error: unknown, assign: (text: string, kind: 'forbidden' | 'error') => void) {
  if (error instanceof TmsRequestError) assign(error.message, error.kind)
  else assign('加载失败', 'error')
}
</script>

<style scoped>
.page { max-width: 1080px; margin: 0 auto; padding: 24px; }
.heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
.heading h1 { margin: 0; font-size: 22px; font-weight: 600; }
.heading p, section p { margin: 8px 0 0; color: #5c6b7a; font-size: 13px; }
.filter { display: flex; gap: 8px; margin-bottom: 16px; }
.filter .el-input { max-width: 360px; }
.panel { padding: 32px 0; color: #5c6b7a; }
.warn { color: #9a3412; }
.warn-text { color: #9a3412; font-size: 13px; }
section { margin-bottom: 24px; }
section h2 { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
ol, ul { padding-left: 18px; }
.actions { display: flex; gap: 8px; margin-top: 8px; }
</style>
