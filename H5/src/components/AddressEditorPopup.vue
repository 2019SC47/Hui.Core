<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import type { MallAddressDto } from '@/types/shop';

const props = defineProps<{ show: boolean; address: MallAddressDto | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [id: string] }>();

const saving = ref(false);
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

watch(
  () => props.show,
  (open) => {
    if (!open) {
      return;
    }
    const target = props.address;
    form.receiverName = target?.receiverName ?? '';
    form.phone = target?.phone ?? '';
    form.province = target?.province ?? '';
    form.city = target?.city ?? '';
    form.district = target?.district ?? '';
    form.detail = target?.detail ?? '';
    form.postalCode = target?.postalCode ?? '';
    form.isDefault = target?.isDefault ?? false;
  },
);

async function submit() {
  if (saving.value) {
    return;
  }
  if (!form.receiverName.trim()) {
    showToast('请填写收货人');
    return;
  }
  if (!/^1\d{10}$/.test(form.phone.trim())) {
    showToast('请填写正确的手机号');
    return;
  }
  if (!form.province.trim() || !form.city.trim()) {
    showToast('请填写省和市');
    return;
  }
  if (!form.detail.trim()) {
    showToast('请填写详细地址');
    return;
  }
  saving.value = true;
  try {
    const id = await mallApi.saveAddress({
      id: props.address?.id ?? null,
      receiverName: form.receiverName.trim(),
      phone: form.phone.trim(),
      province: form.province.trim(),
      city: form.city.trim(),
      district: form.district.trim() || null,
      detail: form.detail.trim(),
      postalCode: form.postalCode.trim() || null,
      isDefault: form.isDefault,
    });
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
      <div class="ae-fields">
        <van-field v-model="form.receiverName" label="收货人" placeholder="姓名" maxlength="50" />
        <van-field v-model="form.phone" label="手机号" type="tel" placeholder="11 位手机号" maxlength="11" />
        <van-field v-model="form.province" label="省份" placeholder="如 广东省" maxlength="50" />
        <van-field v-model="form.city" label="城市" placeholder="如 深圳市" maxlength="50" />
        <van-field v-model="form.district" label="区县" placeholder="如 南山区" maxlength="50" />
        <van-field
          v-model="form.detail"
          label="详细地址"
          type="textarea"
          rows="2"
          autosize
          placeholder="街道、门牌号"
          maxlength="200"
        />
        <van-field v-model="form.postalCode" label="邮编" placeholder="选填" maxlength="10" />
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

.ae-fields {
  max-height: 56vh;
  overflow-y: auto;
  border-top: 1px solid var(--h5-hairline);
}

.ae-actions {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}
</style>
