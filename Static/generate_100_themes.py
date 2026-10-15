# -*- coding: utf-8 -*-
import os

BASE_DIR = r"D:\Project\PEMS\Static"

# 10 种极端差异美学风格
STYLES = [
    {
        "id": "s01-swiss",
        "num": "01",
        "name": "瑞士理性主义",
        "en": "Swiss Typographic",
        "css": "style-s01-swiss.css",
        "tag": "0px直角 · 严谨网格 · 国际红",
        "color": "#E11D48",
        "desc": "极简理性，黑白线框，不对称网格，零多余阴影"
    },
    {
        "id": "s02-brutalism",
        "num": "02",
        "name": "新野兽派波普",
        "en": "Neo-Brutalism Pop",
        "css": "style-s02-brutalism.css",
        "tag": "2.5px粗黑框 · 4px硬阴影 · 贴纸",
        "color": "#FACC15",
        "desc": "高能粗犷，纯黑粗轮廓，无模糊硬投影，波普撞色"
    },
    {
        "id": "s03-geek-dark",
        "num": "03",
        "name": "极客曜石暗黑",
        "en": "Geek Obsidian Dark",
        "css": "style-s03-geek-dark.css",
        "tag": "极黑夜场 · 微光线 · 代码等宽",
        "color": "#00F2FE",
        "desc": "Linear/Vercel 级沉浸暗场，等宽代码排印，微光脉冲"
    },
    {
        "id": "s04-glass",
        "num": "04",
        "name": "柔光磨砂玻璃",
        "en": "Apple Liquid Glass",
        "css": "style-s04-glass.css",
        "tag": "漫射极光 · 高斯模糊 · 18px圆角",
        "color": "#6366F1",
        "desc": "多层高斯磨砂透叠，环境极光漫射，反光内描边"
    },
    {
        "id": "s05-cyber",
        "num": "05",
        "name": "赛博科幻数智",
        "en": "Cyberpunk Sci-Fi",
        "css": "style-s05-cyber.css",
        "tag": "45°切角 · 扫描线 · 荧光霓虹",
        "color": "#00F2FE",
        "desc": "HUD 倒角切边，蜂窝扫描线，荧光青蓝激光，科技机甲感"
    },
    {
        "id": "s06-editorial",
        "num": "06",
        "name": "复古纸质报刊",
        "en": "Vintage Journal",
        "css": "style-s06-editorial.css",
        "tag": "羊皮暖纸 · 经典衬线 · 双细线",
        "color": "#991B1B",
        "desc": "暖纸墨香，衬线字体，双细线表格，古典朱红印章"
    },
    {
        "id": "s07-fintech",
        "num": "07",
        "name": "金融极密终端",
        "en": "FinTech Terminal",
        "css": "style-s07-fintech.css",
        "tag": "28px行高 · 极限吞吐 · 涨跌对比",
        "color": "#10B981",
        "desc": "彭博终端级信息吞吐，零留白浪费，红绿涨跌硬对比"
    },
    {
        "id": "s08-organic",
        "num": "08",
        "name": "北欧自然有机",
        "en": "Nordic Organic",
        "css": "style-s08-organic.css",
        "tag": "24px鹅卵石 · 大地色 · 漫射柔阴影",
        "color": "#C2643E",
        "desc": "大曲率鹅卵石圆角，陶土与鼠尾草色调，呼吸舒缓"
    },
    {
        "id": "s09-vaporwave",
        "num": "09",
        "name": "梦幻蒸汽波流",
        "en": "Vaporwave Sunset",
        "css": "style-s09-vaporwave.css",
        "tag": "粉紫天际线 · 浮光层板 · 数字浪漫",
        "color": "#EC4899",
        "desc": "双色调渐变天际线，乳白微透层板，90年代复古浪潮"
    },
    {
        "id": "s10-borderless",
        "num": "10",
        "name": "未来无界悬浮",
        "en": "Borderless Islands",
        "css": "style-s10-borderless.css",
        "tag": "彻底无框线 · 空间景深 · 悬浮浮岛",
        "color": "#2563EB",
        "desc": "打破封闭盒模型，无外边框线，纯靠空间景深立体分层"
    }
]

