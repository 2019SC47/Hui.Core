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
          <input
            v-model="form.receiverName"
            class="field__input"
            type="text"
            :maxlength="FIELD_LIMIT.receiverName"
            placeholder="姓名"
            placeholder-class="field__ph"
          />
        </view>
        <view class="field hui-row-line">
          <text class="field__label">手机号</text>
          <input
            v-model="form.phone"
            class="field__input"
            type="number"
            :maxlength="FIELD_LIMIT.phone"
            placeholder="手机号"
            placeholder-class="field__ph"
          />
        </view>

        <!-- 行政区划：国家 + 省 / 市 / 区县逐级级联，数据全部来自服务端字典 -->
        <text class="section-caption">所在地区</text>

        <view v-if="countryStatus === 'loading'" class="hint">
          <text class="hint__text">加载国家列表中…</text>
        </view>
        <view v-else-if="countryStatus === 'error'" class="hint hint--error">
          <text class="hint__text">{{ countryError }}</text>
          <text class="hint__action" hover-class="hui-press" @tap="loadCountries">重新加载</text>
        </view>
        <view v-else-if="countryStatus === 'empty'" class="hint">
          <text class="hint__text">服务端暂未配置可选国家，暂时无法新增或修改地址。</text>
        </view>

        <template v-else>
          <picker
            class="field hui-row-line"
            mode="selector"
            :range="countryOptions"
            range-key="name"
            :value="countryIndex"
            @change="onCountryChange"
          >
            <view class="picker-field">
              <text class="field__label">国家 / 地区</text>
              <text class="picker-field__value" :class="{ 'field__ph': !selectedCountryName }">
                {{ selectedCountryName || '请选择国家 / 地区' }}
              </text>
              <view class="hui-icon is-sm hui-icon--chevron-down" />
            </view>
          </picker>

          <template v-if="form.countryId">
            <view class="picker-field-wrap">
              <picker
                class="field hui-row-line"
                mode="selector"
                :range="cascade.provinceLayer.options"
                range-key="name"
                :value="indexInLayer(cascade.provinceLayer.options, cascade.province.id)"
                :disabled="cascade.provinceLayer.loading || !cascade.provinceLayer.options.length"
                @change="onProvinceChange"
              >
                <view class="picker-field">
                  <text class="field__label">省 / 市</text>
                  <text class="picker-field__value" :class="{ 'field__ph': !cascade.province.name }">
                    {{ layerValueText(cascade.provinceLayer, cascade.province.name, '请选择省 / 直辖市') }}
                  </text>
                  <view class="hui-icon is-sm hui-icon--chevron-down" />
                </view>
              </picker>
              <text v-if="cascade.provinceLayer.error" class="inline-error" @tap="reloadCascadeLayer('province')">
                {{ cascade.provinceLayer.error }}，点击重试
              </text>
            </view>

            <view v-if="form.provinceRegionId" class="picker-field-wrap">
              <picker
                class="field hui-row-line"
                mode="selector"
                :range="cascade.cityLayer.options"
                range-key="name"
                :value="indexInLayer(cascade.cityLayer.options, cascade.city.id)"
                :disabled="cascade.cityLayer.loading || !cascade.cityLayer.options.length"
                @change="onCityChange"
              >
                <view class="picker-field">
                  <text class="field__label">城市</text>
                  <text class="picker-field__value" :class="{ 'field__ph': !cascade.city.name }">
                    {{ layerValueText(cascade.cityLayer, cascade.city.name, '请选择城市') }}
                  </text>
                  <view class="hui-icon is-sm hui-icon--chevron-down" />
                </view>
              </picker>
              <text v-if="cascade.cityLayer.error" class="inline-error" @tap="reloadCascadeLayer('city')">
                {{ cascade.cityLayer.error }}，点击重试
              </text>
            </view>

            <view v-if="form.cityRegionId" class="picker-field-wrap">
              <picker
                class="field hui-row-line"
                mode="selector"
                :range="cascade.districtLayer.options"
                range-key="name"
                :value="indexInLayer(cascade.districtLayer.options, cascade.district.id)"
                :disabled="cascade.districtLayer.loading || !cascade.districtLayer.options.length"
                @change="onDistrictChange"
              >
                <view class="picker-field">
                  <text class="field__label">区 / 县</text>
                  <text class="picker-field__value" :class="{ 'field__ph': !cascade.district.name }">
                    {{ layerValueText(cascade.districtLayer, cascade.district.name, '请选择区 / 县（选填）') }}
                  </text>
                  <view class="hui-icon is-sm hui-icon--chevron-down" />
                </view>
              </picker>
              <text v-if="cascade.districtLayer.error" class="inline-error" @tap="reloadCascadeLayer('district')">
                {{ cascade.districtLayer.error }}，点击重试
              </text>
            </view>
          </template>
        </template>

        <view class="field hui-row-line">
          <text class="field__label">详细地址</text>
          <input
            v-model="form.detail"
            class="field__input"
            type="text"
            :maxlength="FIELD_LIMIT.detail"
            placeholder="街道、门牌号"
            placeholder-class="field__ph"
          />
        </view>
        <view class="field">
          <text class="field__label">邮编</text>
          <input
            v-model="form.postalCode"
            class="field__input"
            type="text"
            :maxlength="FIELD_LIMIT.postalCode"
            placeholder="选填"
            placeholder-class="field__ph"
          />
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
import { computed, reactive, ref } from 'vue';
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import {
  deleteAddress,
  listAddresses,
  listCountries,
  listRegions,
  saveAddress,
  type MallAddress,
  type MallCountry,
} from '@/api/mall';
import { RegionCascade, classifyCountryLoad, type CascadeLayer, type CountryLoadStatus } from '@/utils/region-cascade';
import { navigateBack } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

