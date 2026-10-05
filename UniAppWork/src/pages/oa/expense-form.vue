<template>
  <view class="form">
    <view class="panel">
      <view class="field">
        <text class="field__label">报销事由</text>
        <textarea
          v-model="reason"
          class="field__textarea"
          placeholder="请填写报销事由"
          :maxlength="1000"
        />
        <text class="field__count">{{ reason.length }}/1000</text>
      </view>

      <view class="field">
        <view class="field__head">
          <text class="field__label">费用明细（至少一笔）</text>
          <text class="field__add" hover-class="hui-press" @tap="addItem">+ 添加一笔</text>
        </view>

        <view v-for="(entry, index) in items" :key="index" class="entry">
          <view class="entry__head">
            <text class="entry__index">第 {{ index + 1 }} 笔</text>
            <text
              v-if="items.length > 1"
              class="entry__remove"
              hover-class="hui-press"
              @tap="removeItem(index)"
            >
              移除
            </text>
          </view>

          <view class="pickers">
            <picker mode="date" :value="entry.expenseDate" @change="onItemDate(index, $event)">
              <view class="entry__cell" hover-class="hui-press">
                <text :class="{ 'is-empty': !entry.expenseDate }">
                  {{ entry.expenseDate || '发生日期' }}
                </text>
              </view>
            </picker>
            <picker mode="selector" :range="typeLabels" :value="entry.typeIndex" @change="onItemType(index, $event)">
              <view class="entry__cell" hover-class="hui-press">
                <text>{{ typeLabels[entry.typeIndex] }}</text>
                <view class="hui-icon is-xs hui-icon--chevron-down" />
              </view>
            </picker>
          </view>

          <input
            v-model="entry.amount"
            class="entry__amount"
            type="digit"
            placeholder="金额（元）"
            :maxlength="12"
          />
          <input
            v-model="entry.description"
            class="entry__desc"
            placeholder="说明（选填）"
            :maxlength="500"
          />
        </view>
      </view>

      <view class="field">
        <view class="field__head">
          <text class="field__label">附件（票据照片，选填）</text>
          <text class="field__add" hover-class="hui-press" @tap="addAttachments">+ 上传</text>
        </view>
        <text v-if="attachments.length" class="field__hint">已上传 {{ attachments.length }} 个 · 点击预览 · 长按移除</text>
        <view v-for="(file, index) in attachments" :key="file.fileId" class="attach" hover-class="hui-press" @tap="previewOrRemove(index)" @longpress="removeAttachment(index)">
          <text class="attach__name hui-ellipsis">{{ file.fileName }}</text>
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
        <text v-if="uploading" class="field__hint">上传中…</text>
      </view>
    </view>

    <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
      {{ saving ? '保存中' : savingText }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { getOaExpense, saveOaExpense, OA_EXPENSE_TYPES, OA_EXPENSE_TYPE_TEXT } from '@/api/oa';
import { chooseImage } from '@/utils/upload';
import { uploadPrivateFile } from '@/api/storage';
import { navigateBack } from '@/utils/navigate';
import { formatBytes } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';

interface ExpenseEntry {
  expenseDate: string;
  typeIndex: number;
  amount: string;
  description: string;
}

interface PickedAttachment {
  fileId: string;
  fileName: string;
  fileSize: number;
  /** 本地临时路径：仅本次会话内可用于图片预览。 */
  previewPath?: string;
}

const editId = ref('');
const reason = ref('');
const items = ref<ExpenseEntry[]>([emptyEntry()]);
const attachments = ref<PickedAttachment[]>([]);
const uploading = ref(false);
const saving = ref(false);

const formSnapshot = () => JSON.stringify([reason.value, items.value, attachments.value.map((file) => file.fileId)]);
let formInitial = '[]';
/** 编辑态装载完成（或新建默认值就位）后调用，之后用户改动才算脏。 */
function markFormPristine(): void {
  formInitial = formSnapshot();
}
useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));


const typeKeys = Object.keys(OA_EXPENSE_TYPE_TEXT);
const typeLabels = Object.values(OA_EXPENSE_TYPE_TEXT);

const savingText = computed(() => (editId.value ? '保存修改' : '保存草稿'));

