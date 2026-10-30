<template>
  <view class="form">
    <view class="panel">
      <!-- 用车 -->
      <template v-if="type === 'vehicle'">
        <view class="field">
          <text class="field__label">车辆（选填，留空由调度指派）</text>
          <picker mode="selector" :range="vehicleLabels" :value="vehicleIndex" @change="onVehicle">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ vehicleLabels[vehicleIndex] || '任意车辆' }}</text>
              <view class="hui-icon is-xs hui-icon--chevron-down" />
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field__label">目的地</text>
          <input v-model="destination" class="field__input" placeholder="如：港区客户现场" :maxlength="300" />
        </view>
        <view class="field">
          <text class="field__label">乘车人数</text>
          <input v-model="passengerCount" class="field__input" type="number" placeholder="1" :maxlength="3" />
        </view>
        <view class="field">
          <text class="field__label">用车事由</text>
          <textarea v-model="purpose" class="field__textarea" placeholder="请填写用车事由" :maxlength="1000" />
        </view>
      </template>

      <!-- 用印 -->
      <template v-else-if="type === 'seal'">
        <view class="field">
          <text class="field__label">印章</text>
          <picker mode="selector" :range="sealLabels" :value="sealIndex" @change="onSeal">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value" :class="{ 'is-empty': !sealLabels.length }">
                {{ sealLabels[sealIndex] || (sealLabels.length ? '选择印章' : '暂无可选印章') }}
              </text>
              <view class="hui-icon is-xs hui-icon--chevron-down" />
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field__label">文件标题</text>
          <input v-model="documentTitle" class="field__input" placeholder="加盖印章的文件名称" :maxlength="200" />
        </view>
        <view class="field">
          <text class="field__label">份数</text>
          <input v-model="copies" class="field__input" type="number" placeholder="1" :maxlength="4" />
        </view>
        <view class="field">
          <text class="field__label">用印事由</text>
          <textarea v-model="purpose" class="field__textarea" placeholder="请填写用印事由" :maxlength="1000" />
        </view>
      </template>

      <!-- 访客 -->
      <template v-else-if="type === 'visitor'">
        <view class="field">
          <text class="field__label">访客姓名</text>
          <input v-model="visitorName" class="field__input" placeholder="来访人姓名" :maxlength="100" />
        </view>
        <view class="field">
          <text class="field__label">联系方式（选填）</text>
          <input v-model="contact" class="field__input" placeholder="手机号或其他联系方式" :maxlength="100" />
        </view>
        <view class="field">
          <text class="field__label">接待人</text>
          <picker mode="selector" :range="hostLabels" :value="hostIndex" @change="onHost">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value" :class="{ 'is-empty': !hostLabels.length }">
                {{ hostLabels[hostIndex] || (hostLabels.length ? '选择接待人' : '暂无可选接待人') }}
              </text>
              <view class="hui-icon is-xs hui-icon--chevron-down" />
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field__label">来访事由</text>
          <textarea v-model="purpose" class="field__textarea" placeholder="请填写来访事由" :maxlength="500" />
        </view>
      </template>

      <!-- 物资 -->
      <template v-else-if="type === 'supply'">
        <view class="field">
          <text class="field__label">领用事由</text>
          <textarea v-model="purpose" class="field__textarea" placeholder="请填写领用事由" :maxlength="1000" />
        </view>
        <view class="field">
          <view class="field__head">
            <text class="field__label">领用明细</text>
            <text class="field__add" hover-class="hui-press" @tap="addItem">+ 添加一项</text>
          </view>

          <view v-for="(entry, index) in items" :key="index" class="entry">
            <view class="entry__head">
              <text class="entry__index">第 {{ index + 1 }} 项</text>
              <text
                v-if="items.length > 1"
                class="entry__remove"
                hover-class="hui-press"
                @tap="removeItem(index)"
              >
                移除
              </text>
            </view>
            <picker mode="selector" :range="supplyLabels" :value="entry.supplyIndex" @change="onSupply(index, $event)">
              <view class="entry__cell" hover-class="hui-press">
                <text>{{ supplyLabels[entry.supplyIndex] || (supplyLabels.length ? '选择物资' : '暂无可选物资') }}</text>
                <view class="hui-icon is-xs hui-icon--chevron-down" />
              </view>
            </picker>
            <input
              v-model="entry.quantity"
              class="entry__amount"
              type="digit"
              :placeholder="entry.unit ? `数量（${entry.unit}）` : '数量'"
              :maxlength="14"
            />
          </view>
        </view>
      </template>

      <!-- 证照借用 -->
      <template v-else-if="type === 'certificate'">
        <view class="field">
          <text class="field__label">证照</text>
          <picker mode="selector" :range="certificateLabels" :value="certificateIndex" @change="onCertificate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value" :class="{ 'is-empty': !certificateLabels.length }">
                {{ certificateLabels[certificateIndex] || (certificateLabels.length ? '选择证照' : '暂无可选证照') }}
              </text>
              <view class="hui-icon is-xs hui-icon--chevron-down" />
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field__label">预计归还日期</text>
          <picker mode="date" :value="returnDate" @change="onReturnDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value" :class="{ 'is-empty': !returnDate }">
                {{ returnDate || '选择日期' }}
              </text>
            </view>
          </picker>
        </view>
      </template>

      <!-- 资产借用 -->
      <template v-else-if="type === 'asset'">
        <view class="field">
          <text class="field__label">资产</text>
          <picker mode="selector" :range="assetLabels" :value="assetIndex" @change="onAsset">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value" :class="{ 'is-empty': !assetLabels.length }">
                {{ assetLabels[assetIndex] || (assetLabels.length ? '选择资产' : '暂无可选资产') }}
              </text>
              <view class="hui-icon is-xs hui-icon--chevron-down" />
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field__label">借用事由</text>
          <textarea v-model="purpose" class="field__textarea" placeholder="请填写借用事由" :maxlength="1000" />
        </view>
        <view class="field">
          <text class="field__label">预计归还日期</text>
          <picker mode="date" :value="returnDate" @change="onReturnDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value" :class="{ 'is-empty': !returnDate }">
                {{ returnDate || '选择日期' }}
              </text>
            </view>
          </picker>
        </view>
      </template>

      <!-- 时段：用车 / 访客 -->
      <template v-if="type === 'vehicle' || type === 'visitor'">
        <view class="field">
          <text class="field__label">开始</text>
          <view class="pickers">
            <picker mode="date" :value="startDate" @change="onStartDate">
              <view class="field__picker" hover-class="hui-press">
                <text class="field__picker-value">{{ startDate || '选择日期' }}</text>
              </view>
            </picker>
            <picker mode="time" :value="startTime" @change="onStartTime">
              <view class="field__picker" hover-class="hui-press">
                <text class="field__picker-value">{{ startTime || '时间' }}</text>
              </view>
            </picker>
          </view>
        </view>
        <view class="field">
          <text class="field__label">结束</text>
          <view class="pickers">
            <picker mode="date" :value="endDate" @change="onEndDate">
              <view class="field__picker" hover-class="hui-press">
                <text class="field__picker-value">{{ endDate || '选择日期' }}</text>
              </view>
            </picker>
            <picker mode="time" :value="endTime" @change="onEndTime">
              <view class="field__picker" hover-class="hui-press">
                <text class="field__picker-value">{{ endTime || '时间' }}</text>
              </view>
            </picker>
          </view>
        </view>
      </template>
    </view>

    <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
      {{ saving ? '保存中' : savingText }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  getAssetOptions,
  getCertificateOptions,
  getOaAssetLoan,
  getOaCertificateLoan,
  getOaSealRequest,
  getOaSupplyRequest,
  getOaVehicleRequest,
  getOaVisitorRequest,
  getSealOptions,
  getSupplyOptions,
  getVehicleOptions,
  getVisitorHosts,
  saveOaSealRequest,
  saveOaSupplyRequest,
  saveOaAssetLoan,
  saveOaCertificateLoan,
  saveOaVehicleRequest,
  saveOaVisitorRequest,
  type OaAssetOption,
  type OaCertificateOption,
  type OaSealOption,
  type OaSupplyOption,
  type OaVehicleOption,
  type OaVisitorHostOption,
} from '@/api/oa';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';

