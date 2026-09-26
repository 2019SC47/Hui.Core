const LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ';

/** Core 的 FriendDto 没有拼音索引字段，通讯录用 26 段代表字 + 中文排序规则归组首字母 */
const BOUNDS = [
  '阿', '芭', '擦', '搭', '蛾', '发', '噶', '哈', '击', '喀', '垃', '妈',
  '拿', '哦', '啪', '期', '然', '撒', '塌', '挖', '昔', '压', '匝',
];

const COLLATOR = new Intl.Collator('zh-Hans-CN', { sensitivity: 'base' });

export function indexKey(name: string): string {
  const first = name.trim().charAt(0);
  if (!first) {
    return '#';
  }
  if (/[a-z]/i.test(first)) {
    return first.toUpperCase();
  }
  if (!/[㐀-䶿一-鿿]/.test(first)) {
    return '#';
  }
  let letterIndex = -1;
  for (let i = 0; i < BOUNDS.length; i += 1) {
    if (COLLATOR.compare(first, BOUNDS[i]) < 0) {
      break;
    }
    letterIndex = i;
  }
  return letterIndex < 0 ? '#' : LETTERS[letterIndex];
}

/** 通讯录排序：中文按拼音，其余按字符序 */
export function byIndexName(a: string, b: string): number {
  return COLLATOR.compare(a, b);
}
