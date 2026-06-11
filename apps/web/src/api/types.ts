export interface ServerInfo {
  serverId: string;
  version: string;
  addresses: string[];
  activeAddress: string;
}

export interface PairCode {
  pairCodeId: string;
  url: string;
  expiresAt: string;
  qrDataUrl: string;
}

export interface Device {
  id: string;
  name: string | null;
  ip: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  isCurrent: boolean;
}

export interface PairResult {
  ok: boolean;
  device: { id: string; name: string | null };
}

export interface FileItem {
  id: string;
  displayName: string;
  originalName: string;
  size: number;
  mimeType: string | null;
  sha256: string | null;
  createdAt: string;
  sourceDeviceId: string | null;
  downloadUrl: string;
}

export interface NoteSummary {
  id: string;
  title: string | null;
  contentPreview: string;
  version: number;
  archived: boolean;
  updatedAt: string;
}

export interface NoteFull {
  id: string;
  title: string | null;
  content: string;
  version: number;
  archived: boolean;
  updatedAt: string;
}

export interface ArchiveSummary {
  id: string;
  noteId: string;
  title: string | null;
  contentPreview: string;
  version: number;
  createdAt: string;
}

export interface ArchiveFull {
  id: string;
  noteId: string;
  title: string | null;
  content: string;
  version: number;
  createdAt: string;
}

export interface NoteUpdatedEvent {
  noteId: string;
  content: string;
  title: string | null;
  version: number;
}
