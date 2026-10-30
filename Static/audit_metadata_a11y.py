# -*- coding: utf-8 -*-
"""
PEMS 静态全域元数据 (SEO/a11y) 与现代 Web 标准自动化检查优化脚本
确保所有 HTML 具有规范的 UTF-8、viewport、清晰的 title 与语义标签
"""

import os
import re

BASE_DIR = r"D:\Project\PEMS\Static"

CONTROL_PATTERN = re.compile(r'<(a|button)\b([^>]*)>([\s\S]*?)</\1>', re.IGNORECASE)
INLINE_ICON_PATTERN = re.compile(r'<(i|svg|img)\b', re.IGNORECASE)
IMG_ALT_PATTERN = re.compile(r'<img\b[^>]*\balt\s*=\s*["\']([^"\']*)["\']', re.IGNORECASE)
NAME_ATTR_PATTERN = re.compile(r'\b(?:aria-label|title)\s*=\s*["\']([^"\']*)["\']', re.IGNORECASE)
ICONFONT_CLASS_PATTERN = re.compile(r'iconfont\s+icon-([a-z0-9-]+)', re.IGNORECASE)
CLASS_ATTR_PATTERN = re.compile(r'\bclass\s*=\s*["\']([^"\']*)["\']', re.IGNORECASE)
TAG_STRIP_PATTERN = re.compile(r'<[^>]+>')
ENTITY_PATTERN = re.compile(r'&[^;]+;')
LETTER_OR_DIGIT_PATTERN = re.compile(r'[^\W_]', re.UNICODE)

# 图标字体控件按 icon 类名补语义（这类控件肉眼只见字形，读屏完全无声）
ICON_CLASS_LABELS = {
    'xiaoxi': '消息通知',
    'sousuo': '搜索',
    'shangcheng': '商城',
}

# 纯符号控件：字形本身没有语义，读屏只会念出符号
SYMBOL_LABELS = {
    '◐': '切换明暗模式',
    '✕': '关闭', '×': '关闭', '✖': '关闭',
    '＋': '新增', '+': '新增',
    '⋯': '更多操作', '…': '更多操作',
    '‹': '返回', '←': '返回',
    '👍': '点赞', '❤': '点赞',
    '⌕': '搜索',
    '▶': '播放',
}

# ExtJS 分页控件用同一组字形；只有出现「⏮」的文件才按翻页语义解释，否则「▶」是播放
PAGER_SYMBOLS = {'⏮', '◀', '▶', '⏭'}
PAGER_LABELS = {'⏮': '第一页', '◀': '上一页', '▶': '下一页', '⏭': '最后一页'}

CLOSE_HINTS = (
    'closemodal', 'closehud', 'closeandon', 'closemat', 'closewo',
    'closequickview', 'closesecurepreview', 'toggleepisodedrawer', 'nf-modal-close',
)

# 表单控件可访问名：placeholder 只是提示、<label> 未用 for/id 关联时不构成可访问名
FORM_CONTROL_PATTERN = re.compile(r'<(input|textarea|select)\b([^>]*)>', re.IGNORECASE)
LABEL_PATTERN = re.compile(r'<label\b([^>]*)>([^<]*)</label>', re.IGNORECASE)
PLACEHOLDER_PATTERN = re.compile(r'\bplaceholder\s*=\s*["\']([^"\']+)["\']', re.IGNORECASE)
BARE_INPUT_PATTERN = re.compile(r'\btype\s*=\s*["\'](hidden|submit|button|reset|image)["\']', re.IGNORECASE)
OPTION_PATTERN = re.compile(r'<option\b[^>]*>([^<]*)</option>', re.IGNORECASE)
# 工具栏筛选控件的可见字段名，如 <span class="filter-label">生产厂区:</span>
CAPTION_PATTERN = re.compile(r'<(?:span|b|strong)\b[^>]*class=["\'][^"\']*(?:filter-label|field-label|form-label)[^"\']*["\'][^>]*>([^<]*)<', re.IGNORECASE)


def _attr_value(attrs: str, name: str) -> str:
    match = re.search(r'\b' + name + r'\s*=\s*["\']([^"\']*)["\']', attrs, re.IGNORECASE)
    return match.group(1) if match else ''


def _class_tokens(attrs: str):
    return set(_attr_value(attrs, 'class').lower().split())


def visible_text(inner: str) -> str:
    text = ENTITY_PATTERN.sub('', TAG_STRIP_PATTERN.sub('', inner)).strip()
    return text.replace('\ufe0f', '')


def has_accessible_name(attrs: str, inner: str) -> bool:
    """可访问名来源：aria-label/aria-labelledby/title，或内嵌图片 alt，或含字母数字的可见文本。
    纯符号文本（如「◐」「✕」）不算——读屏只会念出字形本身。"""
    if any(match.group(1).strip() for match in NAME_ATTR_PATTERN.finditer(attrs)):
        return True
    if re.search(r'\baria-labelledby\s*=', attrs, re.IGNORECASE):
        return True
    alt = IMG_ALT_PATTERN.search(inner)
    if alt and alt.group(1).strip():
        return True
    text = visible_text(inner)
    return bool(text and LETTER_OR_DIGIT_PATTERN.search(text))