type FormType = 'vehicle' | 'seal' | 'supply' | 'visitor' | 'certificate' | 'asset';

const TYPE_TITLE: Record<FormType, string> = {
  vehicle: '用车申请',
  seal: '用印申请',
  supply: '物资领用',
  visitor: '访客申请',
  certificate: '证照借用',
  asset: '资产借用',
};

const type = ref<FormType>('vehicle');
const editId = ref('');
const revision = ref(0);

const vehicleOptions = ref<OaVehicleOption[]>([]);
const sealOptions = ref<OaSealOption[]>([]);
const supplyOptions = ref<OaSupplyOption[]>([]);
const hostOptions = ref<OaVisitorHostOption[]>([]);
const certificateOptions = ref<OaCertificateOption[]>([]);
const assetOptions = ref<OaAssetOption[]>([]);

const certificateIndex = ref(0);
const assetIndex = ref(0);

const vehicleIndex = ref(0);
const sealIndex = ref(0);
const hostIndex = ref(0);

const destination = ref('');
const passengerCount = ref('1');
const documentTitle = ref('');
const copies = ref('1');
const visitorName = ref('');
const contact = ref('');

const startDate = ref('');
const startTime = ref('09:00');
const endDate = ref('');
const endTime = ref('18:00');

const purpose = ref('');
const returnDate = ref('');

