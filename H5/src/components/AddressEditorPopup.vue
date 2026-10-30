<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import { resolveErrorMessage } from '@/api/http';
import type { MallAddressDto, SaveMallAddressInput } from '@/types/shop';
import { RegionCascade, type RegionLayer, type RegionLevel, type RegionLevelStatus } from '@/utils/addressRegions';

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
    try {
      const list = await mallApi.getRegions(countryId ?? undefined, parentId ?? undefined);
      return list.map((item) => ({ id: item.id, parentId: item.parentId, level: item.level, name: item.name }));
    } catch (error) {
      // 拦截器负责 Toast，这里把服务端原文留给对应层级的行内失败态，失败不能被看成没有下级数据
      throw new Error(resolveErrorMessage(error));
    }
  }),
);

const countryColumns = computed(() => toColumns(cascade.countries));
const pickerLevel = ref<'country' | RegionLevel | null>(null);
const pickerShow = ref(false);
const countriesLoading = ref(false);

const regionLevels: RegionLevel[] = ['province', 'city', 'district'];

const levelLabel: Record<RegionLevel, string> = { province: '省/州', city: '城市', district: '区/县' };

/** 未选上级时的提示，与「加载中」「加载失败」「确实没有下级」区分开 */
const needParentLabel: Record<RegionLevel, string> = {
  province: '请先选国家/地区',
  city: '请先选省/州',
  district: '请先选城市',
};

/** 拉完确实为空是本仓正常情况（mall_region 无种子数据），必须写明而不是留空白列表 */
const emptyLabel: Record<'country' | RegionLevel, string> = {
  country: '暂无可选国家/地区',
  province: '该国家暂无可选行政区划',
  city: '该省份暂无可选行政区划',
  district: '该城市暂无可选行政区划',
};

function layerOf(level: RegionLevel): RegionLayer {
  if (level === 'province') {
    return cascade.provinceLayer;
  }
  return level === 'city' ? cascade.cityLayer : cascade.districtLayer;
}

function toColumns(list: { id: string; name: string }[]): { text: string; value: string }[] {
  return list.map((item) => ({ text: item.name, value: item.id }));
}

/** 某一行的占位文案：把该层状态直说给用户，失败和空不共用一句「请选择」 */
function fieldPlaceholder(level: RegionLevel): string {
  switch (cascade.layerStatus(level)) {
    case 'needParent':
      return needParentLabel[level];
    case 'loading':
      return `${levelLabel[level]}加载中…`;
    case 'error':
      return `${levelLabel[level]}加载失败`;
    case 'empty':
      return emptyLabel[level];
    default:
      return level === 'district' ? '选填' : `请选择${levelLabel[level]}`;
  }
}

/** Picker 当前层的四态：国家字典并入同一套显示口径 */
const pickerStatus = computed<RegionLevelStatus>(() => {
  const level = pickerLevel.value;
  if (!level) {
    return 'needParent';
  }
  if (level === 'country') {
    if (countriesLoading.value) {
      return 'loading';
    }
    if (cascade.countriesError) {
      return 'error';
    }
    return cascade.countries.length > 0 ? 'ready' : 'empty';
  }
  return cascade.layerStatus(level);
});

const pickerOptions = computed(() => {
  const level = pickerLevel.value;
  if (!level) {
    return [];
  }
  return level === 'country' ? toColumns(cascade.countries) : toColumns(layerOf(level).options);
});

const pickerValue = computed(() => {
  const level = pickerLevel.value;
  if (!level) {
    return [''];
  }
  const selection = cascade.selection;
  const pickedId =
    level === 'country'
      ? selection.countryId
      : level === 'province'
        ? selection.provinceId
        : level === 'city'
          ? selection.cityId
          : selection.districtId;
  return [pickedId ?? ''];
});

const pickerError = computed(() =>
  pickerLevel.value === 'country' ? '国家/地区字典加载失败' : pickerLevel.value ? layerOf(pickerLevel.value).error : '',
);

