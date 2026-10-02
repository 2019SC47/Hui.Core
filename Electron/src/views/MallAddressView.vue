<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, Edit, Plus } from '@element-plus/icons-vue';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { MallAddressDto, MallCountryDto, MallRegionDto, SaveMallAddressInput } from '@/types/mall';

/** 收货地址：国家 → 省 → 市 → 区 四级区域联动，数据对齐 Core /v1/mall/addresses */

const countries = ref<MallCountryDto[]>([]);
const regionsByParent = new Map<string, MallRegionDto[]>();

const items = ref<MallAddressDto[]>([]);
const loading = ref(true);
const failed = ref(false);

const dialogVisible = ref(false);
const saving = ref(false);
const editingId = ref<string | null>(null);

const form = reactive<SaveMallAddressInput>({
  receiverName: '',
  phone: '',
  countryId: null,
  provinceRegionId: null,
  cityRegionId: null,
  districtRegionId: null,
  province: null,
  city: null,
  district: null,
  detail: '',
  postalCode: null,
  isDefault: false,
});

const provinceOptions = ref<MallRegionDto[]>([]);
const cityOptions = ref<MallRegionDto[]>([]);
const districtOptions = ref<MallRegionDto[]>([]);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    items.value = await mallApi.getAddresses();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadRegions(parentId: string): Promise<MallRegionDto[]> {
  const cached = regionsByParent.get(parentId);
  if (cached) return cached;
  const list = await mallApi.getRegions(undefined, parentId);
  regionsByParent.set(parentId, list);
  return list;
}

async function openCreate() {
  editingId.value = null;
  Object.assign(form, {
    id: null,
    receiverName: '',
    phone: '',
    countryId: countries.value[0]?.id ?? null,
    provinceRegionId: null,
    cityRegionId: null,
    districtRegionId: null,
    province: null,
    city: null,
    district: null,
    detail: '',
    postalCode: null,
    isDefault: false,
  });
  provinceOptions.value = [];
  cityOptions.value = [];
  districtOptions.value = [];
  await refreshProvinces();
  dialogVisible.value = true;
}

async function openEdit(item: MallAddressDto) {
  editingId.value = item.id;
  Object.assign(form, {
    id: item.id,
    receiverName: item.receiverName,
    phone: item.phone,
    countryId: item.countryId,
    provinceRegionId: item.provinceRegionId,
    cityRegionId: item.cityRegionId,
    districtRegionId: item.districtRegionId,
    province: item.province,
    city: item.city,
    district: item.district,
    detail: item.detail,
    postalCode: item.postalCode,
    isDefault: item.isDefault,
  });
  provinceOptions.value = [];
  cityOptions.value = [];
  districtOptions.value = [];
  if (item.countryId) {
    // 省级 parentId 为空，按国家加载；市/区按父级 Id 加载
    provinceOptions.value = await mallApi.getRegions(item.countryId, undefined);
    if (item.provinceRegionId) cityOptions.value = await loadRegions(item.provinceRegionId);
    if (item.cityRegionId) districtOptions.value = await loadRegions(item.cityRegionId);
  }
  dialogVisible.value = true;
}

async function refreshProvinces() {
  if (!form.countryId) {
    provinceOptions.value = [];
    return;
  }
  // 省级的 parentId 为空，无法用缓存键区分国家，直接按国家请求
  provinceOptions.value = await mallApi.getRegions(form.countryId, undefined);
}

async function onCountryChange() {
  form.provinceRegionId = null;
  form.cityRegionId = null;
  form.districtRegionId = null;
  form.province = null;
  form.city = null;
  form.district = null;
  cityOptions.value = [];
  districtOptions.value = [];
  await refreshProvinces();
}

async function onProvinceChange() {
  form.cityRegionId = null;
  form.districtRegionId = null;
  form.city = null;
  form.district = null;
  cityOptions.value = form.provinceRegionId ? await loadRegions(form.provinceRegionId) : [];
  districtOptions.value = [];
  form.province = provinceOptions.value.find((r) => r.id === form.provinceRegionId)?.name ?? null;
}

async function onCityChange() {
  form.districtRegionId = null;
  form.district = null;
  districtOptions.value = form.cityRegionId ? await loadRegions(form.cityRegionId) : [];
  form.city = cityOptions.value.find((r) => r.id === form.cityRegionId)?.name ?? null;
}

function onDistrictChange() {
  form.district = districtOptions.value.find((r) => r.id === form.districtRegionId)?.name ?? null;
}