interface SupplyEntry {
  supplyIndex: number;
  quantity: string;
  unit: string;
}

const items = ref<SupplyEntry[]>([{ supplyIndex: 0, quantity: '', unit: '' }]);

const saving = ref(false);

const formSnapshot = () => JSON.stringify([destination.value, passengerCount.value, documentTitle.value, copies.value, visitorName.value, contact.value, hostIndex.value, vehicleIndex.value, sealIndex.value, assetIndex.value, startDate.value, startTime.value, endDate.value, endTime.value, purpose.value, returnDate.value, items.value]);
let formInitial = '[]';
function markFormPristine(): void {
  formInitial = formSnapshot();
}
useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));

const savingText = computed(() => (editId.value ? '保存修改' : '保存草稿'));

const vehicleLabels = computed(() => vehicleOptions.value.map((option) => `${option.plateNo} ${option.name}`));
const sealLabels = computed(() => sealOptions.value.map((option) => `${option.name}（${option.code}）`));
const hostLabels = computed(() => hostOptions.value.map((option) => option.name));
const supplyLabels = computed(() => supplyOptions.value.map((option) => `${option.name}（余 ${option.balanceQty}${option.unit}）`));
const certificateLabels = computed(() => certificateOptions.value.map((option) => `${option.name}（${option.code}）`));
const assetLabels = computed(() => assetOptions.value.map((option) => `${option.assetNo} ${option.name}`));

function onVehicle(event: { detail: { value: number | string } }): void {
  vehicleIndex.value = Number(event.detail.value);
}

function onSeal(event: { detail: { value: number | string } }): void {
  sealIndex.value = Number(event.detail.value);
}

function onHost(event: { detail: { value: number | string } }): void {
  hostIndex.value = Number(event.detail.value);
}

function onSupply(index: number, event: { detail: { value: number | string } }): void {
  items.value[index].supplyIndex = Number(event.detail.value);
  items.value[index].unit = supplyOptions.value[Number(event.detail.value)]?.unit ?? '';
}

function onStartDate(event: { detail: { value: string } }): void {
  startDate.value = event.detail.value;
}

function onStartTime(event: { detail: { value: string } }): void {
  startTime.value = event.detail.value;
}

function onEndDate(event: { detail: { value: string } }): void {
  endDate.value = event.detail.value;
}

function onEndTime(event: { detail: { value: string } }): void {
  endTime.value = event.detail.value;
}

function onCertificate(event: { detail: { value: number | string } }): void {
  certificateIndex.value = Number(event.detail.value);
}

