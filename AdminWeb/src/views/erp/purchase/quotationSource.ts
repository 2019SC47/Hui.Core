export function quotationSourceLabel(source?: string | null): string {
  if (source === 'portal') return '外部协作'
  if (source === 'internal') return '内部录入'
  const text = source?.trim()
  return text ? text : '—'
}

export function isPortalQuotation(source?: string | null): boolean {
  return source === 'portal'
}
