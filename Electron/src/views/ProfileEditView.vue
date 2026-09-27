<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';

import { uploadImage } from '@/api/modules/storage';
import { getProfile, updateProfile } from '@/api/modules/user';
import StateLoading from '@/components/StateLoading.vue';
import { useAuthStore } from '@/stores/auth';

/**
 * 资料编辑：PUT /v1/profile 是全字段覆盖，未传字段会被写 NULL，
 * 因此提交时必须带上当前资料的全部字段。
 */

const router = useRouter();
const auth = useAuthStore();

const loading = ref(true);
const saving = ref(false);
const avatarUploading = ref(false);

const form = reactive({
  name: '',
  nickname: '',
  avatar: '',
  gender: 0,
  birthday: '',
  bio: '',
  language: 'zh-CN',
});

const GENDERS = [
  { value: 0, label: '未设置' },
  { value: 1, label: '男' },
  { value: 2, label: '女' },
];

onMounted(async () => {
  try {
    const profile = await getProfile();
    form.name = profile.name;
    form.nickname = profile.nickname;
    form.avatar = profile.avatar;
    form.gender = profile.gender;
    form.birthday = profile.birthday ?? '';
    form.bio = profile.bio;
    form.language = profile.language || 'zh-CN';
  } catch {
    // 请求层已统一提示错误，这里只负责离开不可编辑的页面
    void router.replace({ name: 'me' });
  } finally {
    loading.value = false;
  }
});

async function submit() {
  if (saving.value) {
    return;
  }
  if (!form.nickname.trim()) {
    ElMessage.warning('请填写昵称');
    return;
  }
  saving.value = true;
  try {
    await updateProfile({
      name: form.name.trim(),
      nickname: form.nickname.trim(),
      avatar: form.avatar.trim(),
      gender: form.gender,
      birthday: form.birthday || null,
      bio: form.bio.trim(),
      language: form.language,
    });
    await auth.loadProfile();
    ElMessage.success('资料已保存');
    void router.replace({ name: 'me' });
  } finally {
    saving.value = false;
  }
}

async function uploadAvatar(options: { file: File }) {
  avatarUploading.value = true;
  try {
    const file = await uploadImage(options.file);
    form.avatar = file.contentUrl;
    ElMessage.success('头像已上传，保存后生效');
  } finally {
    avatarUploading.value = false;
  }
}
</script>

<template>
  <div class="profile-edit-page">
    <div class="inner">
      <nav class="breadcrumb">
        <a @click="router.push({ name: 'me' })">个人中心</a>
        <span class="sep">/</span>
        <span class="current">编辑资料</span>
      </nav>

      <StateLoading v-if="loading" :rows="6" />

      <div v-else class="card">
        <div class="avatar-row">
          <div class="avatar-preview">
            <img v-if="form.avatar" :src="form.avatar" alt="" />
            <span v-else>{{ form.nickname.slice(0, 1) || '?' }}</span>
          </div>
          <div class="avatar-ops">
            <el-upload
              :show-file-list="false"
              accept="image/*"
              :http-request="uploadAvatar"
              :disabled="avatarUploading"
            >
              <el-button size="small" :loading="avatarUploading">上传头像</el-button>
            </el-upload>
            <el-input v-model="form.avatar" size="small" placeholder="或填写头像链接" />
          </div>
        </div>

        <div class="field">
          <label>昵称</label>
          <el-input v-model="form.nickname" maxlength="32" placeholder="展示给其他人的名字" />
        </div>
        <div class="field">
          <label>姓名</label>
          <el-input v-model="form.name" maxlength="32" placeholder="真实姓名（可选）" />
        </div>
        <div class="field-row">
          <div class="field">
            <label>性别</label>
            <el-select v-model="form.gender">
              <el-option
                v-for="item in GENDERS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
          <div class="field">
            <label>生日</label>
            <el-date-picker
              v-model="form.birthday"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
            />
          </div>
          <div class="field">
            <label>语言</label>
            <el-select v-model="form.language">
              <el-option label="简体中文" value="zh-CN" />
              <el-option label="English" value="en-US" />
            </el-select>
          </div>
        </div>
        <div class="field">
          <label>个性签名</label>
          <el-input
            v-model="form.bio"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="一句话介绍自己"
          />
        </div>

        <p class="tip">账号与登录名由 Core 维护，当前版本不支持在此修改。</p>

        <div class="actions">
          <el-button @click="router.push({ name: 'me' })">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submit">保存资料</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-edit-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 720px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
  color: var(--text-secondary);
  transition: color 0.15s ease;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  color: var(--text-primary);
  font-weight: 500;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 24px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.avatar-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.avatar-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 24px;
  font-weight: 600;
}

.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-ops {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field label {
  font-size: 12px;
  color: var(--text-secondary);
}

.field-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-placeholder);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}
</style>
