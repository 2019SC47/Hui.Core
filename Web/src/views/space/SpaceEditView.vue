<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import { getProfile, updateProfile } from '@/api/modules/user';
import { uploadImage } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const routeUserId = computed(() => (typeof route.params.userId === 'string' ? route.params.userId : ''));

const loading = ref(true);
const saving = ref(false);
const avatarUploading = ref(false);

// Core PUT /profile 为全字段覆盖，未传字段会写 NULL，必须整对象提交
const form = reactive({
  name: '',
  nickname: '',
  avatar: '',
  gender: null as number | null,
  birthday: '',
  bio: '',
  language: '',
});

onMounted(async () => {
  if (!auth.isLogin || auth.userId !== routeUserId.value) {
    ElMessage.warning('只能编辑自己的资料');
    router.replace(`/space/${routeUserId.value}`);
    return;
  }
  try {
    const profile = await getProfile();
    form.name = profile.name ?? '';
    form.nickname = profile.nickname ?? '';
    form.avatar = profile.avatar ?? '';
    form.gender = profile.gender ?? null;
    form.birthday = profile.birthday ? profile.birthday.slice(0, 10) : '';
    form.bio = profile.bio ?? '';
    form.language = profile.language ?? '';
  } catch {
    router.replace(`/space/${routeUserId.value}`);
    return;
  } finally {
    loading.value = false;
  }
});

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    await updateProfile({
      name: form.name,
      nickname: form.nickname,
      avatar: form.avatar,
      gender: form.gender,
      birthday: form.birthday || null,
      bio: form.bio,
      language: form.language,
    });
    ElMessage.success('资料已保存');
    router.replace(`/space/${routeUserId.value}`);
  } finally {
    saving.value = false;
  }
}

async function uploadAvatar(options: { file: File }) {
  avatarUploading.value = true;
  try {
    const file = await uploadImage(options.file);
    form.avatar = file.contentUrl;
    ElMessage.success('头像上传成功');
  } finally {
    avatarUploading.value = false;
  }
}
</script>

<template>
  <PageContainer>
    <div v-loading="loading" class="edit-card">
      <h1 class="edit-title">编辑资料</h1>
      <el-form label-width="80px" class="edit-form">
        <el-form-item label="昵称">
          <el-input v-model="form.nickname" maxlength="32" placeholder="给自己起个名字" />
        </el-form-item>
        <el-form-item label="头像">
          <div class="image-field">
            <el-avatar v-if="form.avatar" :size="56" :src="form.avatar" />
            <el-upload
              :show-file-list="false"
              accept="image/*"
              :http-request="uploadAvatar"
              :disabled="avatarUploading"
            >
              <el-button :loading="avatarUploading">上传头像</el-button>
            </el-upload>
            <el-input v-model="form.avatar" placeholder="或填写头像图片链接" />
            <el-button v-if="form.avatar" @click="form.avatar = ''">清除</el-button>
          </div>
        </el-form-item>
        <el-form-item label="生日">
          <el-date-picker
            v-model="form.birthday"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="选择生日"
            clearable
          />
        </el-form-item>
        <el-form-item label="个性签名">
          <el-input v-model="form.bio" type="textarea" :rows="3" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="save">保存</el-button>
          <el-button @click="router.back()">取消</el-button>
        </el-form-item>
      </el-form>
    </div>
  </PageContainer>
</template>

<style scoped>
.edit-card {
  max-width: 640px;
  padding: 28px 32px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  min-height: 320px;
}

.edit-title {
  margin: 0 0 20px;
  font-size: 20px;
  color: var(--text-primary);
}

.image-field {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.image-field :deep(.el-input) {
  flex: 1;
}
</style>
