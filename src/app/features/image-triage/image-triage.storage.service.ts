import { Injectable } from "@angular/core";
import { TriageState } from "./image-triage.types";

const TRIAGE_STORAGE_KEY = "pc_image_triage_v1";

@Injectable({ providedIn: "root" })
export class ImageTriageStorageService {
  load(): TriageState | null {
    try {
      const raw = localStorage.getItem(TRIAGE_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as TriageState;
    } catch {
      return null;
    }
  }

  save(state: TriageState) {
    try {
      localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  clear() {
    try {
      localStorage.removeItem(TRIAGE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