PROJECTS = [
    {
        "id": "Web",
        "name": "Web 互联网社区",
        "subtitle": "内容发现、视频、专栏长文、论坛、社交与商城",
        "category": "互联网与媒体"
    },
    {
        "id": "AdminWeb",
        "name": "AdminWeb 生产运营",
        "subtitle": "现代化企业管理后台、审批流中心与系统治理",
        "category": "生产与企业后台"
    },
    {
        "id": "ExtJS",
        "name": "ExtJS 高密ERP",
        "subtitle": "经典主从单据明细、采购合同、库存盘点Grid",
        "category": "生产与企业后台"
    },
    {
        "id": "PartnerPortal",
        "name": "Partner 外部协同",
        "subtitle": "供应商/客户外部门户、RFQ询价、送货与发票对账",
        "category": "B2B 外部协同"
    },
    {
        "id": "BigScreen",
        "name": "BigScreen 工业态势大屏",
        "subtitle": "1号智能制造车间良品率、OEE、节拍与数字孪生看板",
        "category": "大屏与数字孪生"
    },
    {
        "id": "H5",
        "name": "H5 移动触控端",
        "subtitle": "触控优先的内容推荐瀑布流、动态关注与网盘",
        "category": "移动端"
    },
    {
        "id": "UniApp",
        "name": "UniApp 移动社区",
        "subtitle": "创作者个人主页、即时私信对话、视频合集",
        "category": "移动端"
    },
    {
        "id": "UniAppWork",
        "name": "UniAppWork 现场工单",
        "subtitle": "移动现场报工、扫码打卡、工单执行进度跟踪",
        "category": "移动端"
    },
    {
        "id": "Electron",
        "name": "Electron 桌面终端",
        "subtitle": "跨平台桌面开发者控制台、API网关节点与实时日志",
        "category": "桌面客户端"
    },
    {
        "id": "Wpf",
        "name": "WPF 桌面网盘",
        "subtitle": "原生桌面文件中心、云端存储容量、音频悬浮播放条",
        "category": "桌面客户端"
    }
]

