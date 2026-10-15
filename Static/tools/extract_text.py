import re

with open(r'D:\Project\PEMS\Static\tools\dump1.html', 'r', encoding='utf-8') as f:
    html = f.read()

print("Title tag:", re.findall(r'<title>(.*?)</title>', html))

cleaned = re.sub(r'<script.*?</script>', '', html, flags=re.DOTALL)
cleaned = re.sub(r'<style.*?</style>', '', cleaned, flags=re.DOTALL)
cleaned = re.sub(r'<svg.*?</svg>', '', cleaned, flags=re.DOTALL)
text = re.sub(r'<[^>]+>', '\n', cleaned)
lines = [l.strip() for l in text.split('\n') if l.strip()]
print(f"Total non-empty lines: {len(lines)}")
print("First 100 lines:")
for l in lines[:100]:
    print(l)
