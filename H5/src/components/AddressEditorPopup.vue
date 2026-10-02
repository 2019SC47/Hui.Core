<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import type { MallAddressDto, SaveMallAddressInput } from '@/types/shop';
import { RegionCascade, type CountryOption, type RegionOption } from '@/utils/addressRegions';

const props = defineProps<{ show: boolean; address: MallAddressDto | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [id: string] }>();

const saving = ref(false);
const mode = ref<'region' | 'manual'>('region');

const form = reactive({
  receiverName: '',
  phone: '',
  detail: '',
  postalCode: '',
  isDefault: false,
  // 手动填写兜底用的自由文本，与服务端文本字段一一对应
  province: '',
  city: '',
  district: '',
});

const cascade = reactive(
  new RegionCascade(async ({ countryId, parentId }) => {
    const list = await mallApi.getRegions(countryId ?? undefined, parentId ?? undefined);
    return list.map((item) => ({ id: item.id, parentId: item.parentId, level: item.level, name: item.name }));
  }),
);

const countryColumns = ref<{ text: string; value: string }[]>([]);
const pickerLevel = ref<'country' | 'province' | 'city' | 'district' | null>(null);
const pickerShow = ref(false);
const countriesLoading = ref(false);

function toColumns(list: RegionOption[] | CountryOption[]): { text: string; value: string }[] {
  return list.map((item) => ({ text: item.name, value: item.id }));
}

/** 每次国家列表变化同步 picker 列 */
function syncCountryColumns() {
  countryColumns.value = toColumns(cascade.countries);
}

async function loadCountries() {
  countriesLoading.value = true;
  await cascade.loadCountries(async () => {
    const list = await mallApi.getCountries();
    return list.map((item) => ({ id: item.id, name: item.name }));
  });
  syncCountryColumns();
  countriesLoading.value = false;
}

watch(
  () => props.show,
  async (open) => {
    if (!open) {
      return;
    }
    const target = props.address;
    form.receiverName = target?.receiverName ?? '';
    form.phone = target?.phone ?? '';
    form.detail = target?.detail ?? '';
    form.postalCode = target?.postalCode ?? '';
    form.isDefault = target?.isDefault ?? false;
    form.province = '';
    form.city = '';
    form.district = '';

    // 有 countryId 或任一级 regionId 视为行政区划数据，走级联回填；
    // 只有文本名（历史地址）时进手动模式，避免把已存在的名称显示成空。
    const hasRegion = Boolean(
      target && (target.countryId || target.provinceRegionId || target.cityRegionId || target.districtRegionId),
    );
    if (target && !hasRegion) {
      mode.value = 'manual';
      form.province = target.province ?? '';
      form.city = target.city ?? '';
      form.district = target.district ?? '';
      return;
    }

    mode.value = 'region';
    if (countriesLoading.value) {
      return;
    }
    await loadCountries();
    if (target && hasRegion) {
      await cascade.backfill({
        countryId: target.countryId ?? null,
        provinceId: target.provinceRegionId ?? null,
        cityId: target.cityRegionId ?? null,
        districtId: target.districtRegionId ?? null,
        province: target.province ?? '',
        city: target.city ?? '',
        district: target.district ?? '',
      });
    }
  },
);

function openPicker(level: 'country' | 'province' | 'city' | 'district') {
  if (level === 'province' && !cascade.selection.countryId) {
    showToast('请先选择国家');
    return;
  }
  if (level === 'city' && !cascade.selection.provinceId) {
    showToast('请先选择省/州');
    return;
  }
  if (level === 'district' && !cascade.selection.cityId) {
    showToast('请先选择城市');
    return;
  }
  pickerLevel.value = level;
  pickerShow.value = true;
}

async function onPickerConfirm({ selectedValues }: { selectedValues: (string | number)[] }) {
  const value = String(selectedValues[0] ?? '');
  pickerShow.value = false;
  if (!value) {
    return;
  }
  switch (pickerLevel.value) {
    case 'country':
      await cascade.selectCountry(value);
      break;
    case 'province':
      await cascade.selectProvince(value);
      break;
    case 'city':
      await cascade.selectCity(value);
      break;
    case 'district':
      cascade.selectDistrict(value);
      break;
  }
}

async function clearDistrict() {
  cascade.selectDistrict(null);
}

function buildInput(): SaveMallAddressInput | null {
  const base = {
    id: props.address?.id ?? null,
    receiverName: form.receiverName.trim(),
    phone: form.phone.trim(),
    detail: form.detail.trim(),
    postalCode: form.postalCode.trim() || null,
    isDefault: form.isDefault,
  };

  if (mode.value === 'manual') {
    const province = form.province.trim();
    const city = form.city.trim();
    if (!province || !city) {
      return null;
    }
    return {
      ...base,
      province,
      city,
      district: form.district.trim() || null,
    };
  }

  if (!cascade.canSubmitRegion()) {
    return null;
  }
  const region = cascade.toSaveFields();
  return {
    ...base,
    countryId: region.countryId,
    provinceRegionId: region.provinceRegionId,
    cityRegionId: region.cityRegionId,
    districtRegionId: region.districtRegionId,
    province: region.province,
    city: region.city,
    district: region.district,
  };
}

