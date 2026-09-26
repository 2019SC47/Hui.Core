<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有收货地址"
      empty-hint="新增一条后下单会自动带上默认地址"
      @retry="loadList"
    >
      <view class="rows">
        <view
          v-for="addr in addresses"
          :key="addr.id"
          class="row"
          hover-class="hui-press"
          @tap="pick(addr)"
        >
          <view class="row__head">
            <text class="row__name">{{ addr.receiverName }}</text>
            <text class="row__phone">{{ addr.phone }}</text>
            <text v-if="addr.isDefault" class="row__default hui-chip is-accent">默认</text>
          </view>
          <text class="row__addr">{{ fullAddress(addr) }}</text>
          <view class="row__ops">
            <view v-if="selectMode" class="row__pick hui-chip is-outline is-pill" hover-class="hui-press">选它</view>
            <view class="row__op" hover-class="hui-press" @tap.stop="openForm(addr)">
              <view class="hui-icon is-sm row__op-icon hui-icon--edit" />
              <text class="row__op-text">编辑</text>
            </view>
            <view class="row__op row__op--danger" hover-class="hui-press" @tap.stop="remove(addr)">
              <view class="hui-icon is-sm row__op-icon hui-icon--trash" />
              <text class="row__op-text">删除</text>
            </view>
          </view>
        </view>
      </view>
    </state-block>

    <view class="footer-space" />

    <view class="bar">
      <view class="bar__action" hover-class="hui-press-dark" @tap="openForm(null)">新增收货地址</view>
    </view>

    <view v-if="formVisible" class="sheet-mask" @tap="closeForm">
      <view class="sheet" @tap.stop>
        <text class="sheet__title">{{ editingId ? '编辑地址' : '新增地址' }}</text>
        <view class="field hui-row-line">
          <text class="field__label">收货人</text>
          <input v-model="form.receiverName" class="field__input" type="text" placeholder="姓名" placeholder-class="field__ph" />
        </view>
        <view class="field hui-row-line">
          <text class="field__label">手机号</text>
          <input v-model="form.phone" class="field__input" type="number" placeholder="11 位手机号" placeholder-class="field__ph" />
        </view>
        <view class="field hui-row-line">
          <text class="field__label">省份</text>
          <input v-model="form.province" class="field__input" type="text" placeholder="省 / 自治区" placeholder-class="field__ph" />
        </view>
        <view class="field hui-row-line">
          <text class="field__label">城市</text>
          <input v-model="form.city" class="field__input" type="text" placeholder="市" placeholder-class="field__ph" />
        </view>
        <view class="field hui-row-line">
          <text class="field__label">区 / 县</text>
          <input v-model="form.district" class="field__input" type="text" placeholder="选填" placeholder-class="field__ph" />
        </view>
        <view class="field hui-row-line">
          <text class="field__label">详细地址</text>
          <input v-model="form.detail" class="field__input" type="text" placeholder="街道、门牌号" placeholder-class="field__ph" />
        </view>
        <view class="field">
          <text class="field__label">邮编</text>
          <input v-model="form.postalCode" class="field__input" type="number" placeholder="选填" placeholder-class="field__ph" />
        </view>
        <view class="field field--switch">
          <text class="field__label">设为默认</text>
          <switch :checked="form.isDefault" color="#fb7299" @change="onDefaultChange" />
        </view>

        <view class="sheet__ops">
          <view class="sheet__ghost" hover-class="hui-press" @tap="closeForm">取消</view>
          <view class="sheet__save" :class="{ 'is-busy': saving }" hover-class="hui-press-dark" @tap="save">
            {{ saving ? '保存中' : '保存' }}
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { deleteAddress, listAddresses, saveAddress, type MallAddress } from '@/api/mall';
import { navigateBack } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

/** 确认页以 select=1 进入挑选模式，选中后通过事件回传整条地址。 */
const ADDRESS_PICKED_EVENT = 'mall:address-picked';

