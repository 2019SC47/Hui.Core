/**
 * 博客正文 Markdown 子集解析：输出结构化块与行内片段，由 markdown-body 组件用
 * view / text / image 渲染，全程不生成 HTML 字符串，原始 HTML 只会作为纯文本展示，
 * 从根上避开 v-html / rich-text 的注入面。
 *
 * 支持：ATX 标题、围栏代码块、引用、有序 / 无序列表、分隔线、图片、链接、
 * 粗体、斜体、行内代码；段落内单换行按硬换行处理，适配移动端阅读。
 */

export interface MarkdownRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  /** 链接地址；仅在白名单协议下保留，否则退化为普通文本。 */
  href?: string;
  /** 行内图片片段：text 存 alt，src 存地址。 */
  image?: boolean;
  src?: string;
}

export interface MarkdownBlock {
  type: 'heading' | 'paragraph' | 'code' | 'quote' | 'list' | 'hr' | 'image';
  level?: number;
  /** heading / code 的纯文本内容。 */
  text?: string;
  /** paragraph / quote 的逐行内容。 */
  lines?: MarkdownRun[][];
  ordered?: boolean;
  /** list 的逐项内容。 */
  items?: MarkdownRun[][];
  start?: number;
  src?: string;
  alt?: string;
}

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*([\w+#.-]*)[ \t]*$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const HEADING_RE = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const HR_RE = /^ {0,3}(?:-{3,}|\*{3,}|_{3,})[ \t]*$/;
const QUOTE_RE = /^ {0,3}> ?(.*)$/;
const UL_ITEM_RE = /^( {0,3})[-*+][ \t]+(.*)$/;
const OL_ITEM_RE = /^( {0,3})(\d{1,9})[.)][ \t]+(.*)$/;
const IMAGE_INLINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:[ \t]+"[^"]*")?\)/;
const IMAGE_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:[ \t]+"[^"]*")?\)[ \t]*$/;
const LINK_RE = /^\[([^\]]+)\]\(([^)\s]+)(?:[ \t]+"[^"]*")?\)/;
const BOLD_RE = /^(\*\*|__)(?=\S)([\s\S]*?\S)\1/;
const ITALIC_RE = /^(\*|_)(?=\S)([\s\S]*?\S)\1/;
const CODE_SPAN_RE = /^`([^`\n]+)`/;

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(FENCE_RE);
    if (fence) {
      const marker = fence[1][0];
      const body: string[] = [];
      index += 1;
      while (index < lines.length) {
        const close = lines[index].match(FENCE_CLOSE_RE);
        if (close && close[1][0] === marker) {
          index += 1;
          break;
        }
        body.push(lines[index]);
        index += 1;
      }
      // 未闭合围栏按到文末处理，不吞内容。
      blocks.push({ type: 'code', text: body.join('\n') });
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: runsText(parseInline(heading[2])) });
      index += 1;
      continue;
    }

    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' });
      index += 1;
      continue;
    }

    // 整行只有一张图片时升级为块级图片，渲染为宽度自适应。
    const imageLine = line.trim().match(IMAGE_LINE_RE);
    if (imageLine) {
      const src = resolveImageSrc(imageLine[2]);
      if (src) {
        blocks.push({ type: 'image', src, alt: imageLine[1] });
        index += 1;
        continue;
      }
    }

    if (QUOTE_RE.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length) {
        const match = lines[index].match(QUOTE_RE);
        if (!match) {
          break;
        }
        quoteLines.push(match[1]);
        index += 1;
      }
      blocks.push({ type: 'quote', lines: quoteLines.map(parseInline) });
      continue;
    }

    if (UL_ITEM_RE.test(line) || OL_ITEM_RE.test(line)) {
      const ordered = OL_ITEM_RE.test(line);
      const items: MarkdownRun[][] = [];
      let start = 1;
      while (index < lines.length) {
        const unordered = ordered ? null : lines[index].match(UL_ITEM_RE);
        const orderedItem = ordered ? lines[index].match(OL_ITEM_RE) : null;
        const current = ordered ? orderedItem : unordered;
        if (!current) {
          break;
        }
        if (ordered && items.length === 0) {
          start = Number(current[2]);
        }
        items.push(parseInline(current[ordered ? 3 : 2].trim()));
        index += 1;
      }
      blocks.push({ type: 'list', ordered, start, items });
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockBoundary(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ type: 'paragraph', lines: paragraph.map(parseInline) });
  }

  return blocks;
}

/** 段落收集的中断条件：遇到其它块级起始就收尾。 */
function isBlockBoundary(line: string): boolean {
  return (
    FENCE_RE.test(line) ||
    HEADING_RE.test(line) ||
    HR_RE.test(line) ||
    QUOTE_RE.test(line) ||
    UL_ITEM_RE.test(line) ||
    OL_ITEM_RE.test(line)
  );
}

function parseInline(input: string): MarkdownRun[] {
  const runs: MarkdownRun[] = [];
  let rest = input;
  let plain = '';

  const flush = (): void => {
    if (plain) {
      runs.push({ text: plain });
      plain = '';
    }
  };

  while (rest.length) {
    const start = findTokenStart(rest);
    if (start < 0) {
      plain += rest;
      break;
    }
    plain += rest.slice(0, start);
    const token = rest.slice(start);

    const code = token.match(CODE_SPAN_RE);
    if (code && startIsSafe(rest, start)) {
      flush();
      runs.push({ text: code[1], code: true });
      rest = token.slice(code[0].length);
      continue;
    }

    const image = IMAGE_INLINE_RE.test(token) ? token.match(IMAGE_INLINE_RE)! : null;
    if (image) {
      flush();
      const src = resolveImageSrc(image[2]);
      if (src) {
        runs.push({ text: image[1], image: true, src });
      } else {
        plain += image[1];
      }
      rest = token.slice(image[0].length);
      continue;
    }

    const link = token.match(LINK_RE);
    if (link && startIsSafe(rest, start)) {
      flush();
      const href = resolveHref(link[2]);
      for (const child of parseInline(link[1])) {
        runs.push(href && !child.image ? { ...child, href } : child);
      }
      rest = token.slice(link[0].length);
      continue;
    }

    const bold = token.match(BOLD_RE);
    if (bold && startIsSafe(rest, start)) {
      flush();
      for (const child of parseInline(bold[2])) {
        runs.push({ ...child, bold: true });
      }
      rest = token.slice(bold[0].length);
      continue;
    }

    const italic = token.match(ITALIC_RE);
    if (italic && startIsSafe(rest, start)) {
      flush();
      for (const child of parseInline(italic[2])) {
        runs.push({ ...child, italic: true });
      }
      rest = token.slice(italic[0].length);
      continue;
    }

    plain += token[0];
    rest = token.slice(1);
  }

  flush();
  return runs;
}

/**
 * 强调 / 链接符号只有在词边界上才生效，避免 a_b_c 这类普通文本被误斜体。
 * 规则：前面不能紧邻字母数字。
 */
function startIsSafe(text: string, start: number): boolean {
  if (start === 0) {
    return true;
  }
  return !/[0-9A-Za-z]/.test(text[start - 1]);
}

function findTokenStart(text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    if ('`!_*['.includes(text[i])) {
      return i;
    }
  }
  return -1;
}

/** 只保留 http(s)、mailto、站内绝对路径，杜绝 javascript: 等协议。 */
function resolveHref(url: string): string | undefined {
  const value = url.trim();
  if (/^(?:https?:|mailto:)/i.test(value) || value.startsWith('/')) {
    return value;
  }
  return undefined;
}

function resolveImageSrc(url: string): string | undefined {
  const value = url.trim();
  if (/^https?:/i.test(value) || /^data:image\//i.test(value) || value.startsWith('/')) {
    return value;
  }
  return undefined;
}

/** 标题等在小程序里嵌套 text 样式受限，压平成纯文本渲染。 */
export function runsText(runs: MarkdownRun[]): string {
  return runs.map((run) => run.text).join('');
}
