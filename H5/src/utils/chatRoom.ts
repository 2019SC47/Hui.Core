/**
 * 建聊天室入参构造的纯逻辑：只带用户实际填写的字段。
 * 对齐 Core ChatDtos.CreateRoomInput { name, avatar?, description?, isPublic=true, bizType?, bizId? }。
 * H5 只暴露群名与是否公开，avatar / description / bizType / bizId 不暴露即不发送，
 * 由服务端走各自默认（服务端默认 IsPublic=true，名称校验在 ChatService：空、超 100 字符拒绝）。
 */

export interface CreateRoomForm {
  /** 用户输入的原始群名，可能带首尾空格 */
  name: string;
  /** 是否公开，界面用开关明确表达用户意图，始终随表单提交 */
  isPublic: boolean;
  /** 可选：仅当界面确实采集到时才传入，空串视为未填写 */
  avatar?: string;
  description?: string;
}

/** 与 Core CreateRoomInput 对齐、可序列化的请求体 */
export interface CreateRoomPayload {
  name: string;
  isPublic: boolean;
  avatar?: string;
  description?: string;
}

export function buildCreateRoomInput(form: CreateRoomForm): CreateRoomPayload {
  const payload: CreateRoomPayload = {
    name: form.name.trim(),
    isPublic: form.isPublic,
  };
  const avatar = form.avatar?.trim();
  if (avatar) {
    payload.avatar = avatar;
  }
  const description = form.description?.trim();
  if (description) {
    payload.description = description;
  }
  return payload;
}

/** 群名是否可提交：去空白后非空且不超过服务端上限 100（超长由服务端兜底，这里先挡在提交前） */
export function isRoomNameValid(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length > 0 && trimmed.length <= 100;
}
