/** 对齐 Core framework PageResult<T> / PageRequest 分页契约 */
export interface PageRequest {
  pageIndex?: number;
  pageSize?: number;
}

export interface PageResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
}

/** Blog / Forum / Space 的 Toggle 接口共有返回结构（ToggleXxxResultDto） */
export interface ToggleResultDto {
  active: boolean;
  count: number;
}