async function submit() {
  if (saving.value) {
    return;
  }
  if (!form.receiverName.trim()) {
    showToast('请填写收货人');
    return;
  }
  if (!form.phone.trim()) {
    showToast('请填写联系电话');
    return;
  }
  if (!form.detail.trim()) {
    showToast('请填写详细地址');
    return;
  }
  const input = buildInput();
  if (!input) {
    showToast(mode.value === 'region' ? '请选择国家、省、市' : '请填写省和市');
    return;
  }
  saving.value = true;
  try {
    const id = await mallApi.saveAddress(input);
    showToast('已保存');
    emit('saved', id);
    emit('update:show', false);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    safe-area-inset-bottom
    @update:show="emit('update:show', $event)"
  >
    <div class="ae">
      <div class="ae-head">
        <span class="ae-title">{{ address ? '编辑地址' : '新增地址' }}</span>
        <van-icon name="cross" class="ae-close" @click="emit('update:show', false)" />
      </div>

      <div class="ae-mode">
        <span :class="['ae-mode-tab', { 'ae-mode-tab--on': mode === 'region' }]" @click="mode = 'region'">
          选择地区
        </span>
        <span :class="['ae-mode-tab', { 'ae-mode-tab--on': mode === 'manual' }]" @click="mode = 'manual'">
          手动填写
        </span>
      </div>

      <div class="ae-fields">
        <van-field v-model="form.receiverName" label="收货人" placeholder="姓名" maxlength="100" />
        <van-field v-model="form.phone" label="手机号" type="tel" placeholder="联系电话" maxlength="30" />

        <template v-if="mode === 'region'">
          <div v-if="cascade.countriesError" class="ae-error">
            <span>国家/地区字典加载失败</span>
            <van-button size="mini" type="primary" plain @click="loadCountries">重试</van-button>
          </div>

          <van-field
            readonly
            is-link
            label="国家/地区"
            :model-value="
              countryColumns.find((item) => item.value === cascade.selection.countryId)?.text || ''
            "
            placeholder="请选择国家/地区"
            @click="openPicker('country')"
          />
          <van-field
            readonly
            is-link
            label="省/州"
            :model-value="cascade.names.province"
            :placeholder="cascade.selection.countryId ? '请选择省/州' : '请先选国家/地区'"
            @click="openPicker('province')"
          />
          <van-field
            readonly
            is-link
            label="城市"
            :model-value="cascade.names.city"
            :placeholder="cascade.selection.provinceId ? '请选择城市' : '请先选省/州'"
            @click="openPicker('city')"
          />
          <van-field
            readonly
            is-link
            label="区/县"
            :model-value="cascade.names.district"
            placeholder="选填"
            @click="openPicker('district')"
          >
            <template #extra>
              <van-icon
                v-if="cascade.selection.districtId"
                name="clear"
                class="ae-clear"
                @click.stop="clearDistrict"
              />
            </template>
          </van-field>
        </template>

        <template v-else>
          <p class="ae-manual-tip">手动填写不校验行政区划，名称以你填写的文本为准。</p>
          <van-field v-model="form.province" label="省份" placeholder="如 广东省" maxlength="100" />
          <van-field v-model="form.city" label="城市" placeholder="如 深圳市" maxlength="100" />
          <van-field v-model="form.district" label="区县" placeholder="如 南山区" maxlength="100" />
        </template>

        <van-field
          v-model="form.detail"
          label="详细地址"
          type="textarea"
          rows="2"
          autosize
          placeholder="街道、门牌号"
          maxlength="300"
        />
        <van-field v-model="form.postalCode" label="邮编" placeholder="选填" maxlength="20" />
        <van-cell title="设为默认地址" center>
          <template #right-icon>
            <van-switch v-model="form.isDefault" size="20" />
          </template>
        </van-cell>
      </div>

      <div class="ae-actions">
        <van-button block round type="primary" :loading="saving" @click="submit">保存</van-button>
      </div>
    </div>
  </van-popup>

  <van-popup v-model:show="pickerShow" position="bottom" round safe-area-inset-bottom>
    <van-picker
      :columns="
        pickerLevel === 'country'
          ? countryColumns
          : pickerLevel === 'province'
            ? toColumns(cascade.provinces)
            : pickerLevel === 'city'
              ? toColumns(cascade.cities)
              : toColumns(cascade.districts)
      "
      :model-value="
        pickerLevel === 'country'
          ? [cascade.selection.countryId ?? '']
          : pickerLevel === 'province'
            ? [cascade.selection.provinceId ?? '']
            : pickerLevel === 'city'
              ? [cascade.selection.cityId ?? '']
              : [cascade.selection.districtId ?? '']
      "
      :title="
        pickerLevel === 'country'
          ? '选择国家/地区'
          : pickerLevel === 'province'
            ? '选择省/州'
            : pickerLevel === 'city'
              ? '选择城市'
              : '选择区/县'
      "
      @cancel="pickerShow = false"
      @confirm="onPickerConfirm"
    />
  </van-popup>
</template>

<style scoped>
.ae {
  padding: var(--h5-gap-lg) 0 var(--h5-gap-md);
}

.ae-head {
  position: relative;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
  text-align: center;
}

.ae-title {
  font-size: 16px;
  font-weight: 600;
}

.ae-close {
  position: absolute;
  top: -2px;
  right: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.ae-mode {
  display: flex;
  gap: var(--h5-gap-md);
  padding: 0 var(--h5-gap-lg) var(--h5-gap-sm);
}

.ae-mode-tab {
  padding: 4px 14px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-btn);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.ae-mode-tab--on {
  border-color: var(--h5-primary);
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-weight: 600;
}

.ae-fields {
  max-height: 56vh;
  overflow-y: auto;
  border-top: 1px solid var(--h5-hairline);
}

.ae-manual-tip {
  margin: 0;
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.ae-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  background: var(--h5-fill);
  color: var(--h5-danger);
  font-size: 13px;
}

.ae-clear {
  color: var(--h5-text-tertiary);
  font-size: 16px;
}

.ae-actions {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}
</style>
