# -*- coding: utf-8 -*-
"""
PEMS 静态全域超链接与资源引用自动化检测脚本
确保所有 HTML 页面之间的相对链接、CSS、JS 引用 100% 存在，无任何 404 死链。

除 href / src / location.href 属性外，同时扫描内联脚本字符串、onclick 与 style url()
里的相对图片路径——这类引用属性扫描看不到，曾让 mall.html 的悬空 cover-01.png 漏检。
"""

import os
import re

BASE_DIR = r"D:\Project\PEMS\Static"

# 属性引用：href / src / location.href
ATTR_PATTERN = re.compile(r'(?:href|src)=["\']([^"\']+)["\']', re.IGNORECASE)
LOC_PATTERN = re.compile(r'location\.href=["\']([^"\']+)["\']', re.IGNORECASE)
# 任意位置的相对图片路径：覆盖 onclick、内联 JS 字符串、style url() 等属性扫描不到的引用
ASSET_PATTERN = re.compile(r'["\'(]((?:\.\.?/)[^"\')\s]+\.(?:png|jpe?g|gif|webp|svg|ico))', re.IGNORECASE)
# Markdown 相对链接：](target) 与图片 ![](target)，覆盖 README 与 docs/ 说明文档
MD_PATTERN = re.compile(r'!?\[[^\]]*\]\(([^)\s]+)\)')
# 同页锚点：href="#frag"，校验同文件内是否真的存在该 id/name 目标
FRAG_PATTERN = re.compile(r'href=["\']#([A-Za-z][^"\']*)["\']', re.IGNORECASE)

EXTERNAL_PREFIXES = ('http://', 'https://', '#', 'javascript:', 'mailto:', 'data:', 'about:')


def is_external(target):
    return target.startswith(EXTERNAL_PREFIXES)


def anchor_target_exists(content, frag):
    """同页锚点目标：id="frag" 或旧式 name="frag"。"""
    return re.search(r'(?:id|name)=["\']' + re.escape(frag) + r'["\']', content, re.IGNORECASE) is not None


def collect_targets(content, is_markdown=False):
    """一个页面内需要校验的相对引用：属性引用、内联资源路径与 Markdown 链接取并集。"""
    targets = ATTR_PATTERN.findall(content) + LOC_PATTERN.findall(content) + ASSET_PATTERN.findall(content)
    if is_markdown:
        targets += MD_PATTERN.findall(content)
    return targets


def verify_links():
    html_files = []
    for root, dirs, files in os.walk(BASE_DIR):
        for f in files:
            if f.endswith('.html') or f.endswith('.md'):
                html_files.append(os.path.join(root, f))

    print(f"[*] 发现待扫描 HTML / Markdown 文件共: {len(html_files)} 个")

    broken_links = []
    broken_anchors = []
    checked = set()
    checked_frags = set()

    for html_path in html_files:
        with open(html_path, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()

        html_dir = os.path.dirname(html_path)
        rel_from = os.path.relpath(html_path, BASE_DIR)

        for frag in FRAG_PATTERN.findall(content):
            if frag in checked_frags:
                continue
            checked_frags.add(frag)
            if not anchor_target_exists(content, frag):
                broken_anchors.append((rel_from, '#' + frag))

        for target in collect_targets(content, html_path.endswith('.md')):
            if is_external(target):
                continue

            clean_target = target.split('?')[0].split('#')[0]
            if not clean_target:
                continue

            key = (html_path, clean_target)
            if key in checked:
                continue
            checked.add(key)

            target_path = os.path.normpath(os.path.join(html_dir, clean_target))

            if not os.path.exists(target_path):
                broken_links.append((rel_from, target, target_path))

    print(f"[*] 共校验链接引用 {len(checked)} 处（含内联脚本图片路径），同页锚点 {len(checked_frags)} 处")
    if broken_links:
        print(f"[!] 发现 {len(broken_links)} 处失效链接：")
        for src, href, tgt in broken_links[:20]:
            print(f"  - 页面 [{src}] -> 目标不可达: [{href}]")
    if broken_anchors:
        print(f"[!] 发现 {len(broken_anchors)} 处失效同页锚点：")
        for src, href in broken_anchors[:20]:
            print(f"  - 页面 [{src}] -> 锚点无对应 id: [{href}]")
    if not broken_links and not broken_anchors:
        print("[OK] 全域无任何断链，所有超链接、资源与同页锚点 100% 连通闭环！")

    return broken_links + broken_anchors


if __name__ == '__main__':
    verify_links()
