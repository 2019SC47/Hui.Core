import re
import html as html_parser

files = [
    ("link1_56d67294db0d", r"D:\Project\PEMS\Static\tools\link1_56d67294db0d.html"),
    ("link2_2e777294d80d", r"D:\Project\PEMS\Static\tools\link2_2e777294d80d.html"),
    ("link3_988b72810e8b", r"D:\Project\PEMS\Static\tools\link3_988b72810e8b.html"),
]

for name, filepath in files:
    with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
        content = f.read()
    
    title_match = re.search(r'<title>(.*?)</title>', content)
    title = title_match.group(1) if title_match else "No Title"
    
    # 去除 script, style, svg
    c = re.sub(r'<script.*?</script>', '', content, flags=re.DOTALL)
    c = re.sub(r'<style.*?</style>', '', c, flags=re.DOTALL)
    c = re.sub(r'<svg.*?</svg>', '', c, flags=re.DOTALL)
    
    # 替换各种块级标签为换行
    c = re.sub(r'</?(?:div|p|h\d|li|ul|ol|section|article|header|footer|br|blockquote|table|tr)[^>]*>', '\n', c)
    # 替换其他标签为空
    c = re.sub(r'<[^>]+>', ' ', c)
    c = html_parser.unescape(c)
    
    lines = [line.strip() for line in c.split('\n') if line.strip()]
    
    outpath = rf"D:\Project\PEMS\Static\tools\{name}_parsed.txt"
    with open(outpath, 'w', encoding='utf-8') as out:
        out.write(f"TITLE: {title}\n")
        out.write("="*60 + "\n\n")
        for line in lines:
            out.write(line + "\n")
    print(f"Processed {name}: title='{title}', lines={len(lines)}, saved to {outpath}")
