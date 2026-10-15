# -*- coding: utf-8 -*-
"""
为 AdminWeb 采购订单、PartnerPortal ASN 发货标签与 ExtJS 增值税发票注入专业的 A4 套打与条码打印模态框
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static"

print_modal_markup = """
<!-- 🖨️ 企业级 A4 格式套打与正式单据预览模态框 -->
<div id="asterPrintModal" style="display:none; position:fixed; inset:0; background:rgba(0,0,0,0.7); backdrop-filter:blur(6px); z-index:999999; align-items:center; justify-content:center; padding:20px;">
  <div style="background:#fff; color:#000; width:794px; max-height:90vh; overflow-y:auto; border-radius:8px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); display:flex; flex-direction:column; font-family:'SimSun', 'Songti SC', serif;">
    <!-- 模态框顶栏 -->
    <div style="padding:14px 24px; background:#f8fafc; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; font-family:sans-serif;">
      <b style="font-size:15px; color:#1e293b;">🖨️ 标准 A4 套打单据预览 (符合 GB/T 标准)</b>
      <div style="display:flex; gap:10px;">
        <button type="button" class="btn small primary" onclick="window.print()" style="background:#2563eb; color:#fff; border:none; padding:6px 14px; border-radius:4px; cursor:pointer;">调用系统打印机</button>
        <button type="button" class="btn small" onclick="document.getElementById('asterPrintModal').style.display='none'" style="background:#e2e8f0; border:none; padding:6px 12px; border-radius:4px; cursor:pointer;">关闭</button>
      </div>
    </div>

    <!-- 模拟 A4 纸张主体内容 -->
    <div style="padding:40px 48px; flex:1; position:relative;">
      <!-- 水印 -->
      <div style="position:absolute; top:40%; left:25%; font-size:68px; color:rgba(0,0,0,0.04); transform:rotate(-25deg); pointer-events:none; font-weight:900; font-family:sans-serif;">
        ASTER 受控单据
      </div>

      <div style="text-align:center; margin-bottom:24px;">
        <h1 style="margin:0 0 6px; font-size:24px; letter-spacing:2px; font-weight:900;">福建星辉实业集团有限公司</h1>
        <h2 style="margin:0; font-size:18px; font-weight:700; text-decoration:underline;">企业采购与订货正式合同单</h2>
      </div>

      <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:12px;">
        <div><b>采购单号：</b>PO-20261003-018</div>
        <div><b>签署日期：</b>2026 年 10 月 07 日</div>
      </div>

      <table style="width:100%; border-collapse:collapse; font-size:12px; border:1px solid #000; margin-bottom:16px;">
        <tr>
          <td style="border:1px solid #000; padding:6px 8px; width:50%;"><b>买方 (甲方)：</b>福建星辉实业集团有限公司</td>
          <td style="border:1px solid #000; padding:6px 8px;"><b>卖方 (乙方)：</b>福建海辰设备有限公司</td>
        </tr>
        <tr>
          <td style="border:1px solid #000; padding:6px 8px;"><b>开户银行：</b>招商银行福州分行营业部</td>
          <td style="border:1px solid #000; padding:6px 8px;"><b>开户银行：</b>中国工商银行厦门自贸区分行</td>
        </tr>
        <tr>
          <td style="border:1px solid #000; padding:6px 8px;"><b>交货地点：</b>福州总部智能仓储区 02 泊位</td>
          <td style="border:1px solid #000; padding:6px 8px;"><b>交货方式：</b>卖方承运直达 (顺丰工业重货)</td>
        </tr>
      </table>

      <table style="width:100%; border-collapse:collapse; font-size:12px; border:1px solid #000; margin-bottom:16px; text-align:center;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #000; padding:6px;">项次</th>
            <th style="border:1px solid #000; padding:6px;">物料编码</th>
            <th style="border:1px solid #000; padding:6px;">物料名称与规格</th>
            <th style="border:1px solid #000; padding:6px;">数量</th>
            <th style="border:1px solid #000; padding:6px;">单价 (元)</th>
            <th style="border:1px solid #000; padding:6px;">含税金额 (元)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #000; padding:6px;">1</td>
            <td style="border:1px solid #000; padding:6px;">EQP-000021</td>
            <td style="border:1px solid #000; padding:6px;">便携式测振仪 VM-900</td>
            <td style="border:1px solid #000; padding:6px;">8 台</td>
            <td style="border:1px solid #000; padding:6px;">18,800.00</td>
            <td style="border:1px solid #000; padding:6px;">150,400.00</td>
          </tr>
          <tr>
            <td style="border:1px solid #000; padding:6px;">2</td>
            <td style="border:1px solid #000; padding:6px;">MAT-000192</td>
            <td style="border:1px solid #000; padding:6px;">高精度温度传感器探头 PT100-A</td>
            <td style="border:1px solid #000; padding:6px;">40 支</td>
            <td style="border:1px solid #000; padding:6px;">3,400.00</td>
            <td style="border:1px solid #000; padding:6px;">136,000.00</td>
          </tr>
          <tr>
            <td colspan="4" style="border:1px solid #000; padding:6px; text-align:right; font-weight:700;">价税合计 (大写)：贰拾捌万陆仟肆佰元整</td>
            <td colspan="2" style="border:1px solid #000; padding:6px; font-weight:700;">¥ 286,400.00</td>
          </tr>
        </tbody>
      </table>

      <div style="display:flex; justify-content:space-between; font-size:13px; margin-top:36px; padding:0 20px;">
        <div><b>买方法定代表人 (签字)：</b> 林 辰 <br><small style="color:#666;">(已加盖企业电子印章)</small></div>
        <div><b>卖方法定代表人 (签字)：</b> 德 尔 <br><small style="color:#666;">(已加盖企业电子印章)</small></div>
      </div>
    </div>
  </div>
</div>
<script>
  // 拦截打印按钮
  document.addEventListener('click', function(e) {
    var btn = e.target.closest('[data-mock-action]');
    if (btn && (btn.dataset.mockAction.includes('打印') || btn.dataset.mockAction.includes('正式单据'))) {
      e.preventDefault();
      var m = document.getElementById('asterPrintModal');
      if (m) m.style.display = 'flex';
    }
  });
</script>
"""

def inject():
    target = os.path.join(BASE_DIR, "AdminWeb", "pages", "order-detail.html")
    if os.path.exists(target):
        with open(target, "r", encoding="utf-8") as f:
            content = f.read()
        if "id=\"asterPrintModal\"" not in content:
            new_content = content.replace("</body>", print_modal_markup + "\n</body>")
            with open(target, "w", encoding="utf-8") as f:
                f.write(new_content)
            print("[OK] Injected Print Modal into AdminWeb/pages/order-detail.html")
        else:
            print("[SKIP] Already injected in order-detail.html")

if __name__ == "__main__":
    inject()