async function submit() {
  if (!form.receiverName.trim()) {
    ElMessage.warning('请填写收货人姓名');
    return;
  }
  if (!form.phone.trim()) {
    ElMessage.warning('请填写联系电话');
    return;
  }
  if (!form.detail.trim()) {
    ElMessage.warning('请填写详细地址');
    return;
  }
  saving.value = true;
  try {
    await mallApi.saveAddress({ ...form });
    ElMessage.success(editingId.value ? '地址已更新' : '地址已保存');
    dialogVisible.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}

async function removeItem(item: MallAddressDto) {
  try {
    await ElMessageBox.confirm(`删除「${item.receiverName}」的收货地址？`, '删除地址', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await mallApi.deleteAddress(item.id);
  items.value = items.value.filter((entry) => entry.id !== item.id);
  ElMessage.success('已删除');
}

function fullAddress(item: MallAddressDto): string {
  return [item.province, item.city, item.district, item.detail].filter(Boolean).join(' ');
}

onMounted(async () => {
  void load();
  try {
    countries.value = await mallApi.getCountries();
  } catch {
    // 国家列表加载失败时表单仍可填写省市区以外的字段
  }
});
</script>

<template>
  <div class="mall-address-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">收货地址</h2>
          <p class="page-subtitle">下单时从此处选择收货信息</p>
        </div>
        <div class="head-actions">
          <el-button size="small" @click="$router.back()">返回</el-button>
          <el-button type="primary" size="small" :icon="Plus" @click="openCreate">新增地址</el-button>
        </div>
      </header>

      <StateLoading v-if="loading" :rows="3" />
      <StateError v-else-if="failed" description="地址加载失败" @retry="load" />
      <StateEmpty v-else-if="!items.length" description="还没有收货地址" />
      <ul v-else class="address-list">
        <li v-for="item in items" :key="item.id" class="address-item">
          <div class="item-main">
            <div class="item-top">
              <span class="receiver">{{ item.receiverName }}</span>
              <span class="phone">{{ item.phone }}</span>
              <span v-if="item.isDefault" class="default-tag">默认</span>
            </div>
            <p class="address-text">{{ fullAddress(item) }}</p>
            <span v-if="item.postalCode" class="postal">邮编 {{ item.postalCode }}</span>
          </div>
          <div class="item-actions">
            <el-button size="small" :icon="Edit" circle @click="openEdit(item)" />
            <el-button size="small" type="danger" plain :icon="Delete" circle @click="removeItem(item)" />
          </div>
        </li>
      </ul>

      <el-dialog v-model="dialogVisible" :title="editingId ? '编辑地址' : '新增地址'" width="480px">
        <el-form label-width="72px" @submit.prevent>
          <el-form-item label="收货人" required>
            <el-input v-model="form.receiverName" maxlength="100" placeholder="收货人姓名" />
          </el-form-item>
          <el-form-item label="联系电话" required>
            <el-input v-model="form.phone" maxlength="30" placeholder="手机号或座机" />
          </el-form-item>
          <el-form-item v-if="countries.length" label="国家/地区">
            <el-select v-model="form.countryId" placeholder="选择国家" @change="onCountryChange">
              <el-option v-for="c in countries" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="provinceOptions.length" label="省份">
            <el-select v-model="form.provinceRegionId" placeholder="选择省份" @change="onProvinceChange">
              <el-option v-for="r in provinceOptions" :key="r.id" :label="r.name" :value="r.id" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="cityOptions.length" label="城市">
            <el-select v-model="form.cityRegionId" placeholder="选择城市" @change="onCityChange">
              <el-option v-for="r in cityOptions" :key="r.id" :label="r.name" :value="r.id" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="districtOptions.length" label="区县">
            <el-select v-model="form.districtRegionId" placeholder="选择区县" @change="onDistrictChange">
              <el-option v-for="r in districtOptions" :key="r.id" :label="r.name" :value="r.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="详细地址" required>
            <el-input v-model="form.detail" type="textarea" :rows="2" maxlength="300" placeholder="街道、门牌号等" />
          </el-form-item>
          <el-form-item label="邮编">
            <el-input v-model="form.postalCode" maxlength="20" placeholder="选填" />
          </el-form-item>
          <el-form-item label="设为默认">
            <el-switch v-model="form.isDefault" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
        </template>
      </el-dialog>
    </div>
  </div>
</template>

<style scoped>
.mall-address-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  gap: 8px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.address-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.address-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.item-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.item-top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.receiver {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.phone {
  font-size: 13px;
  color: var(--text-secondary);
}

.default-tag {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9, rgba(251, 114, 153, 0.1));
  color: var(--el-color-primary);
  font-size: 11px;
}

.address-text {
  margin: 0;
  font-size: 13px;
  color: var(--text-regular);
  line-height: 1.6;
}

.postal {
  font-size: 11px;
  color: var(--text-placeholder);
}

.item-actions {
  flex: none;
  display: flex;
  gap: 8px;
}
</style>
