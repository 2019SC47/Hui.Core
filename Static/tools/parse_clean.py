import re
import html as html_parser

files = [
    ("link1_56d67294db0d", r"D:\Project\PEMS\Static\tools\link1_56d67294db0d.html"),
    ("link2_2e777294d80d", r"D:\Project\PEMS\Static\tools\link2_2e777294d80d.html"),
    ("link3_988b72810e8b", r"D:\Project\PEMS\Static\tools\link3_988b72810e8b.html"),
]

for name, fp in files:
    with open(fp, 'r', encoding='utf-8', errors='ignore') as f:
        html = f.read()
    
    # 查找 title
    title_match = re.search(r'<title>(.*?)</title>', html)
    title = title_match.group(1) if title_match else ""
    
    # 清理页面
    c = re.sub(r'<script.*?</script>', '', html, flags=re.DOTALL)
    c = re.sub(r'<style.*?</style>', '', c, flags=re.DOTALL)
    c = re.sub(r'<svg.*?</svg>', '', c, flags=re.DOTALL)
    
    # 将块级标签替换为换行
    c = re.sub(r'</?(?:div|p|h[1-6]|li|ul|ol|section|article|header|footer|br|blockquote|table|tr)[^>]*>', '\n', c)
    c = re.sub(r'<[^>]+>', ' ', c)
    c = html_parser.unescape(c)
    
    lines = [line.strip() for line in c.split('\n') if line.strip()]
    
    outpath = rf"D:\Project\PEMS\Static\tools\{name}_clean.txt"
    with open(outpath, 'w', encoding='utf-8') as out:
        out.write(f"TITLE: {title}\n")
        out.write("="*70 + "\n\n")
        for line in lines:
            out.write(line + "\n")
    print(f"Parsed {name}: title = {title}, lines = {len(lines)}, output: {outpath}")