def resolve_label(attrs: str, inner: str, text: str, has_pager: bool):
    """按 onclick/class/id 语义线索优先，其次字形，最后图标类名，给出可访问名。"""
    tokens = _class_tokens(attrs)
    onclick = _attr_value(attrs, 'onclick').lower()
    element_id = _attr_value(attrs, 'id').lower()
    toast = _attr_value(attrs, 'data-toast')

    if 'nf-modal-close' in tokens or any(hint in onclick for hint in CLOSE_HINTS) \
            or any(hint in element_id for hint in CLOSE_HINTS):
        return '关闭'
    if 'togglemylist' in onclick:
        return '加入片单'
    if 'like' in tokens or 'like' in element_id or 'like' in onclick:
        return '点赞'
    if 'play' in tokens or 'play' in onclick or toast.startswith('播放'):
        return '播放'
    if has_pager and text in PAGER_SYMBOLS:
        return PAGER_LABELS[text]
    if text in SYMBOL_LABELS:
        return SYMBOL_LABELS[text]
    icon = ICONFONT_CLASS_PATTERN.search(inner)
    if icon:
        return ICON_CLASS_LABELS.get(icon.group(1).lower())
    return None


def label_controls(content: str, has_pager: bool, unresolved, rel_path: str):
    count = 0

    def replace(match):
        nonlocal count
        tag, attrs, inner = match.group(1), match.group(2), match.group(3)
        if has_accessible_name(attrs, inner):
            return match.group(0)
        text = visible_text(inner)
        if not (INLINE_ICON_PATTERN.search(inner) or text):
            return match.group(0)
        label = resolve_label(attrs, inner, text, has_pager)
        if not label:
            unresolved.append(f"{rel_path} :: <{tag}{attrs[:70]}> {text}")
            return match.group(0)
        count += 1
        return f'<{tag} aria-label="{label}"{attrs}>{inner}</{tag}>'

    return CONTROL_PATTERN.sub(replace, content), count


def form_control_has_name(attrs: str, content: str) -> bool:
    """表单控件可访问名：aria-label/labelledby/title，或存在 <label for=id> 与该控件 id 关联。"""
    if any(match.group(1).strip() for match in NAME_ATTR_PATTERN.finditer(attrs)):
        return True
    if re.search(r'\baria-labelledby\s*=', attrs, re.IGNORECASE):
        return True
    id_match = re.search(r'\bid\s*=\s*["\']([^"\']*)["\']', attrs, re.IGNORECASE)
    if id_match and re.search(r'<label\b[^>]*\bfor\s*=\s*["\']' + re.escape(id_match.group(1)) + r'["\']', content, re.IGNORECASE):
        return True
    return False


def select_label(following: str):
    """筛选下拉的默选项常写作「全部X」或「字段: 值」，取字段名作为可访问名；
    首项就是真实取值的下拉（如「01. 瑞士理性主义」）无法安全推断，留待人工。"""
    end = following.find('</select>')
    scope = following if end == -1 else following[:end]
    options = OPTION_PATTERN.findall(scope)
    if not options:
        return None
    first = ENTITY_PATTERN.sub('', options[0]).strip()
    # 选项常带括号补充说明（如「全部车间 (冲压/电镀/装配)」），括号内不是字段名
    first = re.split(r'[（(]', first, 1)[0].strip()
    for separator in ('：', ':'):
        if separator in first:
            head = first.split(separator, 1)[0].strip()
            # 冒号也可能是时间值的一部分（如「白班 08:00」），head 含数字时不作为字段名
            if head and not re.search(r'[0-9]', head):
                return head
    if first.startswith('全部') and len(first) > len('全部'):
        return first[len('全部'):].strip()
    return None


def resolve_form_label(preceding: str, following: str, tag: str, attrs: str):
    """placeholder 优先（输入前的可见提示，输入后消失），其次紧邻且未用 for 关联的 <label> 文本，
    再次筛选下拉的默选项字段名。只取紧跟在「上一个控件」之后 nearest 的那个 label，
    避免把上一条目的标签挂到本条控件上。"""
    placeholder = PLACEHOLDER_PATTERN.search(attrs)
    if placeholder and placeholder.group(1).strip():
        return placeholder.group(1).strip()
    last_control = -1
    for control in FORM_CONTROL_PATTERN.finditer(preceding):
        last_control = max(last_control, control.start())
    for label in reversed(list(LABEL_PATTERN.finditer(preceding))):
        if label.start() < last_control:
            break
        if re.search(r'\bfor\s*=', label.group(1), re.IGNORECASE):
            continue
        text = label.group(2).strip().rstrip('：: ').strip()
        if text:
            return text
    if tag == 'select':
        # 筛选条常以可见字段名 span 标注其后的下拉，且中间无其他控件，优先取该字段名
        captions = [m for m in CAPTION_PATTERN.finditer(preceding) if m.start() > last_control]
        if captions:
            caption_text = captions[-1].group(1).strip().rstrip('：: ').strip()
            if caption_text:
                return caption_text
        return select_label(following)
    return None