const pickerTitle = computed(() =>
  pickerLevel.value === 'country' || pickerLevel.value === null
    ? '选择国家/地区'
    : `选择${levelLabel[pickerLevel.value]}`,
);

async function loadCountries() {
  countriesLoading.value = true;
  try {
    await cascade.loadCountries(async () => {
      const list = await mallApi.getCountries();
      return list.map((item) => ({ id: item.id, name: item.name }));
    });
  } finally {
    countriesLoading.value = false;
  }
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

function openPicker(level: 'country' | RegionLevel) {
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

/** 重试只针对当前失败的那一层：按它上一次的查询重拉，一次点击一个请求 */
async function retryActiveLayer() {
  const level = pickerLevel.value;
  if (!level) {
    return;
  }
  if (level === 'country') {
    await loadCountries();
    return;
  }
  await cascade.retryLayer(level);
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
  } catch {
    // 保存失败留在弹层里修正，输入与所选地区都不动；文案已由拦截器提示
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
          <van-field
            readonly
            is-link
            label="国家/地区"
            :model-value="
              countryColumns.find((item) => item.value === cascade.selection.countryId)?.text || ''
            "
            :placeholder="countriesLoading ? '国家/地区加载中…' : '请选择国家/地区'"
            @click="openPicker('country')"
          />
          <div v-if="cascade.countriesError" class="ae-error">
            <span>国家/地区字典加载失败</span>
            <van-button size="mini" type="primary" plain @click="loadCountries">重试</van-button>
          </div>

          <template v-for="level in regionLevels" :key="level">
            <van-field
              readonly
              is-link
              :label="levelLabel[level]"
              :model-value="cascade.names[level]"
              :placeholder="fieldPlaceholder(level)"
              @click="openPicker(level)"
            >
              <template #extra>
                <van-icon
                  v-if="level === 'district' && cascade.selection.districtId"
                  name="clear"
                  class="ae-clear"
                  @click.stop="clearDistrict"
                />
              </template>
            </van-field>

            <div v-if="layerOf(level).error" class="ae-error">
              <span>{{ layerOf(level).error }}</span>
              <van-button size="mini" type="primary" plain @click="cascade.retryLayer(level)">重试</van-button>
            </div>
            <p v-else-if="cascade.layerStatus(level) === 'empty'" class="ae-level-tip">
              {{ emptyLabel[level] }}，可切到「手动填写」直接输入。
            </p>
          </template>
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
    <div v-if="pickerStatus === 'loading'" class="ae-picker-state">
      <van-loading size="20" />
      <span>{{ pickerTitle }}加载中…</span>
    </div>

    <div v-else-if="pickerStatus === 'error'" class="ae-picker-state">
      <span class="ae-picker-state--error">{{ pickerError }}</span>
      <van-button size="small" type="primary" plain @click="retryActiveLayer">重试</van-button>
      <van-button size="small" plain @click="pickerShow = false">关闭</van-button>
    </div>

    <div v-else-if="pickerStatus === 'empty'" class="ae-picker-state">
      <span>{{ pickerLevel ? emptyLabel[pickerLevel] : '' }}</span>
      <van-button size="small" plain @click="pickerShow = false">关闭</van-button>
    </div>

    <van-picker
      v-else
      :columns="pickerOptions"
      :model-value="pickerValue"
      :title="pickerTitle"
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

/* 层级列表拉完确实为空：这是 mall_region 无种子数据时的正常状态，要说清楚而不是给空白列表 */
.ae-level-tip {
  margin: 0;
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  background: var(--h5-fill);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

/* Picker 打开时的加载中 / 失败 / 空态面板，替代没有列可显示的空白 Picker */
.ae-picker-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-xl) var(--h5-gap-lg);
  color: var(--h5-text-secondary);
  font-size: 14px;
  text-align: center;
}

.ae-picker-state--error {
  color: var(--h5-danger);
}

.ae-clear {
  color: var(--h5-text-tertiary);
  font-size: 16px;
}

.ae-actions {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}
</style>
