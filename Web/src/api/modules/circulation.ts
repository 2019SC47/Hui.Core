import http from '@/api/http';
import type { PageResult } from '@/types/api';
import type {
  OaCirculationQuery,
  OaCirculationDto,
  AcknowledgeOaCirculationInput,
} from '@/types/circulation';

export function getCirculations(query?: OaCirculationQuery): Promise<PageResult<OaCirculationDto>> {
  return http.get<PageResult<OaCirculationDto>, PageResult<OaCirculationDto>>('/v1/oa/circulations', { params: query });
}

export function getCirculation(id: string): Promise<OaCirculationDto> {
  return http.get<OaCirculationDto, OaCirculationDto>(`/v1/oa/circulations/${id}`);
}

export function acknowledgeCirculation(id: string, input: AcknowledgeOaCirculationInput): Promise<void> {
  return http.post<void, void>(`/v1/oa/circulations/${id}/acknowledge`, input);
}
