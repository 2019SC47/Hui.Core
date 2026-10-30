export function classifyFailure(status: number | undefined): 'forbidden' | 'error' {
  if (status === 401 || status === 403) return 'forbidden'
  return 'error'
}

export function failureText(body: { msg?: string } | null | undefined, fallback: string): string {
  if (body && typeof body.msg === 'string' && body.msg.length > 0) return body.msg
  return fallback
}
