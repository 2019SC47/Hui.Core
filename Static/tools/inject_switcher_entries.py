import os

root_dir = r'D:\Project\PEMS\Static'

targets = [
    os.path.join(root_dir, 'index.html'),
    os.path.join(root_dir, 'matrix.html'),
    os.path.join(root_dir, 'gallery.html'),
    os.path.join(root_dir, 'AdminWeb', 'index.html'),
    os.path.join(root_dir, 'BigScreen', 'index.html'),
    os.path.join(root_dir, 'Electron', 'index.html'),
    os.path.join(root_dir, 'ExtJS', 'index.html'),
    os.path.join(root_dir, 'H5', 'index.html'),
    os.path.join(root_dir, 'PartnerPortal', 'index.html'),
    os.path.join(root_dir, 'UniApp', 'index.html'),
    os.path.join(root_dir, 'UniAppWork', 'index.html'),
    os.path.join(root_dir, 'Web', 'index.html'),
    os.path.join(root_dir, 'Wpf', 'index.html'),
]

for p in targets:
    if not os.path.exists(p):
        continue
    rel = os.path.relpath(p, root_dir)
    depth = rel.count(os.sep)
    if depth == 0:
        js_src = 'shared/switcher.js'
        css_href = 'shared/switcher.css'
    elif depth == 1:
        js_src = '../shared/switcher.js'
        css_href = '../shared/switcher.css'
    else:
        js_src = '../../shared/switcher.js'
        css_href = '../../shared/switcher.css'

    with open(p, 'r', encoding='utf-8', errors='ignore') as fp:
        cnt = fp.read()

    modified = False
    if 'switcher.css' not in cnt:
        css_tag = f'<link rel="stylesheet" href="{css_href}">\n'
        if '</head>' in cnt:
            cnt = cnt.replace('</head>', f'{css_tag}</head>')
            modified = True

    if 'switcher.js' not in cnt:
        js_tag = f'<script src="{js_src}"></script>\n'
        if '</body>' in cnt:
            cnt = cnt.replace('</body>', f'{js_tag}</body>')
            modified = True
        else:
            cnt = cnt + '\n' + js_tag
            modified = True

    if modified:
        with open(p, 'w', encoding='utf-8') as fp:
            fp.write(cnt)
        print(f'Injected switcher into: {rel}')
    else:
        print(f'Already has switcher: {rel}')

print('Done injecting switcher into portal entries.')