function onAsset(event: { detail: { value: number | string } }): void {
  assetIndex.value = Number(event.detail.value);
}

function onReturnDate(event: { detail: { value: string } }): void {
  returnDate.value = event.detail.value;
}

function addItem(): void {
  items.value.push({ supplyIndex: 0, quantity: '', unit: items.value[0]?.unit ?? '' });
}

function removeItem(index: number): void {
  items.value.splice(index, 1);
}

function composeDateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}

function validateTimeRange(): { start: string; end: string } | null {
  if (!startDate.value || !endDate.value) {
    showToast('请选择时段');
    return null;
  }
  const start = composeDateTime(startDate.value, startTime.value);
  const end = composeDateTime(endDate.value, endTime.value);
  if (end <= start) {
    showToast('结束时间必须晚于开始时间');
    return null;
  }
  return { start, end };
}

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }

  if (type.value === 'vehicle') {
    if (!destination.value.trim()) {
      showToast('请填写目的地');
      return;
    }
    const range = validateTimeRange();
    if (!range) {
      return;
    }
    const passengers = Number(passengerCount.value);
    if (!Number.isInteger(passengers) || passengers < 1) {
      showToast('乘车人数至少 1 人');
      return;
    }
    if (!purpose.value.trim()) {
      showToast('请填写用车事由');
      return;
    }
    saving.value = true;
    try {
      await saveOaVehicleRequest({
        id: editId.value || undefined,
        vehicleId: vehicleOptions.value[vehicleIndex.value]?.id,
        startAt: range.start,
        endAt: range.end,
        destination: destination.value.trim(),
        passengerCount: passengers,
        purpose: purpose.value.trim(),
        expectedRevision: revision.value,
      });
      finish();
    } catch (error) {
      toastError(error, '用车申请提交失败，请稍后重试');
    } finally {
      saving.value = false;
    }
    return;
  }

  if (type.value === 'seal') {
    const sealId = sealOptions.value[sealIndex.value]?.id;
    if (!sealId) {
      showToast('请选择印章');
      return;
    }
    if (!documentTitle.value.trim()) {
      showToast('请填写文件标题');
      return;
    }
    const copyCount = Number(copies.value);
    if (!Number.isInteger(copyCount) || copyCount < 1) {
      showToast('份数至少 1 份');
      return;
    }
    if (!purpose.value.trim()) {
      showToast('请填写用印事由');
      return;
    }
    saving.value = true;
    try {
      await saveOaSealRequest({
        id: editId.value || undefined,
        sealId,
        documentTitle: documentTitle.value.trim(),
        copies: copyCount,
        purpose: purpose.value.trim(),
        expectedRevision: revision.value,
      });
      finish();
    } catch (error) {
      toastError(error, '用印申请提交失败，请稍后重试');
    } finally {
      saving.value = false;
    }
    return;
  }

  if (type.value === 'visitor') {
    if (!visitorName.value.trim()) {
      showToast('请填写访客姓名');
      return;
    }
    const hostId = hostOptions.value[hostIndex.value]?.id;
    if (!hostId) {
      showToast('请选择接待人');
      return;
    }
    const range = validateTimeRange();
    if (!range) {
      return;
    }
    if (!purpose.value.trim()) {
      showToast('请填写来访事由');
      return;
    }
    saving.value = true;
    try {
      await saveOaVisitorRequest({
        id: editId.value || undefined,
        visitorName: visitorName.value.trim(),
        contact: contact.value.trim() || undefined,
        hostEmployeeId: hostId,
        startAt: range.start,
        endAt: range.end,
        purpose: purpose.value.trim(),
        expectedRevision: revision.value,
      });
      finish();
    } catch (error) {
      toastError(error, '访客申请提交失败，请稍后重试');
    } finally {
      saving.value = false;
    }
    return;
  }

  if (type.value === 'certificate') {
    const certificateId = certificateOptions.value[certificateIndex.value]?.id;
    if (!certificateId) {
      showToast('请选择证照');
      return;
    }
    if (!returnDate.value) {
      showToast('请选择预计归还日期');
      return;
    }
    saving.value = true;
    try {
      await saveOaCertificateLoan({
        id: editId.value || undefined,
        certificateId,
        expectedReturnAt: `${returnDate.value}T18:00:00`,
        expectedRevision: revision.value,
      });
      finish();
    } catch (error) {
      toastError(error, '证照借用申请提交失败，请稍后重试');
    } finally {
      saving.value = false;
    }
    return;
  }

  if (type.value === 'asset') {
    const assetId = assetOptions.value[assetIndex.value]?.id;
    if (!assetId) {
      showToast('请选择资产');
      return;
    }
    if (!purpose.value.trim()) {
      showToast('请填写借用事由');
      return;
    }
    if (!returnDate.value) {
      showToast('请选择预计归还日期');
      return;
    }
    saving.value = true;
    try {
      await saveOaAssetLoan({
        id: editId.value || undefined,
        assetId,
        purpose: purpose.value.trim(),
        expectedReturnAt: `${returnDate.value}T18:00:00`,
        expectedRevision: revision.value,
      });
      finish();
    } catch (error) {
      toastError(error, '资产借用申请提交失败，请稍后重试');
    } finally {
      saving.value = false;
    }
    return;
  }

  // 物资领用：明细逐行校验
  if (!purpose.value.trim()) {
    showToast('请填写领用事由');
    return;
  }
  const entries: Array<{ supplyId: string; quantity: number }> = [];
  for (const entry of items.value) {
    const option = supplyOptions.value[entry.supplyIndex];
    if (!option) {
      showToast('请选择物资');
      return;
    }
    const quantity = Number(entry.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      showToast('每项数量必须大于 0');
      return;
    }
    entries.push({ supplyId: option.id, quantity });
  }
  if (!entries.length) {
    showToast('请至少添加一项领用明细');
    return;
  }
  saving.value = true;
  try {
    await saveOaSupplyRequest({
      id: editId.value || undefined,
      purpose: purpose.value.trim(),
      expectedRevision: revision.value,
      items: entries,
    });
    finish();
  } catch (error) {
    toastError(error, '物资领用申请提交失败，请稍后重试');
  } finally {
    saving.value = false;
  }
}

