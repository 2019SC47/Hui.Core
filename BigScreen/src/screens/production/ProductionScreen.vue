<script setup lang="ts">
import ScreenShell from '@/components/ScreenShell.vue'
</script>

<template>
  <ScreenShell title="生产驾驶舱" subtitle="制造执行、工单、质量与设备状态">
    <section class="production-empty">
      <div class="production-empty__grid"></div>
      <div class="production-empty__content">
        <span class="panel-kicker">MES · NOT CONNECTED</span>
        <h2>生产事实源尚未接入 Core</h2>
        <p>当前仓库没有 MES 业务模块，也没有可作为生产事实的工单 / 报工 / 质量数据。此页不会用随机 Mock 冒充实时生产数据。</p>
        <div><span>下一步</span><strong>MES WorkOrder / Report / Quality Snapshot → /api/v2/mes/dashboard/production</strong></div>
      </div>
    </section>
  </ScreenShell>
</template>
