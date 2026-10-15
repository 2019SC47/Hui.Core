# -*- coding: utf-8 -*-
"""
PEMS 静态全域超链接与资源引用自动化检测脚本
确保所有 HTML 页面之间的相对链接、CSS、JS 引用 100% 存在，无任何 404 死链。
"""

import os
import re
from urllib.parse import urlparse

BASE_DIR = r"D:\Project\PEMS\Static"

def verify_links():
    html_files = []
    for root, dirs, files in os.walk(BASE_DIR):
        for f in files:
            if f.endswith('.html'):
                html_files.append(os.path.join(root, f))

    print(f"[*] 发现待扫描 HTML 文件共: {len(html_files)} 个")

    broken_links = []
    checked_count = 0

    href_pattern = re.compile(r'(?:href|src)=["\']([^"\']+)["\']', re.IGNORECASE)
    loc_pattern = re.compile(r'location\.href=["\']([^"\']+)["\']', re.IGNORECASE)

    for html_path in html_files:
        with open(html_path, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()

        targets = href_pattern.findall(content) + loc_pattern.findall(content)
        html_dir = os.path.dirname(html_path)

        for target in targets:
            checked_count += 1
            # 排除外网、锚点、javascript、mailto、about:blank
            if target.startswith(('http://', 'https://', '#', 'javascript:', 'mailto:', 'data:', 'about:')):
                continue

            clean_target = target.split('?')[0].split('#')[0]
            if not clean_target:
                continue

            target_path = os.path.normpath(os.path.join(html_dir, clean_target))

            if not os.path.exists(target_path):
                rel_from = os.path.relpath(html_path, BASE_DIR)
                broken_links.append((rel_from, target, target_path))

    print(f"[*] 共校验链接引用 {checked_count} 处")
    if broken_links:
        print(f"[!] 发现 {len(broken_links)} 处失效链接：")
        for src, href, tgt in broken_links[:20]:
            print(f"  - 页面 [{src}] -> 目标不可达: [{href}]")
    else:
        print("[OK] 全域无任何断链，所有超链接与资源 100% 连通闭环！")

    return broken_links

if __name__ == '__main__':
    verify_links()