function finish(): void {
  showToast(editId.value ? '已保存' : '草稿已保存', 'success');
  navigateBack();
}

async function loadOptions(): Promise<void> {
  try {
    if (type.value === 'vehicle') {
      vehicleOptions.value = await getVehicleOptions();
    } else if (type.value === 'seal') {
      sealOptions.value = await getSealOptions();
    } else if (type.value === 'visitor') {
      hostOptions.value = await getVisitorHosts();
    } else if (type.value === 'certificate') {
      certificateOptions.value = await getCertificateOptions();
    } else if (type.value === 'asset') {
      assetOptions.value = await getAssetOptions();
    } else {
      supplyOptions.value = await getSupplyOptions();
      items.value[0].unit = supplyOptions.value[0]?.unit ?? '';
    }
  } catch (error) {
    // 选项拿得到就选，拿不到保存时服务端仍会校验
    toastError(error, '选项加载失败');
  }
}

onLoad(async (options) => {
  markFormPristine();
  const raw = options?.type;
  if (raw === 'vehicle' || raw === 'seal' || raw === 'supply' || raw === 'visitor' || raw === 'certificate' || raw === 'asset') {
    type.value = raw;
  }
  uni.setNavigationBarTitle({ title: TYPE_TITLE[type.value] });
  editId.value = String(options?.id ?? '');
  await loadOptions();

  if (!editId.value) {
    return;
  }
  try {
    if (type.value === 'vehicle') {
      const row = await getOaVehicleRequest(editId.value);
      revision.value = row.revision;
      vehicleIndex.value = Math.max(vehicleOptions.value.findIndex((option) => option.id === row.vehicleId), 0);
      startDate.value = row.startAt.slice(0, 10);
      startTime.value = row.startAt.slice(11, 16);
      endDate.value = row.endAt.slice(0, 10);
      endTime.value = row.endAt.slice(11, 16);
      destination.value = row.destination;
      passengerCount.value = String(row.passengerCount);
      purpose.value = row.purpose;
      markFormPristine();
    } else if (type.value === 'seal') {
      const row = await getOaSealRequest(editId.value);
      revision.value = row.revision;
      sealIndex.value = Math.max(sealOptions.value.findIndex((option) => option.id === row.sealId), 0);
      documentTitle.value = row.documentTitle;
      copies.value = String(row.copies);
      purpose.value = row.purpose;
      markFormPristine();
    } else if (type.value === 'certificate') {
      const row = await getOaCertificateLoan(editId.value);
      revision.value = row.revision;
      certificateIndex.value = Math.max(certificateOptions.value.findIndex((option) => option.id === row.certificateId), 0);
      returnDate.value = row.expectedReturnAt.slice(0, 10);
    } else if (type.value === 'asset') {
      const row = await getOaAssetLoan(editId.value);
      revision.value = row.revision;
      assetIndex.value = Math.max(assetOptions.value.findIndex((option) => option.id === row.assetId), 0);
      returnDate.value = row.expectedReturnAt.slice(0, 10);
      purpose.value = row.purpose;
      markFormPristine();
    } else if (type.value === 'visitor') {
      const row = await getOaVisitorRequest(editId.value);
      revision.value = row.revision;
      visitorName.value = row.visitorName;
      contact.value = row.contact ?? '';
      hostIndex.value = Math.max(hostOptions.value.findIndex((option) => option.id === row.hostEmployeeId), 0);
      startDate.value = row.startAt.slice(0, 10);
      startTime.value = row.startAt.slice(11, 16);
      endDate.value = row.endAt.slice(0, 10);
      endTime.value = row.endAt.slice(11, 16);
      purpose.value = row.purpose;
      markFormPristine();
    } else {
      const row = await getOaSupplyRequest(editId.value);
      revision.value = row.revision;
      purpose.value = row.purpose;
      markFormPristine();
      items.value = row.items.map((item) => ({
        supplyIndex: Math.max(supplyOptions.value.findIndex((option) => option.id === item.supplyId), 0),
        quantity: String(item.quantity),
        unit: supplyOptions.value.find((option) => option.id === item.supplyId)?.unit ?? '',
      }));
      if (!items.value.length) {
        items.value = [{ supplyIndex: 0, quantity: '', unit: '' }];
      }
      markFormPristine();
    }
  } catch (error) {
    toastError(error, '加载申请失败');
    navigateBack();
  }
});
</script>