function emptyEntry(): ExpenseEntry {
  return { expenseDate: '', typeIndex: typeKeys.indexOf(OA_EXPENSE_TYPES.general), amount: '', description: '' };
}

function addItem(): void {
  items.value.push(emptyEntry());
}

function removeItem(index: number): void {
  items.value.splice(index, 1);
}

function onItemDate(index: number, event: { detail: { value: string } }): void {
  items.value[index].expenseDate = event.detail.value;
}

function onItemType(index: number, event: { detail: { value: number | string } }): void {
  items.value[index].typeIndex = Number(event.detail.value);
}

/** 票据以图片为主：走选择图片 + 私有上传，返回的 FileId 进 save 的 fileIds。 */
async function addAttachments(): Promise<void> {
  if (uploading.value) {
    return;
  }
  try {
    const paths = await chooseImage(9 - attachments.value.length);
    if (!paths.length) {
      return;
    }
    uploading.value = true;
    for (const path of paths) {
      const file = await uploadPrivateFile(path);
      attachments.value.push({
        fileId: file.id,
        fileName: file.originalName || '图片附件',
        fileSize: file.fileSize,
        previewPath: path,
      });
    }
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploading.value = false;
  }
}

/** 点击预览图片；长按才是移除——预览与误触移除分开，避免误删已上传附件。 */
function previewOrRemove(index: number): void {
  const file = attachments.value[index];
  if (file?.previewPath) {
    uni.previewImage({ urls: [file.previewPath] });
    return;
  }
  removeAttachment(index);
}

function removeAttachment(index: number): void {
  attachments.value.splice(index, 1);
}

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }
  if (!reason.value.trim()) {
    showToast('请填写报销事由');
    return;
  }

  const entries: Array<{ expenseDate: string; expenseType: string; amount: number; description?: string }> = [];
  for (const entry of items.value) {
    if (!entry.expenseDate) {
      showToast('请选择每笔费用的发生日期');
      return;
    }
    const amount = Number(entry.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('每笔费用金额必须大于 0');
      return;
    }
    entries.push({
      expenseDate: `${entry.expenseDate}T00:00:00`,
      expenseType: typeKeys[entry.typeIndex],
      amount,
      description: entry.description.trim() || undefined,
    });
  }
  if (!entries.length) {
    showToast('请至少添加一笔费用明细');
    return;
  }

  saving.value = true;
  try {
    await saveOaExpense({
      id: editId.value || undefined,
      expenseType: OA_EXPENSE_TYPES.general,
      reason: reason.value.trim(),
      items: entries,
      fileIds: attachments.value.map((file) => file.fileId),
    });
    showToast(editId.value ? '已保存' : '草稿已保存', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    saving.value = false;
  }
}

onLoad(async (options) => {
  editId.value = String(options?.id ?? '');
  if (!editId.value) {
    return;
  }
  try {
    const row = await getOaExpense(editId.value);
    reason.value = row.reason;
    items.value = row.items.map((item) => ({
      expenseDate: item.expenseDate.slice(0, 10),
      typeIndex: Math.max(typeKeys.indexOf(item.expenseType), 0),
      amount: String(item.amount),
      description: item.description ?? '',
    }));
    if (!items.value.length) {
      items.value = [emptyEntry()];
    }
    attachments.value = row.attachments.map((file) => ({
      fileId: file.fileId,
      fileName: file.fileName,
      fileSize: file.fileSize,
    }));
    markFormPristine();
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
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__add {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &__hint {
    display: block;
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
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

  &__count {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-secondary;
  }
}

.entry {
  padding: $hui-spacing-sm;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color-subtle;
  border-radius: $hui-radius-base;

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

    .is-empty {
      color: $hui-text-color-secondary;
    }
  }

  &__amount,
  &__desc {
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

.pickers {
  display: flex;
  gap: $hui-spacing-sm;
  margin-bottom: $hui-spacing-xs;

  picker {
    flex: 1;
  }
}

.attach {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  min-height: 72rpx;
  padding: 0 $hui-spacing-base;
  margin-top: $hui-spacing-xs;
  background: $hui-fill;
  border-radius: $hui-radius-btn;

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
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
