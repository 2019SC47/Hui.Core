/**
 * 账号安全的客户端校验，数值与文案口径来自 Core：
 * `ChangePasswordInput` 的 `[Required]` + `StringLength(128, MinimumLength = 6)`
 * （System.Application.Contracts/Auth/AuthDtos.cs:32-40）。
 */

export const PASSWORD_MIN_LENGTH = 6;

export const PASSWORD_MAX_LENGTH = 128;

/**
 * 返回可直接提示的错误文案，空串表示通过。
 * 只校验服务端会拒绝的两项（当前密码非空、新密码长度），不额外发明「必须含大小写与符号」这类 Core 没有的规则。
 */
export function passwordChangeError(currentPassword: string, newPassword: string): string {
  if (!currentPassword) {
    return '请输入当前密码。';
  }
  if (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > PASSWORD_MAX_LENGTH) {
    return `新密码长度需为 ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} 个字符。`;
  }
  return '';
}

/**
 * 改密与「下线其它设备」都会撤销该用户全部 Refresh Token（含当前设备，AuthService.cs:240-242），
 * 当前 access token 到期前仍可用。文案按真实后果写，不写成「其它设备立即失效」这种假保证。
 */
export const PASSWORD_CHANGED_NOTICE = '密码已修改。其它设备将在下次续期时失效，本机也可能需要重新登录。';

export const LOGOUT_ALL_NOTICE = '已撤销该账号全部登录凭证，本机在当前 access token 到期前仍可用，之后需重新登录。';
