---
name: bigscreen-cockpit-design
description: Enterprise big screen data visualization and BI cockpit design skill for ERP, manufacturing, and supply chain applications. Covers ECharts 5 advanced styling, 16:9/21:9 responsive aspect ratio scaling, high-throughput real-time data streaming, dark tech-blue themes, digital flippers, and KPI radar/gauge components. Use when designing, building, or refactoring BigScreen pages, executive dashboards, or BI monitoring views.
---

# Enterprise Big Screen & Cockpit Design Skill (大屏驾驶舱设计规范)

针对工业海工、ERP 制造与供应链大屏驾驶舱（如 `Static/BigScreen` 与 `eSMS_BI`）的企业级可视化设计与工程规范。

## 1. 视口自适应与防变形方案

大屏必须完美适配 1920x1080 (16:9)、2560x1440 或 3840x1080 (32:9 超宽带鱼屏)：

```javascript
// 标准缩放函数（居中等比缩放 + 黑色安全边界）
function initScreenScaling(designWidth = 1920, designHeight = 1080) {
    const screenEl = document.getElementById('bigScreenContainer');
    function resize() {
        const currentWidth = window.innerWidth;
        const currentHeight = window.innerHeight;
        const scaleX = currentWidth / designWidth;
        const scaleY = currentHeight / designHeight;
        const scale = Math.min(scaleX, scaleY); // 等比缩放防变形
        screenEl.style.transform = `scale(${scale}) translate(-50%, -50%)`;
        screenEl.style.transformOrigin = '0 0';
        screenEl.style.left = '50%';
        screenEl.style.top = '50%';
    }
    window.addEventListener('resize', resize);
    resize();
}
```

## 2. 视觉色彩系统 (深海科技蓝调调色板)

- **底色背景**：`#080E1A` 到 `#0B1728` 深蓝径向渐变，辅以网格科技背景点缀；
- **核心科技主色**：
  - 高亮青蓝：`#00F2FE` / `#4FACFE`
  - 荧光翡翠绿（正常/履约）：`#00E676` / `#10B981`
  - 预警琥珀橙（异常/预警）：`#FFAB00` / `#F59E0B`
  - 报警霓虹红（停工/超期）：`#FF1744` / `#EF4444`
  - 科技紫（辅助对比）：`#7C3AED` / `#A855F7`
- **卡片容器**：半透明毛玻璃 `rgba(13, 27, 46, 0.75)` + `border: 1px solid rgba(0, 242, 254, 0.2)`，外加四角科幻切角装饰。

## 3. ECharts 5 高级渲染配置模式

1. **面积图渐变填充**：
   ```javascript
   areaStyle: {
       color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
           { offset: 0, color: 'rgba(0, 242, 254, 0.4)' },
           { offset: 1, color: 'rgba(0, 242, 254, 0.02)' }
       ])
   }
   ```
2. **仪表盘 (Gauge) 与环形进度**：使用圆角分割线 (`roundCap: true`) 与动态发光外发光滤镜；
3. **数字翻牌器动效**：核心 KPI 数字跳动刷新，千分位格式化，搭配涨跌趋势箭头。

## 4. 内存管理与高吞吐数据流

1. **防内存泄漏铁律**：页面销毁或组件热替换前必须显式调用 `chartInstance.dispose()`；
2. **增量平滑刷新**：高频数据推送时，必须使用 `chart.setOption(option, { notMerge: false, lazyUpdate: true })`，严禁销毁图表重新 `init`；
3. **Resize 防抖**：图表容器监听 `ResizeObserver`，统一使用 150ms 防抖函数。