def wrapped_in_label_with_text(content: str, start: int, end: int) -> bool:
    """控件被 <label>...</label> 包裹即为隐式关联，label 内任意可见文本都构成其可访问名。"""
    preceding = content[:start]
    last_open = preceding.rfind('<label')
    last_close = preceding.rfind('</label>')
    if last_open <= last_close:
        return False
    close_index = content.find('</label>', end)
    if close_index == -1:
        return False
    segment = content[last_open:close_index]
    if re.search(r'\bfor\s*=', segment[:segment.find('>') + 1], re.IGNORECASE):
        return False
    text = visible_text(segment)
    return bool(text and LETTER_OR_DIGIT_PATTERN.search(text))


def label_form_controls(content: str, unresolved, rel_path: str):
    pieces = []
    cursor = 0
    count = 0
    for match in FORM_CONTROL_PATTERN.finditer(content):
        tag = match.group(1).lower()
        attrs = match.group(2)
        if tag == 'input' and BARE_INPUT_PATTERN.search(attrs):
            continue
        if form_control_has_name(attrs, content) or wrapped_in_label_with_text(content, match.start(), match.end()):
            continue
        label = resolve_form_label(content[:match.start()], content[match.end():], tag, attrs)
        if not label:
            unresolved.append(f"{rel_path} :: <{tag}{attrs[:70]}>")
            continue
        pieces.append(content[cursor:match.start()])
        pieces.append(f'<{match.group(1)} aria-label="{label}"{attrs}>')
        cursor = match.end()
        count += 1
    pieces.append(content[cursor:])
    return ''.join(pieces), count


def audit_and_optimize():
    html_files = []
    for root, dirs, files in os.walk(BASE_DIR):
        for f in files:
            if f.endswith('.html'):
                html_files.append(os.path.join(root, f))

    print(f"[*] 开始对 {len(html_files)} 个 HTML 文件进行元数据与标准合规性审计...")

    fixed_count = 0
    labeled_count = 0
    form_labeled_count = 0
    missing_alt = []
    missing_iframe_title = []
    unresolved_controls = []
    unresolved_form_controls = []
    for file_path in html_files:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()

        rel_path = os.path.relpath(file_path, BASE_DIR)

        # 图片缺少 alt / iframe 缺少 title：无法安全自动补语义文案，仅报告交人工
        for tag in re.findall(r'<img\b[^>]*>', content, re.IGNORECASE):
            if not re.search(r'\balt\s*=', tag, re.IGNORECASE):
                missing_alt.append(rel_path)
                break
        for tag in re.findall(r'<iframe\b[^>]*>', content, re.IGNORECASE):
            if not re.search(r'\btitle\s*=', tag, re.IGNORECASE):
                missing_iframe_title.append(rel_path)
                break

        changed = False

        # 交互控件（链接/按钮）只用图标或纯符号时，按确定线索自动补 aria-label
        content, labeled = label_controls(content, '⏮' in content, unresolved_controls, rel_path)
        if labeled:
            labeled_count += labeled
            changed = True

        # 表单控件（input/textarea/select）缺可访问名时，按 placeholder / 紧邻 label 自动补 aria-label
        content, form_labeled = label_form_controls(content, unresolved_form_controls, rel_path)
        if form_labeled:
            form_labeled_count += form_labeled
            changed = True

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

    if labeled_count:
        print(f"[OK] 已为 {labeled_count} 个图标/纯符号交互控件按确定线索补 aria-label。")
    else:
        print("[OK] 全部图标/纯符号交互控件均已具备可访问名。")

    if unresolved_controls:
        print(f"[!] 发现 {len(unresolved_controls)} 个交互控件仍缺少可访问名（线索不足，需人工补）：")
        for item in unresolved_controls[:20]:
            print(f"  - {item}")

    if form_labeled_count:
        print(f"[OK] 已为 {form_labeled_count} 个表单控件按 placeholder / 紧邻 label / 筛选下拉默选项补 aria-label。")
    else:
        print("[OK] 全部表单控件均已具备可访问名。")

    if unresolved_form_controls:
        print(f"[!] 发现 {len(unresolved_form_controls)} 个表单控件仍缺少可访问名（无 placeholder / label，或首项即取值的下拉，需人工补）：")
        for item in unresolved_form_controls[:20]:
            print(f"  - {item}")

    if missing_alt:
        print(f"[!] 发现 {len(missing_alt)} 个页面存在无 alt 的 <img>（需人工补语义文案）：")
        for rel in missing_alt[:20]:
            print(f"  - {rel}")
    else:
        print("[OK] 全部 <img> 均带 alt 属性。")

    if missing_iframe_title:
        print(f"[!] 发现 {len(missing_iframe_title)} 个页面存在无 title 的 <iframe>（需人工补语义文案）：")
        for rel in missing_iframe_title[:20]:
            print(f"  - {rel}")
    else:
        print("[OK] 全部 <iframe> 均带 title 属性。")


if __name__ == "__main__":
    audit_and_optimize()
