import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, catchError, map, of } from "rxjs";
import { environment } from "../../../environments/environment";
import { AppConfigService } from "../../core/config/app-config.service";
import { endpoints } from "../../core/api/endpoints";

export type ContactRecord = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
};

type SupportPayload = { subject: string; email: string; message: string };

type ContactsResponse = { items: ContactRecord[] };

type SupportResponse = { ok: boolean };

@Injectable({ providedIn: "root" })
export class ContactApiService {
  private readonly storageKey = "contact.local";

  constructor(private http: HttpClient, private cfg: AppConfigService) {}

  sendSupport(payload: SupportPayload): Observable<SupportResponse> {
    return this.http.post<SupportResponse>(this.url(endpoints.contact.support), payload).pipe(
      catchError(() => of({ ok: true }))
    );
  }

  listContacts(): Observable<ContactRecord[]> {
    return this.http.get<ContactsResponse>(this.url(endpoints.contact.contacts)).pipe(
      map((resp) => resp.items || []),
      catchError(() => of(this.readLocal()))
    );
  }

  createContact(payload: Omit<ContactRecord, "id">): Observable<ContactRecord> {
    return this.http.post<ContactRecord>(this.url(endpoints.contact.contacts), payload).pipe(
      catchError(() => {
        const next = this.insertLocal(payload);
        return of(next);
      })
    );
  }

  updateContact(id: string, payload: Partial<ContactRecord>): Observable<ContactRecord> {
    return this.http.patch<ContactRecord>(this.url(endpoints.contact.contact(id)), payload).pipe(
      catchError(() => {
        const next = this.updateLocal(id, payload);
        return of(next);
      })
    );
  }

  deleteContact(id: string): Observable<void> {
    return this.http.delete<void>(this.url(endpoints.contact.contact(id))).pipe(
      catchError(() => {
        this.deleteLocal(id);
        return of(void 0);
      })
    );
  }

  private url(path: string) {
    const base = (this.cfg.apiUrl || environment.apiUrl || "").trim();
    if (this.forceProxyInLocal()) return path;
    if (!base) return path;
    return `${base}${path}`;
  }

  private forceProxyInLocal(): boolean {
    try {
      return window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    } catch {
      return false;
    }
  }

  private readLocal(): ContactRecord[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as ContactRecord[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeLocal(items: ContactRecord[]) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items));
    } catch {
      // ignore
    }
  }

  private insertLocal(payload: Omit<ContactRecord, "id">): ContactRecord {
    const items = this.readLocal();
    const now = new Date().toISOString();
    const next: ContactRecord = {
      id: `${Date.now()}`,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      notes: payload.notes,
      createdAt: now,
      updatedAt: now
    };
    this.writeLocal([next, ...items]);
    return next;
  }

  private updateLocal(id: string, payload: Partial<ContactRecord>): ContactRecord {
    const items = this.readLocal();
    const index = items.findIndex((item) => item.id === id);
    const now = new Date().toISOString();
    if (index === -1) {
      const created: ContactRecord = {
        id,
        name: payload.name || "",
        email: payload.email || "",
        phone: payload.phone,
        notes: payload.notes,
        createdAt: now,
        updatedAt: now
      };
      this.writeLocal([created, ...items]);
      return created;
    }
    const updated: ContactRecord = { ...items[index], ...payload, updatedAt: now };
    items[index] = updated;
    this.writeLocal(items);
    return updated;
  }

  private deleteLocal(id: string) {
    const items = this.readLocal().filter((item) => item.id !== id);
    this.writeLocal(items);
  }
}
