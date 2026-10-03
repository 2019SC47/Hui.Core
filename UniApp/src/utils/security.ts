/** 新密码长度区间，与 Core ChangePasswordInput 的 [MinLength(6)] / [StringLength(128)] 同口径。 */
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * 修改密码表单校验，通过返回空串，否则返回行内提示。
 * 服务端不要求复杂度、也不禁止新旧密码相同，客户端不发明额外规则；
 * 密码里的空格是有效字符，这里一律不 trim。
 */
export function validateChangePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): string {
  if (!currentPassword) {
    return '请输入当前密码';
  }

  if (newPassword.length < PASSWORD_MIN_LENGTH) {
    return `新密码至少 ${PASSWORD_MIN_LENGTH} 位`;
  }

  if (newPassword.length > PASSWORD_MAX_LENGTH) {
    return `新密码最多 ${PASSWORD_MAX_LENGTH} 位`;
  }

  if (confirmPassword !== newPassword) {
    return '两次输入的新密码不一致';
  }

  return '';
}

/** 注销后的提示按 Core 真实副作用写：状态置为已注销、撤销全部登录续期，资料与内容不物理删除。 */
export const DEACTIVATE_NOTICE = '账号已注销，本机登录状态已清除；资料与已发布内容不会被删除，如需找回请联系管理员。';
