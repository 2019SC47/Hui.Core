/**
 * 注册表单的客户端预校验，长度口径全部来自 Core：
 * `AuthService.RegisterAsync` 对 Trim 后的登录名要求 3-64、对密码要求 6-128（AuthService.cs:79-95），
 * `RegisterInput.Nickname` 是 `[StringLength(100)]` 且可空（Auth/AuthDtos.cs:14-24）。
 * 只预校验服务端会按长度拒绝的项，加上一次纯前端的密码一致性比对；
 * 字符集、敏感词、登录名是否已存在都由服务端判定，返回文案由请求层逐字提示，客户端不猜规则。
 */

export const LOGIN_NAME_MIN_LENGTH = 3;

export const LOGIN_NAME_MAX_LENGTH = 64;

export const PASSWORD_MIN_LENGTH = 6;

export const PASSWORD_MAX_LENGTH = 128;

export const NICKNAME_MAX_LENGTH = 100;

export interface RegisterFormModel {
  loginName: string;
  password: string;
  confirmPassword: string;
  nickname: string;
}

/** 字段级错误文案，空串表示该字段通过预校验 */
export interface RegisterFieldErrors {
  loginName: string;
  password: string;
  confirmPassword: string;
  nickname: string;
}

export function registerFieldErrors(form: RegisterFormModel): RegisterFieldErrors {
  const errors: RegisterFieldErrors = { loginName: '', password: '', confirmPassword: '', nickname: '' };
  const loginName = form.loginName.trim();

  if (loginName.length < LOGIN_NAME_MIN_LENGTH || loginName.length > LOGIN_NAME_MAX_LENGTH) {
    errors.loginName = `登录名长度需为 ${LOGIN_NAME_MIN_LENGTH}-${LOGIN_NAME_MAX_LENGTH} 个字符。`;
  }
  if (form.password.length < PASSWORD_MIN_LENGTH || form.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `密码长度需为 ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} 个字符。`;
  }
  if (form.password !== form.confirmPassword) {
    errors.confirmPassword = '两次输入的密码不一致。';
  }
  if (form.nickname.trim().length > NICKNAME_MAX_LENGTH) {
    errors.nickname = `昵称长度不能超过 ${NICKNAME_MAX_LENGTH} 个字符。`;
  }
  return errors;
}

export function hasRegisterError(errors: RegisterFieldErrors): boolean {
  return Boolean(errors.loginName || errors.password || errors.confirmPassword || errors.nickname);
}

/** 确认密码只在前端比对，不提交；昵称留空由服务端用登录名兜底 */
export function toRegisterPayload(form: RegisterFormModel): {
  loginName: string;
  password: string;
  nickname: string;
} {
  return {
    loginName: form.loginName.trim(),
    password: form.password,
    nickname: form.nickname.trim(),
  };
}
