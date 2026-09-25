/** 对齐 Core framework PageRequest / PageResult 分页契约（pageIndex + pageSize） */

export interface PageResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
}

/** Blog / Forum / Space 的 Toggle 接口共有返回结构 */
export interface ToggleResultDto {
  active: boolean;
  count: number;
}
