<template>
  <RouterView />
</template>

<style>
:root {
  --wms-bg: #f5f7fa;
  --wms-panel: #ffffff;
  --wms-line: #e3e8ef;
  --wms-text: #263446;
  --wms-muted: #6b7a90;
  --wms-primary: #2563eb;
  --wms-primary-soft: #eaf1ff;
  --wms-danger: #dc2626;
  --wms-success: #16a34a;
  --wms-radius: 8px;
  --wms-radius-lg: 12px;
}

html, body, #app { margin: 0; min-height: 100%; }

body {
  background: var(--wms-bg);
  color: var(--wms-text);
  font-family: Inter, 'Microsoft YaHei', 'PingFang SC', sans-serif;
  font-size: 14px;
  line-height: 1.55;
}

* { box-sizing: border-box; }

.page-title { margin: 0; font-size: 22px; font-weight: 600; }
.page-desc { margin: 6px 0 0; color: var(--wms-muted); font-size: 13px; }
.panel {
  background: var(--wms-panel);
  border: 1px solid var(--wms-line);
  border-radius: var(--wms-radius-lg);
  padding: 16px 20px;
}
.filter-bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.filter-bar .el-input,
.filter-bar .el-select { width: 200px; }
.table-wrap { margin-top: 16px; }
.num { font-variant-numeric: tabular-nums; }
</style>
