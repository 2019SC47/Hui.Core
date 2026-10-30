export interface DownloadTask {
  id: string;
  name: string;
  mode: string;
  status: string;
  itemCount: number;
  totalSize: number;
  preparedSize: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  retryable: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export interface DownloadItem {
  displayName: string;
  size: number;
  status: string;
  errorCode?: string | null;
  errorMessage?: string | null;
  retryable: boolean;
}

export interface DownloadEvent {
  eventType: string;
  message?: string | null;
  createdAt: string;
}

export interface DownloadTaskDetail extends DownloadTask {
  items: DownloadItem[];
  events: DownloadEvent[];
}

export interface DownloadCommandResult {
  task: DownloadTask;
  replayed: boolean;
}

export interface DownloadTicket {
  ticket: string;
  expiresAt: string;
}

export interface CreateDownloadInput {
  sourceType: string;
  sourceId: string;
  displayName?: string;
}
