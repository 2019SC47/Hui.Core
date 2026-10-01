/** 举报理由长度上限，与 Core CreateReportInput 的 [StringLength(500)] 同口径。 */
export const REPORT_REASON_MAX_LENGTH = 500;

/**
 * 提交前校验：空 / 纯空格拒绝，超长拒绝（服务端 DataAnnotation 也会挡，
 * 但那时响应是模型绑定错误，文案不可控，客户端先给行内提示）。
 * 通过返回空串，否则返回展示在输入框下方的提示。
 */
export function validateReportReason(reason: string): string {
  const trimmed = reason.trim();

  if (!trimmed) {
    return '请填写举报理由';
  }

  if (trimmed.length > REPORT_REASON_MAX_LENGTH) {
    return `举报理由最多 ${REPORT_REASON_MAX_LENGTH} 字`;
  }

  return '';
}

/** 目标条目还没加载出来时不发起举报，也不展示入口（缺契约不做界面）。 */
export function canReport(targetId: string | undefined | null): boolean {
  return Boolean(targetId);
}
