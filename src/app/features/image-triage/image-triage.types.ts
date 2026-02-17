export type Decision = "KEEP" | "TRASH";

export interface ImageItem {
  id: string;
  url: string;
  filename: string;
  aiLabels?: string[];
  photoId?: string;
}

export interface HistoryEntry {
  id: string;
  filename: string;
  decision: Decision;
  ts: string;
}

export interface TriageState {
  images: ImageItem[];
  currentIndex: number;
  keptItems: ImageItem[];
  trashedItems: ImageItem[];
  history: HistoryEntry[];
}