/** 确认页以 select=1 进入挑选模式，选中后通过事件回传整条地址。 */
const ADDRESS_PICKED_EVENT = 'mall:address-picked';

/** 字段长度与服务端 SaveMallAddressInput 的 StringLength 一致。 */
const FIELD_LIMIT = {
  receiverName: 100,
  phone: 30,
  detail: 300,
  postalCode: 20,
} as const;

const addresses = ref<MallAddress[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const selectMode = ref(false);

const formVisible = ref(false);
const saving = ref(false);
const editingId = ref('');

/** 级联只放区划数据；收货人 / 电话 / 文本细节仍走本地表单。 */
const cascade = reactive(new RegionCascade((query) => listRegions(query)));

const form = reactive({
  receiverName: '',
  phone: '',
  countryId: '',
  provinceRegionId: '',
  cityRegionId: '',
  detail: '',
  postalCode: '',
  isDefault: false,
});

const countryOptions = ref<MallCountry[]>([]);
const countryStatus = ref<CountryLoadStatus>('loading');
const countryError = ref('加载失败');
let countriesLoaded = false;

const fullCountryOptions = computed(() => countryOptions.value);
const countryIndex = computed(() => {
  const idx = fullCountryOptions.value.findIndex((option) => option.id === form.countryId);

  return idx < 0 ? 0 : idx;
});
const selectedCountryName = computed(
  () => fullCountryOptions.value.find((option) => option.id === form.countryId)?.name ?? ''
);

function fullAddress(addr: MallAddress): string {
  return `${addr.province}${addr.city}${addr.district ?? ''}${addr.detail}`;
}

function indexInLayer(options: Array<{ id: string }>, id: string | null): number {
  if (!id) {
    return 0;
  }
  const idx = options.findIndex((option) => option.id === id);

  return idx < 0 ? 0 : idx;
}

/** 列表还没拉出来或未加载成功时给出状态文案，而不是显示一个空白选择框假装可选。 */
function layerValueText(layer: CascadeLayer, selectedName: string, placeholder: string): string {
  if (selectedName) {
    return selectedName;
  }
  if (layer.loading) {
    return '加载中…';
  }
  if (layer.error) {
    return '加载失败，点击下方重试';
  }
  if (layer.loaded && !layer.options.length) {
    return '该上级暂无可选区划';
  }

  return placeholder;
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

async function loadCountries(): Promise<void> {
  countryStatus.value = 'loading';
  countryError.value = '加载失败';
  try {
    const rows = await listCountries();
    const classified = classifyCountryLoad(null, rows);
    countryOptions.value = rows;
    countryStatus.value = classified.status;
    countriesLoaded = rows.length > 0;
  } catch (error) {
    countryError.value = error instanceof Error && error.message ? error.message : '加载失败';
    countryStatus.value = 'error';
  }
}

function pick(addr: MallAddress): void {
  if (!selectMode.value) {
    return;
  }

  uni.$emit(ADDRESS_PICKED_EVENT, addr);
  navigateBack();
}

async function openForm(addr: MallAddress | null): Promise<void> {
  editingId.value = addr?.id ?? '';
  form.receiverName = addr?.receiverName ?? '';
  form.phone = addr?.phone ?? '';
  form.detail = addr?.detail ?? '';
  form.postalCode = addr?.postalCode ?? '';
  form.isDefault = addr?.isDefault ?? addresses.value.length === 0;
  formVisible.value = true;

  if (!countriesLoaded && countryStatus.value !== 'loading') {
    await loadCountries();
  }

  await resetCascadeFor(addr);
}

/**
 * 重置级联到目标地址：新地址清空；编辑有区划 id 的按 id 逐层懒加载回显，
 * 老数据没有区划 id 时留在「未选国家」态，要求用户重新选择，不拿文本硬塞进级联。
 */
async function resetCascadeFor(addr: MallAddress | null): Promise<void> {
  form.countryId = '';
  form.provinceRegionId = '';
  form.cityRegionId = '';

  if (!addr) {
    await cascade.setCountry(null);

    return;
  }

  if (!addr.countryId) {
    // 老地址只有自由文本没有区划：清空级联，交给用户重新选；不清 addr 字段以免误导已保存内容被丢。
    await cascade.setCountry(null);

    return;
  }

  form.countryId = addr.countryId;
  await cascade.hydrate({
    countryId: addr.countryId,
    provinceId: addr.provinceRegionId,
    provinceName: addr.province ?? '',
    cityId: addr.cityRegionId,
    cityName: addr.city ?? '',
    districtId: addr.districtRegionId,
    districtName: addr.district ?? '',
  });
  form.provinceRegionId = cascade.province.id ?? '';
  form.cityRegionId = cascade.city.id ?? '';
}

function closeForm(): void {
  formVisible.value = false;
}

function onCountryChange(event: Event): void {
  const index = pickerIndex(event);
  const option = fullCountryOptions.value[index];
  if (!option) {
    return;
  }
  form.countryId = option.id;
  form.provinceRegionId = '';
  form.cityRegionId = '';
  void cascade.setCountry(option.id);
}

function onProvinceChange(event: Event): void {
  const index = pickerIndex(event);
  const option = cascade.provinceLayer.options[index];
  if (!option) {
    return;
  }
  form.provinceRegionId = option.id;
  form.cityRegionId = '';
  void cascade.setProvince(option.id, option.name);
}

function onCityChange(event: Event): void {
  const index = pickerIndex(event);
  const option = cascade.cityLayer.options[index];
  if (!option) {
    return;
  }
  form.cityRegionId = option.id;
  void cascade.setCity(option.id, option.name);
}

function onDistrictChange(event: Event): void {
  const index = pickerIndex(event);
  const option = cascade.districtLayer.options[index];
  if (!option) {
    return;
  }
  cascade.setDistrict(option.id, option.name);
}

function reloadCascadeLayer(level: 'province' | 'city' | 'district'): void {
  if (level === 'province') {
    void cascade.setCountry(form.countryId);
  } else if (level === 'city') {
    void cascade.setProvince(form.provinceRegionId, cascade.province.name);
  } else {
    void cascade.setCity(form.cityRegionId, cascade.city.name);
  }
}

function pickerIndex(event: Event): number {
  const detail = (event as unknown as { detail?: { value?: number | string } }).detail;
  const value = detail?.value;

  return typeof value === 'number' ? value : Number(value ?? 0);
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

  if (!form.receiverName.trim() || !form.phone.trim() || !form.detail.trim()) {
    showToast('收货人、手机号、详细地址都要填写');
    return;
  }

  if (!form.countryId || !cascade.province.id || !cascade.city.id) {
    showToast('请选择国家 / 地区和省、市');
    return;
  }

  const payload = cascade.toPayload();
  saving.value = true;
  try {
    await saveAddress({
      id: editingId.value || null,
      receiverName: form.receiverName.trim(),
      phone: form.phone.trim(),
      countryId: payload.countryId,
      provinceRegionId: payload.provinceRegionId,
      cityRegionId: payload.cityRegionId,
      districtRegionId: payload.districtRegionId,
      province: payload.province,
      city: payload.city,
      district: payload.district || undefined,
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

.section-caption {
  display: block;
  margin: $hui-spacing-sm 0 $hui-spacing-xs;
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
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

.picker-field {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: $hui-tap-height;

  &__value {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    text-align: right;
    color: $hui-text-color;
  }
}

.picker-field-wrap {
  display: block;
}

.inline-error {
  display: block;
  padding: $hui-spacing-xs 0;
  font-size: $hui-font-size-xs;
  text-align: right;
  color: $hui-color-danger;
}

.hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-sm 0;

  &__text {
    flex: 1;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &--error &__text {
    color: $hui-color-danger;
  }

  &__action {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
  }
}
</style>
