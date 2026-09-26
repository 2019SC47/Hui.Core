/**
 * 通用数据导出工具 (CSV / 文本)
 * 支持列映射、字段格式化及敏感数据脱敏
 */

export interface ExportColumn<T = any> {
  prop: keyof T | string
  label: string
  formatter?: (val: any, row: T) => string | number
  mask?: 'phone' | 'idcard' | 'email' // 脱敏支持
}

/**
 * 敏感数据脱敏处理
 */
export function maskSensitiveData(val: string, type?: 'phone' | 'idcard' | 'email'): string {
  if (!val || typeof val !== 'string') return val
  switch (type) {
    case 'phone':
      return val.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
    case 'idcard':
      return val.replace(/^(\d{6})\d{8}(\w{4})$/, '$1********$2')
    case 'email':
      return val.replace(/^(.{2}).+(@.+)$/, '$1***$2')
    default:
      return val
  }
}

/**
 * 导出数据为 CSV 文件并触发浏览器下载
 */
export function exportToCsv<T = any>(
  data: T[],
  columns: ExportColumn<T>[],
  filename: string = 'export-data'
): void {
  if (!data || !data.length) {
    throw new Error('没有可导出的数据')
  }

  // 1. 表头
  const headers = columns.map(c => `"${c.label.replace(/"/g, '""')}"`).join(',')

  // 2. 数据行
  const rows = data.map(item => {
    return columns
      .map(col => {
        let val = (item as any)[col.prop]
        if (col.formatter) {
          val = col.formatter(val, item)
        } else if (col.mask && typeof val === 'string') {
          val = maskSensitiveData(val, col.mask)
        }
        if (val === null || val === undefined) {
          val = ''
        } else {
          val = String(val).replace(/"/g, '""')
        }
        return `"${val}"`
      })
      .join(',')
  })

  // 3. 组装 CSV（带 UTF-8 BOM，防止 Excel 打开乱码）
  const csvContent = '\uFEFF' + [headers, ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  // 4. 自动触发下载
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', `${filename}-${Date.now()}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