<style lang="scss" scoped>
.form {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.panel {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.field {
  margin-bottom: $hui-spacing-base;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: $hui-spacing-xs;
  }

  &__label {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__add {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &__picker {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
  }

  &__picker-value {
    overflow: hidden;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
    text-overflow: ellipsis;
    white-space: nowrap;

    &.is-empty {
      color: $hui-text-color-secondary;
    }
  }

  &__input {
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-md;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }

  &__textarea {
    width: 100%;
    height: 180rpx;
    padding: $hui-spacing-sm $hui-spacing-base;
    box-sizing: border-box;
    font-size: $hui-font-size-md;
    line-height: 44rpx;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }
}

.pickers {
  display: flex;
  gap: $hui-spacing-sm;

  picker {
    flex: 1;
  }
}

.entry {
  padding: $hui-spacing-sm;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color-subtle;
  border-radius: $hui-radius-btn;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: $hui-spacing-xs;
  }

  &__index {
    font-size: $hui-font-size-xs;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-secondary;
  }

  &__remove {
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
  }

  &__cell {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 72rpx;
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border-radius: $hui-radius-btn;
  }

  &__amount {
    width: 100%;
    height: 72rpx;
    margin-top: $hui-spacing-xs;
    padding: 0 $hui-spacing-base;
    box-sizing: border-box;
    font-size: $hui-font-size-sm;
    background: $hui-bg-color;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }
}

.save {
  margin-top: $hui-spacing-lg;
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }

  &[disabled] {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary-dark;
  }
}
</style>
