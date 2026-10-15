/** 对齐 Core PollDtos.cs（/api/v2/polls）。 */

export interface PollOptionDto {
  id: string;
  optionNo: number;
  text: string;
  description?: string | null;
  enabled: boolean;
  sort: number;
}

export interface PollDto {
  id: string;
  creatorUserId: string;
  title: string;
  description?: string | null;
  /** draft / published / closed / cancelled */
  status: string;
  /** single / multiple */
  choiceMode: string;
  minChoices: number;
  maxChoices: number;
  allowChange: boolean;
  /** public_identity / hidden_identity / anonymous */
  anonymousMode: string;
  /** always / after_vote / after_end / admin_only */
  resultPolicy: string;
  /** public / authenticated / binding_scope / custom */
  voterPolicy: string;
  startsAt?: string | null;
  endsAt?: string | null;
  closedAt?: string | null;
  revision: number;
  resultRevision: number;
  createdAt: string;
  updatedAt?: string | null;
  options: PollOptionDto[];
}

export interface CreatePollOptionInput {
  text: string;
  description?: string | null;
}

/** 对齐 Core SavePollInput：single 要求 min/max 都为 1，multiple 要求 1 ≤ min ≤ max ≤ 选项数 */
export interface CreatePollInput {
  title: string;
  description?: string | null;
  /** single / multiple */
  choiceMode: string;
  minChoices: number;
  maxChoices: number;
  allowChange: boolean;
  /** always / after_vote / after_end / admin_only */
  resultPolicy: string;
  startsAt?: string | null;
  endsAt?: string | null;
  options: CreatePollOptionInput[];
}

export interface SubmitPollBallotInput {
  optionIds: string[];
  clientCommandId: string;
  expectedRevision?: number | null;
}

export interface PollBallotDto {
  id: string;
  pollId: string;
  status: string;
  revision: number;
  submittedAt: string;
  optionIds: string[];
  replayed: boolean;
}

export interface PollResultOptionDto {
  id: string;
  optionNo: number;
  text: string;
  enabled: boolean;
  voteCount?: number | null;
  sort: number;
}

export interface PollResultDto {
  pollId: string;
  status: string;
  /** 服务端按 resultPolicy 裁决：false 时客户端只显示"结果未公布"，不算票数 */
  visible: boolean;
  resultRevision: number;
  totalBallots?: number | null;
  totalChoices?: number | null;
  options: PollResultOptionDto[];
}
