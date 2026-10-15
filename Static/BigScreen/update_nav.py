# -*- coding: utf-8 -*-
import os

d = r"D:\Project\PEMS\Static\BigScreen\pages"
target_files = [f for f in os.listdir(d) if f.endswith(".html")]

for fname in target_files:
    fpath = os.path.join(d, fname)
    with open(fpath, "r", encoding="utf-8") as f:
        content = f.read()

    # 替换导航中的按钮组
    old_block_marker = '<a href="manufacturing.html"'
    if old_block_marker in content and "erp-cockpit.html" not in content:
        # 寻找包含 manufacturing.html 的导航栏
        import re
        pattern = r'<div style="display:flex; gap:8px;">[\s\S]*?</div>(?=\s*</div>\s*<div style="display:flex; align-items:center; gap:12px;">)'
        
        stem = fname.replace(".html", "")
        links = [
            ("manufacturing.html", "制造指挥屏", "mfg"),
            ("erp-cockpit.html", "MOM全息驾驶舱", "cockpit"),
            ("school.html", "实训运营屏", "school"),
            ("executive.html", "高管驾驶舱", "exec"),
            ("logistics.html", "全国智能物流", "log"),
            ("energy.html", "零碳园区能耗", "energy"),
            ("iot-sensors.html", "IoT 设备态势", "iot"),
            ("security-ops.html", "网络安全风控", "sec")
        ]
        
        mapping = {
            "manufacturing": "mfg",
            "erp-cockpit": "cockpit",
            "school": "school",
            "executive": "exec",
            "logistics": "log",
            "energy": "energy",
            "iot-sensors": "iot",
            "security-ops": "sec"
        }
        active_key = mapping.get(stem, "")
        
        html_parts = ['<div style="display:flex; gap:8px;">']
        for href, title, key in links:
            cls = "tag accent" if key == active_key else "tag"
            html_parts.append(f'          <a href="{href}" class="{cls}" style="text-decoration:none;">{title}</a>')
        html_parts.append('        </div>')
        new_nav = "\n".join(html_parts)
        
        if re.search(pattern, content):
            new_content = re.sub(pattern, new_nav, content, count=1)
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(new_content)
            print(f"[BigScreen Nav] Updated: {fname}")

print("[SUCCESS] BigScreen 导航栏全面接入 erp-cockpit.html！")
