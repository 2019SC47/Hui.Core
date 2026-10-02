<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { Loading, Refresh } from '@element-plus/icons-vue';

import {
  createQrLogin,
  exchangeQrLogin,
  getQrLoginState,
  type QrStateDto,
} from '@/api/modules/auth';
import { useAuthStore } from '@/stores/auth';

const props = defineProps<{ active: boolean }>();
const emit = defineEmits<{ success: [] }>();

type QrPhase = 'loading' | 'ready' | 'scanned' | 'confirmed' | 'expired' | 'canceled' | 'error';

const auth = useAuthStore();

const phase = ref<QrPhase>('loading');
const token = ref('');
const qrSvg = ref('');
const scanned = ref<QrStateDto | null>(null);

let pollTimer: number | null = null;
let polling = false;

/** 二维码图由服务端渲染成 SVG 返回，这里只转 data URI，不走 v-html。 */
const qrSrc = computed(() =>
  qrSvg.value ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg.value)}` : '',
);

const mask = computed(() => {
  switch (phase.value) {
    case 'scanned':
      return { title: '扫码成功', hint: '', refresh: false };
    case 'confirmed':
      return { title: '登录成功', hint: '正在进入…', refresh: false };
    case 'expired':
      return { title: '二维码已失效', hint: '', refresh: true };
    case 'canceled':
      return { title: '已取消登录', hint: '', refresh: true };
    case 'error':
      return { title: '二维码加载失败', hint: '', refresh: true };
    default:
      return null;
  }
});

const tip = computed(() =>
  phase.value === 'scanned'
    ? `请在手机上确认以 ${scanned.value?.nickname || '当前账号'} 身份登录`
    : '打开手机端「我的 - 扫一扫」，扫码后需在手机上确认',
);

function stopPolling(): void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function start(): Promise<void> {
  stopPolling();
  phase.value = 'loading';
  token.value = '';
  qrSvg.value = '';
  scanned.value = null;

  try {
    const created = await createQrLogin();
    token.value = created.token;
    qrSvg.value = created.qrImageSvg;
    phase.value = 'ready';
    pollTimer = window.setInterval(() => void poll(), Math.max(1, created.pollIntervalSeconds) * 1000);
  } catch {
    phase.value = 'error';
  }
}

async function poll(): Promise<void> {
  if (!token.value || polling) {
    return;
  }

  polling = true;
  try {
    applyState(await getQrLoginState(token.value));
  } catch {
    // 单次轮询失败不改状态：二维码还在有效期内，下一轮拿到结果就能追上。
  } finally {
    polling = false;
  }
}

function applyState(state: QrStateDto): void {
  switch (state.state) {
    case 'pending':
      phase.value = 'ready';
      break;
    case 'scanned':
      scanned.value = state;
      phase.value = 'scanned';
      break;
    case 'confirmed':
      stopPolling();
      void complete();
      break;
    case 'canceled':
      stopPolling();
      phase.value = 'canceled';
      break;
    default:
      stopPolling();
      phase.value = 'expired';
  }
}

/** token 只能消费一次：换登录态失败就不再重试，直接让用户刷新二维码。 */
async function complete(): Promise<void> {
  phase.value = 'confirmed';

  try {
    const result = await exchangeQrLogin(token.value);
    auth.applyToken(result);
    await auth.fetchUserInfo();
    emit('success');
  } catch {
    ElMessage.error('扫码登录失败，请刷新二维码重试');
    phase.value = 'error';
  }
}

watch(
  () => props.active,
  (value) => {
    if (value) {
      void start();
    } else {
      stopPolling();
    }
  },
  { immediate: true },
);

onBeforeUnmount(stopPolling);
</script>

<template>
  <div class="qr-panel">
    <h3 class="qr-panel__title">扫描二维码登录</h3>
    <div class="qr-panel__card">
      <img v-if="qrSrc" class="qr-panel__image" :src="qrSrc" alt="扫码登录二维码" />
      <el-icon v-else :size="42" class="qr-panel__loading"><Loading /></el-icon>

      <div v-if="mask" class="qr-panel__mask" role="status">
        <p class="qr-panel__mask-title">{{ mask.title }}</p>
        <p v-if="mask.hint" class="qr-panel__mask-hint">{{ mask.hint }}</p>
        <button v-if="mask.refresh" type="button" class="qr-panel__refresh" @click="start">
          <el-icon :size="14"><Refresh /></el-icon>
          <span>点击刷新</span>
        </button>
      </div>
    </div>
    <p class="qr-panel__tip">{{ tip }}</p>
  </div>
</template>

<style scoped>
.qr-panel__title {
  margin: 0 0 28px;
  font-size: 20px;
  line-height: 28px;
  font-weight: 500;
  color: #18191c;
}

.qr-panel__card {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 180px;
  height: 180px;
  margin: 0 auto;
  border: 1px solid #e3e5e7;
  border-radius: 10px;
  background: #fafbfc;
  overflow: hidden;
}

.qr-panel__image {
  display: block;
  width: 100%;
  height: 100%;
}

.qr-panel__loading {
  color: #b8c1cc;
}

.qr-panel__mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.94);
}

.qr-panel__mask-title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: #18191c;
}

.qr-panel__mask-hint {
  margin: 0;
  font-size: 12px;
  color: #9499a0;
}

.qr-panel__refresh {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: #00aeec;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

.qr-panel__refresh:hover {
  background: #009bcf;
}

.qr-panel__tip {
  margin: 18px 0 0;
  font-size: 13px;
  line-height: 22px;
  color: #61666d;
}
</style>
