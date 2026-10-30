export interface StaleCompanyError extends Error {
  staleCompany: true
}

export function createStaleCompanyError(): StaleCompanyError {
  const error = new Error('企业已切换') as StaleCompanyError
  error.name = 'StaleCompanyError'
  error.staleCompany = true
  return error
}

export function isStaleCompanyError(error: unknown): error is StaleCompanyError {
  return Boolean(
    error
    && typeof error === 'object'
    && (error as { staleCompany?: boolean }).staleCompany === true
  )
}

/**
 * 请求发出时带了企业，返回时企业已经不是那一家，结果不能写进当前页。
 * 登录和「我的企业」列表不带这层范围，切企业或退出不能把它们丢掉。
 */
export function shouldDiscardCompanyResponse(
  sentCompanyId: string | null | undefined,
  activeCompanyId: string | null
): boolean {
  return Boolean(sentCompanyId) && sentCompanyId !== activeCompanyId
}
