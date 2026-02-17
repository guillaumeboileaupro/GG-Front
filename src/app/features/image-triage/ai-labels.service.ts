import { Injectable } from "@angular/core";
import { Observable, catchError, map, of } from "rxjs";
import { ApiService } from "../../core/api/api.service";
import { ImageItem } from "./image-triage.types";

export abstract class AiLabelsService {
  abstract getLabels(image: ImageItem): Observable<string[]>;
}

@Injectable({ providedIn: "root" })
export class MockAiLabelsService extends AiLabelsService {
  constructor(private api: ApiService) {
    super();
  }

  getLabels(image: ImageItem): Observable<string[]> {
    if (Array.isArray(image.aiLabels) && image.aiLabels.length) {
      return of(image.aiLabels);
    }
    if (!image.photoId) {
      return of([]);
    }
    return this.api.analyzePhotoAi(image.photoId).pipe(
      map((resp) => (resp.keywords || []).slice(0, 5).map((item) => item.label)),
      catchError(() => of([]))
    );
  }
}
