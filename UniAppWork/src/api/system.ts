import { API_PATHS } from '@/config';
import { request } from '@/utils/request';

/** Core 文档承诺的稳定探活接口，返回纯文本 Healthy。 */
export function checkHealth(): Promise<string> {
  return request<string>({ url: API_PATHS.healthLive, anonymous: true });
}