const addresses = ref<MallAddress[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const selectMode = ref(false);

const formVisible = ref(false);
const saving = ref(false);
const editingId = ref('');
const form = reactive({
  receiverName: '',
  phone: '',
  province: '',
  city: '',
  district: '',
  detail: '',
  postalCode: '',
  isDefault: false,
});

function fullAddress(addr: MallAddress): string {
  return `${addr.province}${addr.city}${addr.district ?? ''}${addr.detail}`;
}

async function loadList(): Promise<void> {
  state.value = 'loading';
  try {
    addresses.value = await listAddresses();
    state.value = addresses.value.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function pick(addr: MallAddress): void {
  if (!selectMode.value) {
    return;
  }

  uni.$emit(ADDRESS_PICKED_EVENT, addr);
  navigateBack();
}

function openForm(addr: MallAddress | null): void {
  editingId.value = addr?.id ?? '';
  form.receiverName = addr?.receiverName ?? '';
  form.phone = addr?.phone ?? '';
  form.province = addr?.province ?? '';
  form.city = addr?.city ?? '';
  form.district = addr?.district ?? '';
  form.detail = addr?.detail ?? '';
  form.postalCode = addr?.postalCode ?? '';
  form.isDefault = addr?.isDefault ?? addresses.value.length === 0;
  formVisible.value = true;
}

function closeForm(): void {
  formVisible.value = false;
}

/** uni 的类型声明覆盖不到 switch 的 change 事件，只能从 Event 上取 detail。 */
function onDefaultChange(event: Event): void {
  const switchEvent = event as unknown as { detail: { value: boolean } };
  form.isDefault = switchEvent.detail.value;
}

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }

  if (!form.receiverName.trim() || !form.phone.trim() || !form.province.trim() || !form.city.trim() || !form.detail.trim()) {
    showToast('收货人、手机号、省、市、详细地址都要填写');
    return;
  }

  saving.value = true;
  try {
    await saveAddress({
      id: editingId.value || null,
      receiverName: form.receiverName.trim(),
      phone: form.phone.trim(),
      province: form.province.trim(),
      city: form.city.trim(),
      district: form.district.trim() || undefined,
      detail: form.detail.trim(),
      postalCode: form.postalCode.trim() || undefined,
      isDefault: form.isDefault,
    });
    formVisible.value = false;
    showToast('地址已保存');
    await loadList();
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    saving.value = false;
  }
}

async function remove(addr: MallAddress): Promise<void> {
  if (!(await showConfirm(`删除「${addr.receiverName} ${addr.phone}」的收货地址？`))) {
    return;
  }

  try {
    await deleteAddress(addr.id);
    showToast('已删除');
    await loadList();
  } catch (error) {
    toastError(error, '删除失败');
  }
}

onLoad((query) => {
  selectMode.value = query?.select === '1';
});

onShow(() => {
  void loadList();
});

onPullDownRefresh(async () => {
  await loadList();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.rows {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.row {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__phone {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__default {
    margin-left: auto;
  }

  &__addr {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-xs;
    padding-top: $hui-spacing-xs;
    border-top: $hui-hairline;
  }

  &__pick {
    margin-right: auto;
    height: 64rpx;
    line-height: 60rpx;
    color: $hui-color-primary-text;
  }

  &__op {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-sm;
  }

  &__op-icon {
    margin-right: $hui-spacing-xs;
  }

  &__op-text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__op--danger &__op-text {
    color: $hui-color-danger;
  }
}

.footer-space {
  height: 180rpx;
}

.bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }
}

.sheet-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  align-items: flex-end;
  background: rgba(26, 28, 33, 0.45);
}

.sheet {
  width: 100%;
  max-height: 85vh;
  overflow-y: auto;
  padding: $hui-spacing-md $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-md} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-radius: $hui-radius-xl $hui-radius-xl 0 0;
  box-shadow: $hui-shadow-pop;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__ops {
    display: flex;
    margin-top: $hui-spacing-md;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-pill;
  }

  &__save {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &.is-busy {
      background: $hui-color-primary-dark;
    }
  }
}

.field {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;

  &--switch {
    justify-content: space-between;
  }

  &__label {
    flex-shrink: 0;
    width: 160rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__ph {
    color: $hui-text-color-placeholder;
  }
}
</style>
