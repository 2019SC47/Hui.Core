import os

web_dir = r'D:\Project\PEMS\Static\Web'

updated = 0
for root, dirs, files in os.walk(web_dir):
    for f in files:
        if f.endswith('.html'):
            p = os.path.join(root, f)
            with open(p, 'r', encoding='utf-8', errors='ignore') as fp:
                cnt = fp.read()
            if 'theme.js' not in cnt:
                rel = os.path.relpath(p, web_dir)
                depth = rel.count(os.sep)
                if depth == 1:
                    js_src = '../assets/js/theme.js'
                elif depth == 2:
                    js_src = '../../assets/js/theme.js'
                else:
                    js_src = './assets/js/theme.js'
                
                inject = f'<script src="{js_src}"></script>\n'
                if '</body>' in cnt:
                    new_cnt = cnt.replace('</body>', f'{inject}</body>')
                else:
                    new_cnt = cnt + '\n' + inject
                
                with open(p, 'w', encoding='utf-8') as fp:
                    fp.write(new_cnt)
                print(f'Injected theme.js into: {rel} (src={js_src})')
                updated += 1

print(f'Completed. Total Web pages injected: {updated}')
