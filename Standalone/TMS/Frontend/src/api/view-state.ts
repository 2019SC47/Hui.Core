export function viewState(input: { loading: boolean, forbidden: boolean, failed: boolean, total: number }) {
  if (input.loading) return 'loading'
  if (input.forbidden) return 'forbidden'
  if (input.failed) return 'error'
  if (!input.total) return 'empty'
  return 'ready'
}
