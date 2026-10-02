/**
 * 注册表单预校验：只挡 Core 已明确的长度边界（登录名 3-64、密码 6-128、昵称 ≤100）
 * 和两次密码不一致。登录名字符合法性、敏感词、是否已被占用一律不本地判断，
 * 服务端 UserFriendlyException 的原文才是唯一口径。
 */

/** 与服务端 AuthService 的长度约束保持一致。 */
export const LOGIN_NAME_MIN_LENGTH = 3;
export const LOGIN_NAME_MAX_LENGTH = 64;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 128;
export const NICKNAME_MAX_LENGTH = 100;

export interface RegisterForm {
  loginName: string;
  password: string;
  confirmPassword: string;
  nickname: string;
}

export type RegisterField = 'loginName' | 'password' | 'confirmPassword' | 'nickname';

export type RegisterErrors = Partial<Record<RegisterField, string>>;

/** 可提交给服务端的载荷：确认密码不上送，昵称为空时不送字段（服务端按登录名兜底）。 */
export interface RegisterPayload {
  loginName: string;
  password: string;
  nickname?: string;
}

export function validateRegisterForm(form: RegisterForm): RegisterErrors {
  const errors: RegisterErrors = {};
  // 服务端先 Trim 再量长度，客户端按同一口径预检，否则边界值两边判定不一致。
  const loginName = form.loginName.trim();

  if (loginName.length < LOGIN_NAME_MIN_LENGTH || loginName.length > LOGIN_NAME_MAX_LENGTH) {
    errors.loginName = `登录名长度需为 ${LOGIN_NAME_MIN_LENGTH}-${LOGIN_NAME_MAX_LENGTH} 个字符`;
  }

  // 密码不做 Trim：服务端校验的是原始输入长度。
  if (form.password.length < PASSWORD_MIN_LENGTH || form.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `密码长度需为 ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} 个字符`;
  }

  if (form.confirmPassword !== form.password) {
    errors.confirmPassword = '两次输入的密码不一致';
  }

  if (form.nickname.trim().length > NICKNAME_MAX_LENGTH) {
    errors.nickname = `昵称长度不能超过 ${NICKNAME_MAX_LENGTH} 个字符`;
  }

  return errors;
}

export function hasRegisterError(errors: RegisterErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** 校验不通过返回 null，调用方据此阻止发请求。 */
export function buildRegisterPayload(form: RegisterForm): RegisterPayload | null {
  if (hasRegisterError(validateRegisterForm(form))) {
    return null;
  }

  const nickname = form.nickname.trim();
  const payload: RegisterPayload = { loginName: form.loginName.trim(), password: form.password };
  if (nickname) {
    payload.nickname = nickname;
  }

  return payload;
}
