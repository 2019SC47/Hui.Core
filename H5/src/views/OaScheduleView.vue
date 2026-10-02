<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { showConfirmDialog, showToast } from 'vant';

import * as oaApi from '@/api/modules/oa';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { OaScheduleDto } from '@/types/oa';
import { dayLabel, scheduleTimeText, scheduleTypeText, toLocalIso, weekRange } from '@/utils/oa';

const goBack = useNavBack();

const weekStart = ref(new Date());
const schedules = ref<OaScheduleDto[]>([]);
const loading = ref(false);
const error = ref(false);
const saving = ref(false);
const sheetOpen = ref(false);
/** 有值表示在改已有日程，Core 的 save 靠 id 区分新增与更新 */
const editingId = ref<string | null>(null);

const form = reactive({
  title: '',
  description: '',
  startDate: '',
  startTime: '',
  endDate: '',
  endTime: '',
  isAllDay: false,
  /** 提前提醒只有三档，值本身仍由客户端算成 remindAt 发给服务端 */
  remindMinutes: 0,
});

async function load() {
  loading.value = true;
  error.value = false;
  const range = weekRange(weekStart.value);
  try {
    schedules.value = await oaApi.getSchedules(range);
  } catch {
    // 失败就留空列表并给错误态，不保留上一周的旧数据冒充本周
    schedules.value = [];
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const weekLabel = computed(() => {
  const range = weekRange(weekStart.value);
  return `${range.startAt.slice(5, 10)} ~ ${range.endAt.slice(5, 10)}`;
});

/** 按天分组，服务端已按 startAt 升序返回，这里只做展示切分 */
const grouped = computed(() => {
  const buckets: Array<{ day: string; items: OaScheduleDto[] }> = [];
  schedules.value.forEach((item) => {
    const day = item.startAt.slice(0, 10);
    const last = buckets[buckets.length - 1];
    if (last && last.day === day) {
      last.items.push(item);
      return;
    }
    buckets.push({ day, items: [item] });
  });
  return buckets;
});

function shiftWeek(days: number) {
  const next = new Date(weekStart.value);
  next.setDate(next.getDate() + days);
  weekStart.value = next;
  void load();
}

function openCreate() {
  editingId.value = null;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  Object.assign(form, {
    title: '',
    description: '',
    startDate: toLocalIso(start, false).slice(0, 10),
    startTime: toLocalIso(start).slice(11, 16),
    endDate: toLocalIso(end, false).slice(0, 10),
    endTime: toLocalIso(end).slice(11, 16),
    isAllDay: false,
    remindMinutes: 0,
  });
  sheetOpen.value = true;
}

function openEdit(item: OaScheduleDto) {
  editingId.value = item.id;
  const start = new Date(item.startAt);
  const end = new Date(item.endAt);
  Object.assign(form, {
    title: item.title,
    description: item.description ?? '',
    startDate: toLocalIso(start, false).slice(0, 10),
    startTime: toLocalIso(start).slice(11, 16),
    endDate: toLocalIso(end, false).slice(0, 10),
    endTime: toLocalIso(end).slice(11, 16),
    isAllDay: item.isAllDay,
    remindMinutes: 0,
  });
  sheetOpen.value = true;
}

/** 服务端存的是无时区 timestamp，这里发本地墙上时间，与查询区间同一口径 */
function composeIso(date: string, clock: string): string {
  return `${date}T${clock || '00:00'}:00`;
}

async function submit() {
  if (saving.value) {
    return;
  }
  const title = form.title.trim();
  if (!title) {
    showToast('请填写日程标题');
    return;
  }
  if (!form.startDate || !form.endDate) {
    showToast('请选择开始和结束日期');
    return;
  }
  const startAt = composeIso(form.startDate, form.isAllDay ? '00:00' : form.startTime);
  const endAt = composeIso(form.endDate, form.isAllDay ? '23:59' : form.endTime);
  if (new Date(endAt).getTime() <= new Date(startAt).getTime()) {
    // 服务端同样会拒「结束时间必须晚于开始时间」，先在本地挡住，避免白跑一趟
    showToast('结束时间必须晚于开始时间');
    return;
  }
  const startMillis = new Date(startAt).getTime();
  const remindAt = form.remindMinutes ? new Date(startMillis - form.remindMinutes * 60 * 1000) : null;

  saving.value = true;
  try {
    await oaApi.saveSchedule({
      id: editingId.value ?? undefined,
      title,
      description: form.description.trim() || undefined,
      startAt,
      endAt,
      isAllDay: form.isAllDay,
      // schedule_type 是自由值且服务端默认 WORK，没有字典可枚举，新增按工作日程写入
      scheduleType: 'WORK',
      remindAt: remindAt ? toLocalIso(remindAt) : null,
    });
    showToast(editingId.value ? '日程已更新' : '日程已创建');
    sheetOpen.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}

async function remove(item: OaScheduleDto) {
  try {
    await showConfirmDialog({
      title: '删除日程',
      message: `确定删除「${item.title}」吗？删除后无法恢复。`,
      confirmButtonText: '删除',
      confirmButtonColor: '#f0413c',
    });
  } catch {
    return;
  }
  await oaApi.deleteSchedule(item.id);
  // 删除接口对别人的日程静默返回 0 行，重拉一次才是服务端的真相
  await load();
}
</script>

<template>
  <div class="oa-page">
    <van-nav-bar title="日程" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="openCreate">新增</span>
      </template>
    </van-nav-bar>

    <div class="oa-week card">
      <button type="button" class="oa-week-btn" @click="shiftWeek(-7)">上一周</button>
      <span class="num oa-week-range">{{ weekLabel }}</span>
      <button type="button" class="oa-week-btn" @click="shiftWeek(7)">下一周</button>
    </div>

    <StateBlock
      :loading="loading && !schedules.length"
      :error="error"
      :empty="!error && !loading && !schedules.length"
      empty-text="这一周还没有安排"
      @retry="load"
    >
      <section v-for="group in grouped" :key="group.day" class="oa-day card">
        <h2 class="section-head">{{ dayLabel(group.day) }}</h2>
        <div v-for="item in group.items" :key="item.id" class="oa-schedule">
          <div class="oa-schedule-main" @click="openEdit(item)">
            <p class="oa-schedule-title">{{ item.title }}</p>
            <p class="oa-schedule-sub">
              {{ scheduleTimeText(item) }}
              <template v-if="scheduleTypeText(item.scheduleType)"> · {{ scheduleTypeText(item.scheduleType) }}</template>
              <template v-if="item.remindAt"> · 已设提醒</template>
            </p>
            <p v-if="item.description" class="oa-schedule-desc">{{ item.description }}</p>
          </div>
          <button type="button" class="oa-del" @click.stop="remove(item)">删除</button>
        </div>
      </section>
    </StateBlock>

    <van-popup v-model:show="sheetOpen" position="bottom" round :style="{ padding: '16px' }">
      <h2 class="oa-sheet-title">{{ editingId ? '编辑日程' : '新增日程' }}</h2>
      <van-field v-model="form.title" label="标题" placeholder="要做什么" maxlength="200" show-word-limit />
      <van-field v-model="form.description" label="备注" type="textarea" rows="2" maxlength="1000" placeholder="可选" />
      <van-field label="全天">
        <template #input>
          <van-switch v-model="form.isAllDay" size="20" />
        </template>
      </van-field>
      <van-field label="开始日期">
        <template #input>
          <input v-model="form.startDate" class="oa-native" type="date" />
        </template>
      </van-field>
      <van-field v-if="!form.isAllDay" label="开始时间">
        <template #input>
          <input v-model="form.startTime" class="oa-native" type="time" />
        </template>
      </van-field>
      <van-field label="结束日期">
        <template #input>
          <input v-model="form.endDate" class="oa-native" type="date" />
        </template>
      </van-field>
      <van-field v-if="!form.isAllDay" label="结束时间">
        <template #input>
          <input v-model="form.endTime" class="oa-native" type="time" />
        </template>
      </van-field>
      <van-field label="提醒">
        <template #input>
          <van-radio-group v-model="form.remindMinutes" direction="horizontal">
            <van-radio :name="0">不提醒</van-radio>
            <van-radio :name="10">前 10 分钟</van-radio>
            <van-radio :name="60">前 1 小时</van-radio>
          </van-radio-group>
        </template>
      </van-field>
      <div class="oa-sheet-actions">
        <van-button block type="primary" :loading="saving" @click="submit">
          {{ editingId ? '保存修改' : '创建日程' }}
        </van-button>
      </div>
      <p class="oa-sheet-note">日程类型由服务端默认写为工作日程（WORK），当前没有可选的类型字典。</p>
    </van-popup>
  </div>
</template>

<style scoped>
.oa-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.oa-week {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

.oa-week-btn {
  border: 0;
  background: none;
  color: var(--h5-primary);
  font: inherit;
  font-size: 13px;
}

.oa-week-range {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.oa-day {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.oa-schedule {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-sm) 0;
  border-bottom: var(--h5-hairline) solid var(--h5-border);
}

.oa-schedule:last-child {
  border-bottom: 0;
}

.oa-schedule-main {
  flex: 1;
  min-width: 0;
}

.oa-schedule-title {
  margin: 0;
  color: var(--h5-text);
  font-size: 15px;
  line-height: 21px;
}

.oa-schedule-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}

.oa-schedule-desc {
  margin: 4px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.oa-del {
  flex: none;
  border: 0;
  background: none;
  color: var(--h5-danger);
  font: inherit;
  font-size: 13px;
}

.oa-sheet-title {
  margin: 0 0 var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.oa-sheet-actions {
  margin-top: var(--h5-gap-lg);
}

.oa-sheet-note {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 16px;
}

/* 日期直接用系统原生控件，值就是 YYYY-MM-DD，和后端无时区 timestamp 同一口径 */
.oa-native {
  width: 100%;
  border: 0;
  background: none;
  color: var(--h5-text);
  font: inherit;
  font-size: 14px;
}
</style>
