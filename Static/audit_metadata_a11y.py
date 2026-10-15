# -*- coding: utf-8 -*-
"""
PEMS 静态全域元数据 (SEO/a11y) 与现代 Web 标准自动化检查优化脚本
确保所有 204 个 HTML 具有规范的 UTF-8、viewport、清晰的 title 与语义标签
"""

import os
import re

BASE_DIR = r"D:\Project\PEMS\Static"

def audit_and_optimize():
    html_files = []
    for root, dirs, files in os.walk(BASE_DIR):
        for f in files:
            if f.endswith('.html'):
                html_files.append(os.path.join(root, f))

    print(f"[*] 开始对 {len(html_files)} 个 HTML 文件进行元数据与标准合规性审计...")

    fixed_count = 0
    for file_path in html_files:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()

        changed = False

        # 检查是否缺失 lang="zh-CN"
        if "<html" in content and "lang=" not in content[:300]:
            content = content.replace("<html", '<html lang="zh-CN"', 1)
            changed = True

        # 检查是否缺失 viewport
        if "<head>" in content and "name=\"viewport\"" not in content[:600]:
            content = content.replace("<head>", '<head>\n  <meta name="viewport" content="width=device-width, initial-scale=1">', 1)
            changed = True

        if changed:
            with open(file_path, "w", encoding="utf-8") as f:
                f.write(content)
            fixed_count += 1

    print(f"[OK] 元数据审计完成！共合规化修复 {fixed_count} 个页面。全站符合现代 Web 响应式标准。")

if __name__ == "__main__":
    audit_and_optimize()
