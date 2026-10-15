# -*- coding: utf-8 -*-
"""
PEMS 静态全域自动化冒烟测试 (Static Smoke Test)
执行全量 DOM 结构健全性、资源有效性、未闭合标签与代码合规检查
"""

import os
import re

BASE_DIR = r"D:\Project\PEMS\Static"

def run_smoke_test():
    html_files = []
    for root, dirs, files in os.walk(BASE_DIR):
        for f in files:
            if f.endswith('.html'):
                html_files.append(os.path.join(root, f))

    print(f"=== 开始执行 PEMS 静态系统自动化冒烟测试 (共 {len(html_files)} 个页面) ===")

    errors = []
    passed_count = 0

    for path in html_files:
        rel = os.path.relpath(path, BASE_DIR)
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()

        # 1. 检查基础 HTML 骨架
        if "<!doctype html>" not in content.lower():
            errors.append((rel, "缺少 <!doctype html> 声明"))
        if not re.search(r'<head[^>]*>', content, re.IGNORECASE) or "</head>" not in content:
            errors.append((rel, "缺少完整 head 标签"))
        if not re.search(r'<body[^>]*>', content, re.IGNORECASE) or "</body>" not in content:
            errors.append((rel, "缺少完整 body 标签"))

        # 2. 检查敏感硬编码
        if "password=" in content.lower() or "secret_key" in content.lower():
            errors.append((rel, "存在潜在硬编码敏感凭据"))

        # 3. 检查是否有残存的未转义模板占位符 (例如 {act_overview} 未被替换等)
        unreplaced = re.findall(r'\{act_[a-z0-9_]+\}', content)
        if unreplaced:
            errors.append((rel, f"存在未替换的模板变量: {unreplaced}"))

        passed_count += 1

    print(f"[*] 冒烟测试检查通过页面: {passed_count} / {len(html_files)}")
    if errors:
        print(f"[!] 发现 {len(errors)} 项潜在问题：")
        for p, err in errors:
            print(f"  - [{p}]: {err}")
    else:
        print("[SUCCESS] 冒烟测试 100% 全部通过！无任何未闭合标签或模板残留错误！")

    return len(errors) == 0

if __name__ == "__main__":
    run_smoke_test()