def render_project_content(project_id, style_meta):
    if project_id == "Web":
        return """
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">🔥 今日精选 · 焦点专栏</h2>
            <span class="tag accent">置顶推荐</span>
          </div>
          <div class="panel-body">
            <h1 style="font-size:24px; margin:0 0 10px 0; font-weight:800;">为什么长期项目更需要克制：从一次界面重构说起</h1>
            <p style="opacity:0.8; margin:0 0 16px 0;">设计感来自扎实的信息层级与留白节奏，而不是盲目堆叠十几个特效卡片。分享 PEMS 视觉演进中的取舍与真实经验。</p>
            <div style="display:flex; gap:10px; align-items:center;">
              <span class="tag">架构思考</span>
              <span class="tag">UI/UX</span>
              <span style="font-size:12px; opacity:0.8; margin-left:auto;">伊芙 · 8 分钟阅读 · 1.8k 赞</span>
              <button class="btn btn-primary btn-sm">阅读全文</button>
            </div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:18px; margin-bottom:24px;">
          <div class="card">
            <div class="card-cover">
              <span style="padding:10px;">🎬 18:42 · 视频</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">从零搭一个可维护的个人项目：我会先做哪五件事</h3>
              <div class="card-meta">辉 · 2 小时前 · 8.6k 播放</div>
            </div>
          </div>
          <div class="card">
            <div class="card-cover">
              <span style="padding:10px;">💬 46 回复 · 论坛</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">.NET 10 + PostgreSQL 项目中，你会怎么安排缓存边界？</h3>
              <div class="card-meta">后端开发区 · 12 分钟前</div>
            </div>
          </div>
          <div class="card">
            <div class="card-cover">
              <span style="padding:10px;">📻 42:16 · 播客</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">夜航电台 014：我们为什么总想把工具做得更复杂</h3>
              <div class="card-meta">夜航计划 · 1.2k 收听</div>
            </div>
          </div>
          <div class="card">
            <div class="card-cover">
              <span style="padding:10px;">📝 6 分钟 · 专栏</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">把错误处理做简单：业务消息、TraceId 与未知异常</h3>
              <div class="card-meta">小北 · 昨天 · 328 收藏</div>
            </div>
          </div>
        </div>
        """

    elif project_id == "AdminWeb":
        return """
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:16px; margin-bottom:20px;">
          <div class="metric-card">
            <div class="metric-label">我的待办任务</div>
            <div class="metric-num">12</div>
            <div class="metric-trend">3 项今日截止</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">采购处理中</div>
            <div class="metric-num">28</div>
            <div class="metric-trend">含 6 项待验收入库</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">内容待审核</div>
            <div class="metric-num">7</div>
            <div class="metric-trend">2 项高优先级</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">API 集群状态</div>
            <div class="metric-num">99.98%</div>
            <div class="metric-trend">14 个 Worker 正常</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">📋 待办理生产与审批业务</h2>
            <button class="btn btn-primary btn-sm">+ 新建审批</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>业务类型</th>
                  <th>单据编号</th>
                  <th>申请人</th>
                  <th>当前审批节点</th>
                  <th>送达时间</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>采购订单</b></td>
                  <td>PO-20261003-018</td>
                  <td>林辰 (制造二部)</td>
                  <td>部门主管初审</td>
                  <td>09:42:15</td>
                  <td><span class="tag accent">待办理</span></td>
                  <td><button class="btn btn-sm">审核</button></td>
                </tr>
                <tr>
                  <td><b>费用报销</b></td>
                  <td>OA-RE-1021</td>
                  <td>沈念 (工程组)</td>
                  <td>财务中心复核</td>
                  <td>08:16:30</td>
                  <td><span class="tag" style="background:#F59E0B;color:#fff;">临期催办</span></td>
                  <td><button class="btn btn-sm">复核</button></td>
                </tr>
                <tr>
                  <td><b>内容举报</b></td>
                  <td>RP-88291</td>
                  <td>系统队列</td>
                  <td>证据链核实</td>
                  <td>昨天 18:40</td>
                  <td><span class="tag">处理中</span></td>
                  <td><button class="btn btn-sm">调阅</button></td>
                </tr>
                <tr>
                  <td><b>商城售后</b></td>
                  <td>AF-20261002-77</td>
                  <td>顾言 (VIP用户)</td>
                  <td>退款复核</td>
                  <td>昨天 16:22</td>
                  <td><span class="tag success">资料齐全</span></td>
                  <td><button class="btn btn-sm">确认</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        """

    elif project_id == "ExtJS":
        return """
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; gap:6px;">
            <button class="btn btn-primary btn-sm">+ 新增采购单</button>
            <button class="btn btn-sm">✔ 批量提交</button>
            <button class="btn btn-sm">✖ 作废所选</button>
            <button class="btn btn-sm">📊 导出报表</button>
          </div>
          <div style="font-size:12px; opacity:0.8;">
            单号: <b>PO-20261003-018</b> | 供应商: <b>海辰设备</b> | 状态: <b>待审批</b>
          </div>
        </div>

        <div class="panel" style="margin-bottom:12px;">
          <div class="panel-header">
            <h2 class="panel-title">📦 主单物料采购明细表 (Master-Detail Grid)</h2>
            <span class="tag accent">3 种物料 · 总计 ¥286,400.00</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:30px;"><input type="checkbox" checked /></th>
                  <th>项次</th>
                  <th>物料编号</th>
                  <th>品名描述</th>
                  <th>规格型号</th>
                  <th style="text-align:right;">采购数量</th>
                  <th style="text-align:right;">单价 (元)</th>
                  <th style="text-align:right;">税率</th>
                  <th style="text-align:right;">含税金额</th>
                  <th>期望交期</th>
                  <th>质检标准</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><input type="checkbox" checked /></td>
                  <td>01</td>
                  <td><b>M-1002</b></td>
                  <td>高精度数字温度传感器</td>
                  <td>DS18B20-P (工业级)</td>
                  <td style="text-align:right; font-weight:700;">2,000</td>
                  <td style="text-align:right;">¥42.50</td>
                  <td style="text-align:right;">13%</td>
                  <td style="text-align:right; font-weight:700;">¥85,000.00</td>
                  <td>2026-10-18</td>
                  <td>GB/T 2423.1</td>
                </tr>
                <tr>
                  <td><input type="checkbox" checked /></td>
                  <td>02</td>
                  <td><b>M-1088</b></td>
                  <td>工业微型步进伺服电机</td>
                  <td>NEMA-17-HS (42x48mm)</td>
                  <td style="text-align:right; font-weight:700;">500</td>
                  <td style="text-align:right;">¥188.00</td>
                  <td style="text-align:right;">13%</td>
                  <td style="text-align:right; font-weight:700;">¥94,000.00</td>
                  <td>2026-10-20</td>
                  <td>ISO 9001:2015</td>
                </tr>
                <tr>
                  <td><input type="checkbox" checked /></td>
                  <td>03</td>
                  <td><b>M-2041</b></td>
                  <td>精密行星齿轮减速机</td>
                  <td>PX-60-L1 (速比 1:5)</td>
                  <td style="text-align:right; font-weight:700;">350</td>
                  <td style="text-align:right;">¥306.85</td>
                  <td style="text-align:right;">13%</td>
                  <td style="text-align:right; font-weight:700;">¥107,400.00</td>
                  <td>2026-10-22</td>
                  <td>JB/T 10888</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div style="padding:10px 16px; background:rgba(0,0,0,0.02); display:flex; justify-content:space-between; font-size:12px; font-weight:700; border-top:1px solid rgba(0,0,0,0.06);">
            <span>汇总: 已勾选 3 行</span>
            <span>总采购件数: 2,850 件 | 订单合计金额 (含税): ¥286,400.00</span>
          </div>
        </div>
        """

    elif project_id == "PartnerPortal":
        return """
        <div style="background:rgba(2, 132, 199, 0.08); border:1px solid rgba(2, 132, 199, 0.2); padding:16px 20px; margin-bottom:20px; border-radius:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <b style="font-size:16px;">🏢 福建海辰设备有限公司</b>
              <span style="font-size:12px; opacity:0.8; margin-left:12px;">已实名认证供应商 · 合同编号: HC-2026-088</span>
            </div>
            <span class="tag success">协同通道已加密</span>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">🔄 外部协同履约向导 (阶段推进)</h2>
            <span class="tag accent">当前进度: 报价响应中</span>
          </div>
          <div class="panel-body">
            <div style="display:flex; justify-content:space-between; gap:8px; text-align:center; font-size:12px; flex-wrap:wrap;">
              <div style="flex:1; padding:10px; background:rgba(0,0,0,0.03);"><div style="font-size:18px;">①</div><b>RFQ 询价</b><br/><small style="opacity:0.7;">已接收 4 单</small></div>
              <div style="flex:1; padding:10px; background:rgba(37, 99, 235, 0.15); border:1px solid #3B82F6;"><div style="font-size:18px;">②</div><b>方案报价</b><br/><small>10月4日截止</small></div>
              <div style="flex:1; padding:10px; background:rgba(0,0,0,0.03);"><div style="font-size:18px;">③</div><b>PO 采购订单</b><br/><small style="opacity:0.7;">待确认交期 3 单</small></div>
              <div style="flex:1; padding:10px; background:rgba(0,0,0,0.03);"><div style="font-size:18px;">④</div><b>ASN 送货单</b><br/><small style="opacity:0.7;">在途 6 批次</small></div>
              <div style="flex:1; padding:10px; background:rgba(0,0,0,0.03);"><div style="font-size:18px;">⑤</div><b>对账发票</b><br/><small style="opacity:0.7;">待付 ¥418k</small></div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">待响应单据清单</h2>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>协同单号</th>
                  <th>事项描述</th>
                  <th>预算/总额</th>
                  <th>响应截止时间</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>RFQ-20261003-012</b></td>
                  <td>高精度温度传感器组件 (2,000件采购询价)</td>
                  <td>¥ 85,000.00</td>
                  <td>10月4日 17:00 (明天截止)</td>
                  <td><span class="tag accent">待报价</span></td>
                  <td><button class="btn btn-primary btn-sm">填写报价单</button></td>
                </tr>
                <tr>
                  <td><b>PO-20261003-018</b></td>
                  <td>伺服电机与行星减速机批量采购单确认</td>
                  <td>¥ 201,400.00</td>
                  <td>希望交期: 2026-10-20</td>
                  <td><span class="tag" style="background:#F59E0B;color:#fff;">需确认交期</span></td>
                  <td><button class="btn btn-sm">确认交期</button></td>
                </tr>
                <tr>
                  <td><b>INV-88921</b></td>
                  <td>九月份第二批传感器送货发票附件补充</td>
                  <td>¥ 132,000.00</td>
                  <td>内审要求补充纸质签收单扫描件</td>
                  <td><span class="tag">待补件</span></td>
                  <td><button class="btn btn-sm">上传附件</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        """

    elif project_id == "BigScreen":
        return """
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:16px; margin-bottom:20px;">
          <div class="metric-card">
            <div class="metric-label">车间综合良品率</div>
            <div class="metric-num">99.2%</div>
            <div class="metric-trend">环比提升 +0.4%</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">今日入库产出量</div>
            <div class="metric-num">14,280</div>
            <div class="metric-trend">达成率 102.4%</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">综合设备效率 OEE</div>
            <div class="metric-num">88.6%</div>
            <div class="metric-trend">处于健康区间</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">实时在役机台</div>
            <div class="metric-num">48 / 50</div>
            <div class="metric-trend">2 台例行保养中</div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1.6fr 1fr; gap:16px;">
          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">⚡ 各产线实时节拍速率</h3>
            </div>
            <div class="panel-body">
              <div style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                  <span>Line A: 传感器封装产线</span><b>96.2%</b>
                </div>
                <div style="height:8px; background:rgba(0,0,0,0.1); border-radius:4px; overflow:hidden;">
                  <div style="width:96%; height:100%; background:#10B981;"></div>
                </div>
              </div>
              <div style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                  <span>Line B: 微电机绕线总装线</span><b>91.8%</b>
                </div>
                <div style="height:8px; background:rgba(0,0,0,0.1); border-radius:4px; overflow:hidden;">
                  <div style="width:92%; height:100%; background:#3B82F6;"></div>
                </div>
              </div>
              <div>
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                  <span>Line C: 减速器外壳压铸线</span><b>88.4%</b>
                </div>
                <div style="height:8px; background:rgba(0,0,0,0.1); border-radius:4px; overflow:hidden;">
                  <div style="width:88%; height:100%; background:#F59E0B;"></div>
                </div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">🌐 车间数字孪生布局 · 仿真监控</h3>
              <span class="tag success">实时流传送正常</span>
            </div>
            <div class="panel-body" style="text-align:center; min-height:220px; display:flex; flex-direction:column; justify-content:center; align-items:center; background:rgba(0,0,0,0.03);">
              <div style="font-size:36px; margin-bottom:10px;">🏭</div>
              <b>1号车间三维设备孪生视图 · 传感器网格同步中</b>
              <div style="font-size:12px; opacity:0.7; margin-top:6px;">48 个物理节点在线 | 数据更新频率: 500ms</div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">⚠ 设备实时预警流</h3>
            </div>
            <div class="panel-body" style="font-size:12px;">
              <div style="padding:8px 0; border-bottom:1px solid rgba(0,0,0,0.06);">
                <span class="tag accent">13:58:20</span> <b>CNC-04 主轴轴承温度微升 (48℃)</b>
              </div>
              <div style="padding:8px 0; border-bottom:1px solid rgba(0,0,0,0.06);">
                <span class="tag" style="background:#F59E0B;color:#fff;">13:42:15</span> <b>2号包装工位物料余量低于阈值</b>
              </div>
              <div style="padding:8px 0;">
                <span class="tag success">13:10:00</span> <b>质检批次 #20261007-02 抽检合格</b>
              </div>
            </div>
          </div>
        </div>
        """

    elif project_id == "H5":
        return """
        <div class="device-phone">
          <div style="padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
              <b>📱 PEMS H5 · 移动发现</b>
              <span class="tag accent">福州</span>
            </div>
            <div class="card" style="margin-bottom:14px;">
              <div class="card-cover" style="aspect-ratio:16/9;">
                <span>🎬 视频推荐</span>
              </div>
              <div class="card-body">
                <h3 class="card-title">从零搭建可维护的架构体系</h3>
                <div class="card-meta">辉 · 8.6k 次观看</div>
              </div>
            </div>
            <div class="card" style="margin-bottom:14px;">
              <div class="card-body">
                <span class="tag">专栏</span>
                <h3 class="card-title" style="margin-top:6px;">长期项目的克制哲学与接口语义</h3>
                <div class="card-meta">伊芙 · 328 赞 · 18 回复</div>
              </div>
            </div>
            <div style="display:flex; justify-content:space-around; padding:12px 0; border-top:1px solid rgba(0,0,0,0.1); margin-top:20px; font-size:12px; font-weight:700;">
              <span style="color:var(--sw-accent, #3B82F6);">首页</span>
              <span>频道</span>
              <span>消息</span>
              <span>我的</span>
            </div>
          </div>
        </div>
        """

    elif project_id == "UniApp":
        return """
        <div class="device-phone">
          <div style="padding:16px;">
            <div style="text-align:center; padding:16px 0;">
              <div style="width:64px; height:64px; border-radius:50%; background:#2563EB; color:#fff; display:inline-grid; place-items:center; font-size:24px; font-weight:700; margin-bottom:8px;">辉</div>
              <h3 style="margin:0;">辉 (工程师)</h3>
              <div style="font-size:12px; opacity:0.8; margin-top:4px;">喜欢把复杂系统做成可长期维护的东西</div>
              <div style="display:flex; justify-content:center; gap:24px; margin-top:12px; font-size:13px;">
                <div><b>128</b> <small>关注</small></div>
                <div><b>3,642</b> <small>粉丝</small></div>
                <div><b>24.8k</b> <small>获赞</small></div>
              </div>
            </div>

            <div class="panel" style="margin-top:10px;">
              <div class="panel-header">
                <span class="panel-title">💬 私信对话 · 伊芙</span>
                <span class="tag success">在线</span>
              </div>
              <div class="panel-body" style="font-size:12px; display:flex; flex-direction:column; gap:10px;">
                <div style="background:rgba(0,0,0,0.05); padding:8px 12px; border-radius:8px; align-self:flex-start; max-width:80%;">
                  工作台别再做成内容首页那种卡片网格就行，保留密度。
                </div>
                <div style="background:var(--sw-accent, #3B82F6); color:#fff; padding:8px 12px; border-radius:8px; align-self:flex-end; max-width:80%;">
                  嗯，现在提供了 10 种跨度极大的风格，随时可以按需切换！
                </div>
              </div>
            </div>
          </div>
        </div>
        """

    elif project_id == "UniAppWork":
        return """
        <div class="device-phone">
          <div style="padding:16px;">
            <div style="background:rgba(0,0,0,0.04); padding:12px; border-radius:12px; margin-bottom:16px;">
              <b>👷 早班 A 组 · 制造一部 · 正常在岗</b>
              <div style="font-size:12px; opacity:0.8; margin-top:4px;">工号: 2019SC47 | 当前工位: 注塑 IM-08</div>
            </div>

            <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:10px; margin-bottom:16px;">
              <button class="btn btn-primary" style="padding:16px 8px; text-align:center; display:block;">
                📷 扫码报工
              </button>
              <button class="btn" style="padding:16px 8px; text-align:center; display:block;">
                ⚠ 故障上报
              </button>
              <button class="btn" style="padding:16px 8px; text-align:center; display:block;">
                ✔ 巡检打卡
              </button>
              <button class="btn" style="padding:16px 8px; text-align:center; display:block;">
                📋 工单交接
              </button>
            </div>

            <div class="panel">
              <div class="panel-header">
                <h3 class="panel-title">进行中现场工单</h3>
                <span class="tag accent">WO-20261007-004</span>
              </div>
              <div class="panel-body">
                <b>精密传感器外壳注塑批次</b>
                <div style="margin:10px 0 6px 0; display:flex; justify-content:space-between; font-size:12px;">
                  <span>进度: 850 / 1,000 件</span><b>85%</b>
                </div>
                <div style="height:8px; background:rgba(0,0,0,0.1); border-radius:4px; overflow:hidden;">
                  <div style="width:85%; height:100%; background:#10B981;"></div>
                </div>
                <div style="margin-top:12px; display:flex; justify-content:space-between;">
                  <button class="btn btn-sm btn-primary">登记合格品</button>
                  <button class="btn btn-sm">报废记录</button>
                </div>
              </div>
            </div>
          </div>
        </div>
        """

    elif project_id == "Electron":
        return """
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">💻 桌面开发控制台 (Electron Dev Hub)</h2>
            <div style="display:flex; gap:6px;">
              <span class="tag success">Worker 在线: 4/4</span>
              <span class="tag">版本: v2.4.0</span>
            </div>
          </div>
          <div class="panel-body">
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:14px; margin-bottom:16px;">
              <div class="metric-card">
                <div class="metric-label">CPU 占用</div>
                <div class="metric-num">34.2%</div>
                <div class="metric-trend">8 核可用</div>
              </div>
              <div class="metric-card">
                <div class="metric-label">内存分配</div>
                <div class="metric-num">4.8 GB</div>
                <div class="metric-trend">总量 16 GB</div>
              </div>
              <div class="metric-card">
                <div class="metric-label">Redis 缓存命中</div>
                <div class="metric-num">98.4%</div>
                <div class="metric-trend">42,910 Keys</div>
              </div>
            </div>

            <b>实时系统标准日志流 (Stdout Tail)</b>
            <div style="background:#05070A; color:#38BDF8; font-family:monospace; font-size:12px; padding:14px; border-radius:6px; margin-top:8px; line-height:1.7; overflow-x:auto;">
              <div><span style="color:#A855F7;">[14:00:01 INF]</span> Core.Hosting: Worker heartbeat healthy (Instance: pems-core-01)</div>
              <div><span style="color:#A855F7;">[14:00:02 INF]</span> CacheService: Redis L2 Cache hit ratio 98.42% (Keys: 42,910)</div>
              <div><span style="color:#22C55E;">[14:00:03 DBG]</span> SqlSugar: Query took 4.2ms [SELECT * FROM sys_user WHERE id = 1001]</div>
              <div><span style="color:#A855F7;">[14:00:05 INF]</span> MessageHub: SignalR connected 128 clients across 4 cluster nodes</div>
            </div>
          </div>
        </div>
        """

    else: # Wpf
        return """
        <div style="display:grid; grid-template-columns: 240px 1fr; gap:18px;">
          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">📁 文件导航</h3>
            </div>
            <div class="panel-body" style="font-size:13px; line-height:2.2;">
              <div style="font-weight:700; color:var(--sw-accent, #3B82F6);">📂 全部文件 (2,410)</div>
              <div>🔗 我的分享 (18)</div>
              <div>⚡ 正在传输 (2)</div>
              <div>⭐ 常用收藏</div>
              <div>🗑 回收站</div>
              <div style="margin-top:20px; padding-top:14px; border-top:1px solid rgba(0,0,0,0.1);">
                <small style="opacity:0.7;">云存储使用率: 32.4 GB / 100 GB</small>
                <div style="height:6px; background:rgba(0,0,0,0.1); border-radius:3px; margin-top:6px; overflow:hidden;">
                  <div style="width:32%; height:100%; background:#3B82F6;"></div>
                </div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">📄 项目文件列表</h3>
              <div style="display:flex; gap:6px;">
                <button class="btn btn-primary btn-sm">+ 上传文件</button>
                <button class="btn btn-sm">新建文件夹</button>
              </div>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>名称</th>
                    <th>大小</th>
                    <th>修改时间</th>
                    <th>格式</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><b>PEMS_全线联动开发方案_2026.pdf</b></td>
                    <td>14.2 MB</td>
                    <td>今天 11:20</td>
                    <td><span class="tag">PDF</span></td>
                    <td><button class="btn btn-sm">下载</button></td>
                  </tr>
                  <tr>
                    <td><b>系统架构评审录屏_第4期.mp4</b></td>
                    <td>842 MB</td>
                    <td>昨天 18:05</td>
                    <td><span class="tag accent">视频</span></td>
                    <td><button class="btn btn-sm">播放</button></td>
                  </tr>
                  <tr>
                    <td><b>2026年第四季度生产成本核算表.xlsx</b></td>
                    <td>2.4 MB</td>
                    <td>10-05 14:10</td>
                    <td><span class="tag success">表格</span></td>
                    <td><button class="btn btn-sm">编辑</button></td>
                  </tr>
                  <tr>
                    <td><b>Core_Backend_Release_v2.3.zip</b></td>
                    <td>128 MB</td>
                    <td>10-03 09:30</td>
                    <td><span class="tag">压缩包</span></td>
                    <td><button class="btn btn-sm">解压</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        """

