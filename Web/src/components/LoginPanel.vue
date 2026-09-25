<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';

import { useAuthStore } from '@/stores/auth';

const emit = defineEmits<{
  success: [];
}>();

const auth = useAuthStore();

const formRef = ref<FormInstance>();
const submitting = ref(false);
const isRegister = ref(false);
const form = reactive({
  account: '',
  loginName: '',
  nickname: '',
  password: '',
  confirmPassword: '',
});

const rules = computed<FormRules>(() =>
  isRegister.value
    ? {
        loginName: [{ required: true, message: '请输入登录名', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
        confirmPassword: [{ required: true, message: '请再次输入密码', trigger: 'blur' }],
      }
    : {
        account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
      },
);

function switchMode() {
  isRegister.value = !isRegister.value;
  formRef.value?.clearValidate();
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) {
    return;
  }
  submitting.value = true;
  try {
    if (isRegister.value) {
      if (form.password !== form.confirmPassword) {
        ElMessage.warning('两次输入的密码不一致');
        return;
      }
      await auth.register(form.loginName, form.password, form.nickname);
      ElMessage.success('注册成功，已自动登录');
    } else {
      await auth.login(form.account, form.password);
      ElMessage.success('欢迎回来');
    }
    emit('success');
  } catch (error) {
    // 登录失败是裸 401 无响应体，请求层静默 reject，这里补业务提示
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
      <template v-if="isRegister">
        <el-form-item prop="loginName">
          <el-input v-model="form.loginName" placeholder="请输入登录名" clearable />
        </el-form-item>
        <el-form-item prop="nickname">
          <el-input v-model="form.nickname" placeholder="昵称（可选）" clearable />
        </el-form-item>
      </template>
      <el-form-item v-else prop="account">
        <el-input v-model="form.account" placeholder="请输入账号" clearable />
      </el-form-item>

      <el-form-item prop="password">
        <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" />
      </el-form-item>
      <el-form-item v-if="isRegister" prop="confirmPassword">
        <el-input v-model="form.confirmPassword" type="password" show-password placeholder="请再次输入密码" />
      </el-form-item>

      <el-button
        type="primary"
        round
        size="large"
        class="submit"
        :loading="submitting"
        @click="handleSubmit"
      >
        {{ isRegister ? '注册并登录' : '登录' }}
      </el-button>
    </el-form>
    <p class="panel-foot">
      <button type="button" class="switch-btn" @click="switchMode">
        {{ isRegister ? '已有账号，返回登录' : '还没有账号？注册' }}
      </button>
    </p>
    <p class="agreement">
      登录即代表同意
      <a href="javascript:;">《用户协议》</a>
      和
      <a href="javascript:;">《隐私政策》</a>
    </p>
  </div>
</template>

<style scoped>
.panel-foot {
  margin: 12px 0 0;
  text-align: center;
}

.switch-btn {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 13px;
  color: var(--el-color-primary);
  cursor: pointer;
}

.submit {
  width: 100%;
  margin-top: 10px;
}

/* 输入框圆角跟随门户卡片观感，不直接改 Element Plus 全局值 */
.login-panel :deep(.el-input__wrapper) {
  border-radius: 8px;
}

.login-panel :deep(.el-form-item) {
  margin-bottom: 18px;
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
