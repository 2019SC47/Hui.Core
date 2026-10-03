export interface MentionInput {
  userId: string;
  startIndex: number;
  displayText: string;
}

export interface MentionDto extends MentionInput {
  length: number;
}
