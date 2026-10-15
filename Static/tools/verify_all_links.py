import os
import re

root_dir = r'D:\Project\PEMS\Static'

html_files = []
for r, d, files in os.walk(root_dir):
    for f in files:
        if f.endswith('.html'):
            html_files.append(os.path.join(r, f))

print(f'Starting verification across {len(html_files)} HTML files...')

total_links_checked = 0
broken_links = []

href_src_pattern = re.compile(r'(?:href|src)=["\']([^"\']+)["\']')

for p in html_files:
    rel_p = os.path.relpath(p, root_dir)
    file_dir = os.path.dirname(p)
    with open(p, 'r', encoding='utf-8', errors='ignore') as fp:
        cnt = fp.read()
    
    matches = href_src_pattern.findall(cnt)
    for target in matches:
        target = target.strip()
        # 跳过空链接、锚点、javascript、外链、邮件、about: 等
        if not target or target.startswith('#') or target.startswith('javascript:') or target.startswith('mailto:') or target.startswith('about:') or target.startswith('http://') or target.startswith('https://') or target.startswith('//'):
            continue
        
        # 移除 query 或 hash
        clean_target = target.split('?')[0].split('#')[0]
        if not clean_target:
            continue
        
        total_links_checked += 1
        resolved_path = os.path.normpath(os.path.join(file_dir, clean_target))
        if not os.path.exists(resolved_path):
            broken_links.append((rel_p, target, resolved_path))

print(f'Total local links checked: {total_links_checked}')
if broken_links:
    print(f'WARNING: Found {len(broken_links)} broken link(s):')
    for page, target, res in broken_links[:20]:
        print(f'  [In {page}] -> {target} (Resolved: {res})')
else:
    print('SUCCESS: 100% of all local links resolved cleanly! Zero 404s, zero broken paths!')
