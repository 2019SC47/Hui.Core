/**
 * PEMS 统一客户端 Mock 数据中心与分布式链路模拟引擎
 * 模拟 ABP Framework 10.6 与 ASP.NET Core API 响应结构
 */
(function() {
  const MockDB = {
    materials: [
      { id: "MAT-000184", name: "不锈钢中厚板 304", spec: "6×1500×6000", unit: "张", stock: 50, warehouse: "原料仓A", status: "Active" },
      { id: "MAT-000192", name: "耐高温氟橡胶密封圈", spec: "DN80", unit: "件", stock: 2000, warehouse: "备件仓B", status: "Active" },
      { id: "EQP-000021", name: "便携式测振仪", spec: "VM-900", unit: "台", stock: 8, warehouse: "工具仓", status: "Calibrating" }
    ],
    workOrders: [
      { id: "WO-202610-001", product: "不锈钢精密配电箱外壳", planQty: 2000, compQty: 1840, passRate: "99.4%", operator: "陈明辉", status: "In Progress" },
      { id: "WO-202610-002", product: "高导电无氧铜折弯支架", planQty: 5000, compQty: 5000, passRate: "99.8%", operator: "张勇", status: "FQC" }
    ],
    netflixCatalog: [
      { title: "单仓库架构演进史", match: "98%", rating: "16+", eps: 8, tag: "独家原创" },
      { title: "PostgreSQL 8000 TPS 攻坚之夜", match: "99%", rating: "18+", eps: 6, tag: "深度纪录" },
      { title: "无物理外键的优雅设计哲学", match: "95%", rating: "13+", eps: 4, tag: "架构对话" }
    ],
    tenants: [
      { code: "tenant_aster_core", name: "Aster 核心制造中心", mode: "DB", dbNode: "pg-master-01", qps: 10000, status: "Active" },
      { code: "tenant_sz_sensor", name: "苏州传感器精密电子", mode: "Schema", dbNode: "pg-shared", qps: 3000, status: "Active" },
      { code: "tenant_nb_pneumatic", name: "宁波气动工控产业体", mode: "Schema", dbNode: "pg-shared", qps: 2000, status: "Active" }
    ],
    apiTokens: [
      { clientId: "ak_live_79a2f180be14", appName: "SAP S/4HANA 制造总线", scopes: ["erp:read", "erp:write"], status: "Valid" },
      { clientId: "ak_live_38d9a04cb991", appName: "顺丰智能供应链快递路由", scopes: ["logistics:trace"], status: "Valid" }
    ],
    biddingProjects: [
      { id: "BID-2026-Q4-089", title: "CNC五轴加工中心精密主轴", budget: 3200000, remaining: "2天 14小时", status: "Bidding" },
      { id: "BID-2026-Q4-092", title: "光伏逆变器主控芯片 50,000 片", budget: 12500000, remaining: "5天 08小时", status: "Review" }
    ],
    bomTree: [
      { level: 0, partNo: "PRD-CNC-X80", name: "五轴联动立式加工中心总成", qty: 1, cost: 380000 },
      { level: 1, partNo: "ASM-SPDL-800", name: "高速电主轴总成 (24000 RPM)", qty: 1, cost: 45000 },
      { level: 2, partNo: "MAT-BRG-7014C", name: "角接触陶瓷超精密轴承 P4", qty: 4, cost: 3200 }
    ]
  };

  function generateTraceId() {
    return '00-' + Array.from({length: 16}, () => Math.floor(Math.random()*16).toString(16)).join('') + '-01';
  }

  window.AsterMock = {
    DB: MockDB,
    request(method, url, payload) {
      return new Promise((resolve) => {
        const delay = Math.floor(Math.random() * 80) + 30; // 30-110ms 模拟极速内网延迟
        setTimeout(() => {
          const res = {
            code: 200,
            success: true,
            message: "OK",
            data: payload || {},
            traceId: generateTraceId(),
            timestamp: new Date().toISOString()
          };
          console.log(`[AsterMock ${method}] ${url} ->`, res);
          resolve(res);
        }, delay);
      });
    },
    get(url, params) { return this.request('GET', url, params); },
    post(url, data) { return this.request('POST', url, data); }
  };
})();
