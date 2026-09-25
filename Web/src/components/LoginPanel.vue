<script setup lang="ts">
import { reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';

import { useAuthStore } from '@/stores/auth';

const emit = defineEmits<{
  success: [];
}>();

const auth = useAuthStore();

const formRef = ref<FormInstance>();
const submitting = ref(false);
const form = reactive({
  account: '',
  password: '',
});

const rules: FormRules = {
  account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
};

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) {
    return;
  }
  submitting.value = true;
  try {
    await auth.login(form.account, form.password);
    ElMessage.success('欢迎回来');
    emit('success');
  } catch (error) {
    // 裸 401 无响应体，请求层静默 reject，这里补业务提示
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401) {
      ElMessage.error('账号或密码错误');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login-panel">
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      size="large"
      @keyup.enter="handleSubmit"
    >
      <el-form-item prop="account">
        <el-input v-model="form.account" placeholder="请输入账号" clearable />
      </el-form-item>
      <el-form-item prop="password">
        <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" />
      </el-form-item>
      <el-button
        type="primary"
        round
        size="large"
        class="submit"
        :loading="submitting"
        @click="handleSubmit"
      >
        登录
      </el-button>
    </el-form>
    <p class="agreement">
      登录即代表同意
      <a href="javascript:;">《用户协议》</a>
      和
      <a href="javascript:;">《隐私政策》</a>
    </p>
  </div>
</template>

<style scoped>
.submit {
  width: 100%;
  margin-top: 4px;
}

.agreement {
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-align: center;
}

.agreement a {
  color: var(--el-color-primary);
}
</style>
