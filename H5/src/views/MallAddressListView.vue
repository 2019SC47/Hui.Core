<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showConfirmDialog, showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import AddressEditorPopup from '@/components/AddressEditorPopup.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { MallAddressDto } from '@/types/shop';

const goBack = useNavBack();

const loading = ref(false);
const error = ref(false);
const addresses = ref<MallAddressDto[]>([]);
const editorOpen = ref(false);
const editing = ref<MallAddressDto | null>(null);
/** 设默认与删除都是整单写操作，连点会重复提交，用行级在途标记挡住 */
const savingId = ref<string | null>(null);
const removingId = ref<string | null>(null);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    addresses.value = await mallApi.getAddresses();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openNew() {
  editing.value = null;
  editorOpen.value = true;
}

function openEdit(address: MallAddressDto) {
  editing.value = address;
  editorOpen.value = true;
}

function fullAddress(address: MallAddressDto): string {
  return [address.country, address.province, address.city, address.district, address.detail]
    .filter(Boolean)
    .join(' ');
}

/** 无独立设默认接口：整行带 isDefault=true 重新提交，行政区划 id 必须一并回传，否则服务端按文本重建会丢关联 */
async function setDefault(address: MallAddressDto) {
  if (address.isDefault || savingId.value) {
    return;
  }

  savingId.value = address.id;
  try {
    await mallApi.saveAddress({
      id: address.id,
      receiverName: address.receiverName,
      phone: address.phone,
      countryId: address.countryId,
      provinceRegionId: address.provinceRegionId,
      cityRegionId: address.cityRegionId,
      districtRegionId: address.districtRegionId,
      province: address.province,
      city: address.city,
      district: address.district,
      detail: address.detail,
      postalCode: address.postalCode,
      isDefault: true,
    });
    showToast('已设为默认');
    await load();
  } catch {
    // 请求层已弹过失败提示；这里只负责复位，避免留下未处理的 rejection
  } finally {
    savingId.value = null;
  }
}

async function removeAddress(address: MallAddressDto) {
  if (removingId.value) {
    return;
  }

  try {
    await showConfirmDialog({
      title: '删除地址',
      message: `确定删除“${address.receiverName}”的收货地址吗？`,
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }

  removingId.value = address.id;
  try {
    await mallApi.deleteAddress(address.id);
    addresses.value = addresses.value.filter((item) => item.id !== address.id);
  } catch {
    // 删除失败保留记录，提示已由请求层给出
  } finally {
    removingId.value = null;
  }
}
</script>

<template>
  <div class="ad-page">
    <van-nav-bar title="收货地址" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="error"
      :empty="!loading && !error && addresses.length === 0"
      empty-text="还没有收货地址"
      @retry="load"
    >
      <div class="ad-list">
        <div v-for="address in addresses" :key="address.id" class="card ad-item">
          <div class="ad-item-head">
            <span class="ad-name">{{ address.receiverName }}</span>
            <span class="ad-phone num">{{ address.phone }}</span>
            <span v-if="address.isDefault" class="badge badge--member">默认</span>
          </div>
          <p class="ad-detail">{{ fullAddress(address) }}</p>
          <div class="ad-ops">
            <button
              v-if="!address.isDefault"
              type="button"
              class="ad-op"
              :disabled="savingId === address.id"
              @click="setDefault(address)"
            >
              {{ savingId === address.id ? '设置中…' : '设为默认' }}
            </button>
            <span v-else class="ad-op ad-op--cur">当前默认</span>
            <span class="ad-op-flex" />
            <button type="button" class="ad-op" @click="openEdit(address)">编辑</button>
            <button
              type="button"
              class="ad-op ad-op--danger"
              :disabled="removingId === address.id"
              @click="removeAddress(address)"
            >
              {{ removingId === address.id ? '删除中…' : '删除' }}
            </button>
          </div>
        </div>
      </div>
    </StateBlock>

    <div class="ad-foot">
      <van-button block round type="primary" @click="openNew">新增收货地址</van-button>
    </div>

    <AddressEditorPopup v-model:show="editorOpen" :address="editing" @saved="load" />
  </div>
</template>

<style scoped>
.ad-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) calc(80px + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.ad-list {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
}

.ad-item {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.ad-item-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.ad-name {
  font-size: 15px;
  font-weight: 600;
}

.ad-phone {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.ad-detail {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.ad-ops {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-lg);
  margin-top: var(--h5-gap-sm);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.ad-op-flex {
  flex: 1;
}

.ad-op {
  border: 0;
  background: none;
  padding: 4px 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.ad-op:active {
  color: var(--h5-primary);
}

/* 在途时按钮变灰，配合文案说明，避免连点重复提交 */
.ad-op:disabled {
  color: var(--h5-text-tertiary);
  cursor: not-allowed;
}

.ad-op--cur {
  color: var(--h5-text-tertiary);
}

.ad-op--danger:active {
  color: var(--h5-danger);
}

.ad-foot {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  padding: var(--h5-gap-sm) var(--h5-gap-lg) calc(var(--h5-gap-sm) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}
</style>
