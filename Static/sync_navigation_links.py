# -*- coding: utf-8 -*-
"""
同步全端导航与侧边栏链路 (Sync All Navigation Menus)
保证所有新页面均被完整收录进对应的兄弟页面中，实现 100% 连通与相互导航。
"""

import os
import re

BASE_DIR = r"D:\Project\PEMS\Static"

# 1. 更新 AdminWeb/pages/*.html
def update_admin_pages():
    pages_dir = os.path.join(BASE_DIR, "AdminWeb", "pages")
    target_files = [f for f in os.listdir(pages_dir) if f.endswith(".html") and f != "login.html"]
    
    # 标准的运营与治理 nav-section 模版
    new_gov_section = """      <div class="nav-section">
        <div class="nav-label">运营与治理</div>
        <a class="nav-item {act_users}" href="users-permissions.html"><i class="nav-dot"></i><span>组织与权限</span></a>
        <a class="nav-item {act_tenant}" href="tenant-management.html"><i class="nav-dot"></i><span>SaaS多租户</span></a>
        <a class="nav-item {act_tokens}" href="api-tokens.html"><i class="nav-dot"></i><span>API开放密钥</span></a>
        <a class="nav-item {act_mall}" href="mall-ops.html"><i class="nav-dot"></i><span>商城运营</span></a>
        <a class="nav-item {act_audit}" href="content-audit.html"><i class="nav-dot"></i><span>内容风控</span></a>
        <a class="nav-item {act_notif}" href="notification-center.html"><i class="nav-dot"></i><span>消息与告警</span></a>
        <a class="nav-item {act_reports}" href="reports.html"><i class="nav-dot"></i><span>经营报表</span></a>
        <a class="nav-item {act_logs}" href="system-logs.html"><i class="nav-dot"></i><span>审计与日志</span></a>
      </div>"""

    for fname in target_files:
        fpath = os.path.join(pages_dir, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        # 匹配 <div class="nav-section">\s*<div class="nav-label">运营与治理</div>.*?</div>\s*<div class="nav-section">
        pattern = r'<div class="nav-section">\s*<div class="nav-label">运营与治理</div>[\s\S]*?</div>(?=\s*<div class="nav-section">)'
        
        # 确定谁是 active
        stem = fname.replace(".html", "")
        mapping = {
            "users-permissions": "users",
            "tenant-management": "tenant",
            "api-tokens": "tokens",
            "mall-ops": "mall",
            "content-audit": "audit",
            "notification-center": "notif",
            "reports": "reports",
            "system-logs": "logs"
        }
        active_key = mapping.get(stem, "")
        
        repl = new_gov_section
        for k in ["users", "tenant", "tokens", "mall", "audit", "notif", "reports", "logs"]:
            if k == active_key:
                repl = repl.replace(f"{{act_{k}}}", "active")
            else:
                repl = repl.replace(f"{{act_{k}}}", "")
        
        if re.search(pattern, content):
            new_content = re.sub(pattern, repl, content, count=1)
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(new_content)
            print(f"[AdminWeb] 更新成功: {fname}")


# 2. 更新 PartnerPortal/pages/*.html
def update_partner_pages():
    pages_dir = os.path.join(BASE_DIR, "PartnerPortal", "pages")
    target_files = [f for f in os.listdir(pages_dir) if f.endswith(".html") and f != "login.html"]
    
    new_biz_section = """      <div class="nav-section">
        <div class="nav-label">业务协同</div>
        <a class="nav-item {act_rfq}" href="rfq.html"><i class="nav-dot"></i><span>寻价与报价 (RFQ)</span></a>
        <a class="nav-item {act_po}" href="po.html"><i class="nav-dot"></i><span>采购订单确认</span></a>
        <a class="nav-item {act_asn}" href="asn-shipping.html"><i class="nav-dot"></i><span>发货通知单 (ASN)</span></a>
        <a class="nav-item {act_bidding}" href="bidding.html"><i class="nav-dot"></i><span>招投标与电子竞价</span></a>
        <a class="nav-item {act_finance}" href="finance.html"><i class="nav-dot"></i><span>财务对账单</span></a>
        <a class="nav-item {act_settle}" href="finance-settlement.html"><i class="nav-dot"></i><span>数电发票直连结算</span></a>
      </div>"""

    for fname in target_files:
        fpath = os.path.join(pages_dir, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        pattern = r'<div class="nav-section">\s*<div class="nav-label">业务协同</div>[\s\S]*?</div>(?=\s*<div class="nav-section">)'
        
        stem = fname.replace(".html", "")
        mapping = {
            "rfq": "rfq",
            "po": "po",
            "asn-shipping": "asn",
            "bidding": "bidding",
            "finance": "finance",
            "finance-settlement": "settle"
        }
        active_key = mapping.get(stem, "")
        
        repl = new_biz_section
        for k in ["rfq", "po", "asn", "bidding", "finance", "settle"]:
            if k == active_key:
                repl = repl.replace(f"{{act_{k}}}", "active")
            else:
                repl = repl.replace(f"{{act_{k}}}", "")
        
        if re.search(pattern, content):
            new_content = re.sub(pattern, repl, content, count=1)
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(new_content)
            print(f"[PartnerPortal] 更新成功: {fname}")


# 3. 更新 ExtJS/pages/*.html
def update_extjs_pages():
    pages_dir = os.path.join(BASE_DIR, "ExtJS", "pages")
    target_files = [f for f in os.listdir(pages_dir) if f.endswith(".html") and f != "login.html"]
    
    new_mes_section = """      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">制造与执行 (MES)</div>
        <a class="nav-item {act_work}" href="work-orders.html"><i class="nav-dot"></i><span>生产排产工单</span></a>
        <a class="nav-item {act_dispatch}" href="dispatch.html"><i class="nav-dot"></i><span>车间派工看板</span></a>
        <a class="nav-item {act_bom}" href="bom-tree.html"><i class="nav-dot"></i><span>多层物料清单 (BOM)</span></a>
        <a class="nav-item {act_mrp}" href="mrp-run.html"><i class="nav-dot"></i><span>物料需求计划 (MRP)</span></a>
      </div>"""

    for fname in target_files:
        fpath = os.path.join(pages_dir, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        pattern = r'<div class="nav-section">\s*<div class="nav-label"[^>]*>制造与执行 \(MES\)</div>[\s\S]*?</div>(?=\s*<div class="nav-section">)'
        
        stem = fname.replace(".html", "")
        mapping = {
            "work-orders": "work",
            "dispatch": "dispatch",
            "bom-tree": "bom",
            "mrp-run": "mrp"
        }
        active_key = mapping.get(stem, "")
        
        repl = new_mes_section
        for k in ["work", "dispatch", "bom", "mrp"]:
            if k == active_key:
                repl = repl.replace(f"{{act_{k}}}", "active")
            else:
                repl = repl.replace(f"{{act_{k}}}", "")
        
        if re.search(pattern, content):
            new_content = re.sub(pattern, repl, content, count=1)
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(new_content)
            print(f"[ExtJS] 更新成功: {fname}")


# 4. 更新 BigScreen/pages/*.html 的顶栏
def update_bigscreen_pages():
    pages_dir = os.path.join(BASE_DIR, "BigScreen", "pages")
    target_files = [f for f in os.listdir(pages_dir) if f.endswith(".html")]

    new_links = """        <div style="display:flex; gap:8px;">
          <a href="manufacturing.html" class="tag {act_mfg}" style="text-decoration:none;">制造指挥屏</a>
          <a href="school.html" class="tag {act_school}" style="text-decoration:none;">实训运营屏</a>
          <a href="executive.html" class="tag {act_exec}" style="text-decoration:none;">高管驾驶舱</a>
          <a href="logistics.html" class="tag {act_log}" style="text-decoration:none;">全国智能物流</a>
          <a href="energy.html" class="tag {act_energy}" style="text-decoration:none;">零碳园区能耗</a>
          <a href="iot-sensors.html" class="tag {act_iot}" style="text-decoration:none;">IoT 设备态势</a>
          <a href="security-ops.html" class="tag {act_sec}" style="text-decoration:none;">网络安全风控</a>
        </div>"""

    for fname in target_files:
        fpath = os.path.join(pages_dir, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        pattern = r'<div style="display:flex; gap:8px;">[\s\S]*?</div>(?=\s*</div>\s*<div style="display:flex; align-items:center; gap:12px;">)'
        
        stem = fname.replace(".html", "")
        mapping = {
            "manufacturing": "mfg",
            "school": "school",
            "executive": "exec",
            "logistics": "log",
            "energy": "energy",
            "iot-sensors": "iot",
            "security-ops": "sec"
        }
        active_key = mapping.get(stem, "")
        
        repl = new_links
        for k in ["mfg", "school", "exec", "log", "energy", "iot", "sec"]:
            if k == active_key:
                repl = repl.replace(f"{{act_{k}}}", "accent")
            else:
                repl = repl.replace(f"{{act_{k}}}", "")
        
        if re.search(pattern, content):
            new_content = re.sub(pattern, repl, content, count=1)
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(new_content)
            print(f"[BigScreen] 更新成功: {fname}")


def main():
    print("=== 开始同步全域导航菜单 ===")
    update_admin_pages()
    update_partner_pages()
    update_extjs_pages()
    update_bigscreen_pages()
    print("[SUCCESS] 全域导航更新完成！")

if __name__ == "__main__":
    main()