def build_all():
    print("开始生成 PEMS 10 个项目 × 10 种极端风格 = 100 套静态页面...")
    total_created = 0

    for proj in PROJECTS:
        proj_dir = os.path.join(BASE_DIR, proj["id"])
        themes_dir = os.path.join(proj_dir, "themes")
        os.makedirs(themes_dir, exist_ok=True)

        for style in STYLES:
            file_name = f"{style['id']}.html"
            file_path = os.path.join(themes_dir, file_name)

            content_html = render_project_content(proj["id"], style)

            full_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{proj['name']} · {style['name']} ({style['num']}) · PEMS Theme</title>
  <!-- 核心流派专属独立 CSS -->
  <link rel="stylesheet" href="../../shared/styles/{style['css']}">
  <!-- 通用浮动切换器样式 -->
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
  <div class="theme-wrapper">
    <header class="page-header">
      <div style="display:flex; align-items:center; gap:14px;">
        <span class="brand-mark">{proj['id']}</span>
        <span class="brand-sub">{proj['subtitle']}</span>
      </div>
      <div style="display:flex; align-items:center; gap:10px;">
        <span class="tag accent" title="{style['desc']}">风格: {style['name']}</span>
        <a class="btn btn-sm" href="../../matrix.html">返回 10×10 矩阵看板</a>
      </div>
    </header>

    <nav class="nav-bar">
      <a class="nav-link active" href="#">工作面板</a>
      <a class="nav-link" href="#">核心业务单据</a>
      <a class="nav-link" href="#">协同流转</a>
      <a class="nav-link" href="#">指标监控</a>
      <a class="nav-link" href="#">系统设置</a>
    </nav>

    <main style="max-width:1380px; margin:24px auto; padding:0 24px;">
      {content_html}
    </main>

    <footer style="text-align:center; padding:32px 0 16px; font-size:12px; opacity:0.6;">
      <div>PEMS Static Theme Experiments · <b>{proj['name']}</b> × <b>{style['name']}</b> ({style['en']})</div>
      <div style="margin-top:4px;">全部使用真实业务 Mock 数据 · 极度差异化视觉与交互规范实测</div>
    </footer>
  </div>

  <!-- 浮动切换器 -->
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
            with open(file_path, "w", encoding="utf-8") as f:
                f.write(full_html)
            total_created += 1

    print(f"成功生成 {total_created} 个独立多风格 HTML 页面！")

    # 构建全局矩阵大看板 matrix.html
    legend_html = ""
    for s in STYLES:
        legend_html += f"""
        <div class="legend-card">
          <div class="legend-name">
            <span class="legend-dot" style="background:{s['color']}"></span>
            <span>{s['name']} ({s['num']})</span>
          </div>
          <div class="legend-desc">{s['tag']} · {s['desc']}</div>
        </div>
        """

    th_html = "".join([f"<th>{s['num']}. {s['name']}</th>" for s in STYLES])

    tbody_html = ""
    for p in PROJECTS:
        tbody_html += f"""
        <tr>
          <td class="proj-td">
            <div>{p['name']}</div>
            <small>{p['category']}</small>
          </td>
        """
        for s in STYLES:
            tbody_html += f"""
            <td>
              <a class="entry-link" href="{p['id']}/themes/{s['id']}.html" target="_blank">
                查看效果
              </a>
            </td>
            """
        tbody_html += "</tr>"

    matrix_path = os.path.join(BASE_DIR, "matrix.html")
    matrix_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PEMS 10×10 风格全景矩阵总览 (Theme Matrix)</title>
  <style>
    :root {{
      --bg: #0B0F19;
      --surface: #111827;
      --surface-light: #1F2937;
      --border: rgba(255, 255, 255, 0.1);
      --text: #F9FAFB;
      --muted: #9CA3AF;
      --accent: #3B82F6;
      --accent-purple: #8B5CF6;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.5;
    }}
    .header {{
      padding: 40px 48px;
      background: radial-gradient(circle at top right, #1E1B4B 0%, #111827 70%);
      border-bottom: 1px solid var(--border);
    }}
    .header h1 {{
      font-size: 32px;
      font-weight: 800;
      margin: 0 0 10px 0;
      letter-spacing: -0.5px;
      background: linear-gradient(90deg, #60A5FA, #C084FC);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }}
    .header p {{
      color: var(--muted);
      margin: 0 0 20px 0;
      font-size: 15px;
      max-width: 800px;
    }}
    .stats-bar {{
      display: flex;
      gap: 24px;
      font-size: 13px;
    }}
    .stats-pill {{
      padding: 6px 14px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--border);
      border-radius: 999px;
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .stats-pill b {{ color: #60A5FA; }}

    .main-wrap {{
      padding: 32px 48px 64px;
    }}

    .section-title {{
      font-size: 20px;
      font-weight: 700;
      margin: 32px 0 16px;
      display: flex;
      align-items: center;
      gap: 12px;
    }}
    .section-title span {{
      font-size: 12px;
      color: var(--muted);
      font-weight: normal;
    }}

    /* 风格网格 */
    .style-legend {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 32px;
    }}
    .legend-card {{
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
    }}
    .legend-name {{
      font-weight: 700;
      font-size: 14px;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }}
    .legend-dot {{
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }}
    .legend-desc {{
      font-size: 12px;
      color: var(--muted);
    }}

    /* 矩阵表格 */
    .matrix-table-wrap {{
      overflow-x: auto;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      min-width: 1200px;
    }}
    th, td {{
      padding: 12px 14px;
      border-bottom: 1px solid var(--border);
      border-right: 1px solid var(--border);
      text-align: left;
    }}
    th {{
      background: #0D1321;
      font-size: 12px;
      font-weight: 700;
      color: var(--muted);
      position: sticky;
      top: 0;
      z-index: 2;
    }}
    th.proj-th {{
      width: 180px;
      background: #111827;
      color: #fff;
      font-size: 13px;
    }}
    td.proj-td {{
      background: #131B2E;
      font-weight: 700;
    }}
    td.proj-td small {{
      display: block;
      font-size: 11px;
      color: var(--muted);
      font-weight: normal;
    }}
    .entry-link {{
      display: block;
      padding: 8px 10px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      color: #E5E7EB;
      text-decoration: none;
      font-size: 11px;
      transition: all 0.15s ease;
      text-align: center;
    }}
    .entry-link:hover {{
      background: var(--accent);
      border-color: #60A5FA;
      color: #fff;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
    }}
  </style>
</head>
<body>
  <div class="header">
    <h1>PEMS 10×10 全景风格矩阵总览</h1>
    <p>针对 PEMS 现存全部 10 个项目端，打造了 10 套极端差异的美学与排版流派，全量填充采购、制造、专栏、大屏、网盘等真实业务 Mock 数据。共计 100 组独立效果视图。</p>
    <div class="stats-bar">
      <div class="stats-pill">端项目覆盖: <b>10 个全端</b></div>
      <div class="stats-pill">美学流派: <b>10 大极致差异</b></div>
      <div class="stats-pill">独立页面总数: <b>100 个 HTML</b></div>
      <div class="stats-pill">交互特色: <b>右下角浮动任意秒切</b></div>
    </div>
  </div>

  <div class="main-wrap">
    <div class="section-title">🎨 10 大美学流派总揽 <span>(每行在视觉/圆角/边框/光影上均有本质区别)</span></div>
    <div class="style-legend">
      {legend_html}
    </div>

    <div class="section-title">🗺️ 10×10 效果矩阵表 <span>(点击任意单元格直接查看对应项目与风格)</span></div>
    <div class="matrix-table-wrap">
      <table>
        <thead>
          <tr>
            <th class="proj-th">项目端 \\ 美学风格</th>
            {th_html}
          </tr>
        </thead>
        <tbody>
          {tbody_html}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>
"""
    with open(matrix_path, "w", encoding="utf-8") as f:
        f.write(matrix_html)
    print("成功生成全局矩阵总览看板: D:\\Project\\PEMS\\Static\\matrix.html")

if __name__ == "__main__":
    build_all()
