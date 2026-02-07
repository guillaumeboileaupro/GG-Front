import { Injectable } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable, catchError, throwError } from "rxjs";
import {
  BirthdayDto,
  CalendarEventDto,
  CalendarNoteDto,
  UpdateCalendarEventRequestDto
} from "personal-cloud-shared";
import { environment } from "../../../environments/environment";
import { endpoints } from "../../core/api/endpoints";
import { AppConfigService } from "../../core/config/app-config.service";

export type CreateCalendarEventPayload = Omit<CalendarEventDto, "id" | "occurrenceId" | "parentEventId" | "createdAt" | "updatedAt">;
export type CalendarEventsQuery = { from: string; to: string; view?: "month" | "week" | "year" };

export type CreateNotePayload = {
  title: string;
  content: string;
  pinned?: boolean;
  relatedDate?: string;
};

export type UpdateNotePayload = Partial<CreateNotePayload> & { relatedDate?: string | null };

export type CreateBirthdayPayload = {
  name: string;
  date: string;
  year?: number;
  relation?: string;
  notes?: string;
  reminderDaysBefore?: number;
};

export type UpdateBirthdayPayload = Partial<CreateBirthdayPayload>;

export type GoogleAuthStatusDto = {
  connected: boolean;
  email?: string;
  scopes?: string[];
};

export type GoogleCalendarDto = {
  id: string;
  summary: string;
  primary: boolean;
  timeZone?: string;
};

export type GoogleCalendarEventDto = {
  id: string;
  calendarId: string;
  summary: string;
  description?: string;
  location?: string;
  status?: string;
  htmlLink?: string;
  start?: string;
  end?: string;
  allDay: boolean;
};

@Injectable({ providedIn: "root" })
export class CalendarApiService {
  constructor(private http: HttpClient, private cfg: AppConfigService) {}

  private url(path: string) {
    const base = (this.cfg.apiUrl || environment.apiUrl || "").trim();
    try {
      if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
        return path;
      }
    } catch {
      // ignore
    }
    if (!base) return path;
    return `${base}${path}`;
  }

  listEvents(query: CalendarEventsQuery): Observable<CalendarEventDto[]> {
    let params = new HttpParams().set("from", query.from).set("to", query.to);
    if (query.view) params = params.set("view", query.view);
    return this.http
      .get<CalendarEventDto[]>(this.url(endpoints.calendar.root), { params })
      .pipe(catchError((err) => throwError(() => err)));
  }

  getEvent(id: string) {
    return this.http
      .get<CalendarEventDto>(this.url(endpoints.calendar.event(id)))
      .pipe(catchError((err) => throwError(() => err)));
  }

  createEvent(payload: CreateCalendarEventPayload) {
    return this.http
      .post<CalendarEventDto>(this.url(endpoints.calendar.root), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }

  updateEvent(id: string, payload: UpdateCalendarEventRequestDto) {
    return this.http
      .patch<CalendarEventDto>(this.url(endpoints.calendar.event(id)), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }

  deleteEvent(id: string) {
    return this.http
      .delete<void>(this.url(endpoints.calendar.event(id)))
      .pipe(catchError((err) => throwError(() => err)));
  }

  listNotes(params: { from?: string; to?: string; relatedDate?: string } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) httpParams = httpParams.set(key, value);
    });
    return this.http
      .get<CalendarNoteDto[]>(this.url(endpoints.calendar.notes), { params: httpParams })
      .pipe(catchError((err) => throwError(() => err)));
  }

  createNote(payload: CreateNotePayload) {
    return this.http
      .post<CalendarNoteDto>(this.url(endpoints.calendar.notes), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }

  updateNote(id: string, payload: UpdateNotePayload) {
    return this.http
      .patch<CalendarNoteDto>(this.url(endpoints.calendar.note(id)), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }

  deleteNote(id: string) {
    return this.http
      .delete<void>(this.url(endpoints.calendar.note(id)))
      .pipe(catchError((err) => throwError(() => err)));
  }

  listBirthdays() {
    return this.http
      .get<BirthdayDto[]>(this.url(endpoints.calendar.birthdays))
      .pipe(catchError((err) => throwError(() => err)));
  }

  createBirthday(payload: CreateBirthdayPayload) {
    return this.http
      .post<BirthdayDto>(this.url(endpoints.calendar.birthdays), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }

  updateBirthday(id: string, payload: UpdateBirthdayPayload) {
    return this.http
      .patch<BirthdayDto>(this.url(endpoints.calendar.birthday(id)), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }

  deleteBirthday(id: string) {
    return this.http
      .delete<void>(this.url(endpoints.calendar.birthday(id)))
      .pipe(catchError((err) => throwError(() => err)));
  }

  search(q: string, from?: string, to?: string) {
    let params = new HttpParams().set("q", q);
    if (from) params = params.set("from", from);
    if (to) params = params.set("to", to);
    return this.http
      .get<{ events: CalendarEventDto[]; notes: CalendarNoteDto[] }>(this.url(endpoints.calendar.search), { params })
      .pipe(catchError((err) => throwError(() => err)));
  }

  googleStatus() {
    return this.http
      .get<GoogleAuthStatusDto>(this.url(endpoints.auth.googleStatus))
      .pipe(catchError((err) => throwError(() => err)));
  }

  listGoogleCalendars() {
    return this.http
      .get<{ connected: true; items: GoogleCalendarDto[] }>(this.url(endpoints.googleCalendar.list))
      .pipe(catchError((err) => throwError(() => err)));
  }

  listGoogleEvents(params: { calendarId?: string; timeMin?: string; timeMax?: string; maxResults?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<{ connected: true; items: GoogleCalendarEventDto[] }>(this.url(endpoints.googleCalendar.events), { params: httpParams })
      .pipe(catchError((err) => throwError(() => err)));
  }

  listGoogleUpcoming(params: { calendarId?: string; max?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<{ connected: true; items: GoogleCalendarEventDto[] }>(this.url(endpoints.googleCalendar.upcoming), { params: httpParams })
      .pipe(catchError((err) => throwError(() => err)));
  }

  createGoogleEvent(payload: {
    calendarId?: string;
    summary: string;
    description?: string;
    location?: string;
    start: string;
    end: string;
    allDay?: boolean;
    timeZone?: string;
  }) {
    return this.http
      .post<GoogleCalendarEventDto>(this.url(endpoints.googleCalendar.events), payload)
      .pipe(catchError((err) => throwError(() => err)));
  }
}
