import { Injectable, inject } from '@angular/core';
import { SupabaseService } from '../supabase.service';
import { ClipSource } from '../clips';

/** A clip as the admin API returns it (the public shape plus admin-only fields). */
export interface AdminClip {
  id: string;
  kind: 'youtube' | 'upload';
  title: string;
  youtubeId?: string;
  src?: string;
  mime?: string;
  source: ClipSource | null;
  visible: boolean;
  /** pending / processing (being converted or downloaded), ready, failed, skipped (downloads off). */
  status: 'pending' | 'processing' | 'ready' | 'failed' | 'skipped';
  statusMessage: string | null;
  durationS: number | null;
  sizeBytes: number | null;
  createdAt: string;
  createdBy: string | null;
}

export interface ImportInfo {
  id: string;
  name: string | null;
  status: 'pending' | 'processing' | 'done' | 'failed';
  added: number;
  errors: { item: string; error: string }[];
  createdAt: string;
}

export interface UploadResult {
  video?: AdminClip;
  import?: ImportInfo;
}

export interface YouTubeInfo {
  id: string;
  title?: string | null;
  channel?: string | null;
  embeddable?: boolean;
  exists?: boolean;
}

/** Source details as the form collects them; empty strings mean "not given". */
export interface SourceInput {
  source_platform?: string;
  source_url?: string;
  source_title?: string;
  source_channel?: string;
  source_published?: string;
  source_notes?: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const OFFLINE = "Can't reach the server. Check your connection and try again.";
const FRIENDLY: Record<number, string> = {
  0: OFFLINE,
  401: 'Your session has ended. Please sign in again.',
  403: 'This account isn\'t an admin. Ask the site owner to run "docker compose run --rm burger-setup --email …" for it.',
  404: "The admin API isn't running on this server.",
  413: 'That file is too large for this server.',
  415: "That file isn't a video, a ZIP of videos or a sidecar .json.",
  429: 'Too many requests. Wait a moment and try again.',
  502: "The admin API isn't running on this server.",
  503: 'The sign-in server is unavailable right now.',
};

function message(status: number, body: unknown): string {
  const detail = (body as { error?: unknown } | null)?.error;
  // 4xx details from our own API are written for people; others get a fixed text.
  if (
    typeof detail === 'string' &&
    status >= 400 &&
    status < 500 &&
    ![401, 403, 404].includes(status)
  ) {
    return detail.charAt(0).toUpperCase() + detail.slice(1) + (detail.endsWith('.') ? '' : '.');
  }
  return FRIENDLY[status] ?? 'Something went wrong. Please try again.';
}

/** Calls the self-hosted admin API under /login/api/ with the admin's access token. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly auth = inject(SupabaseService);

  private url(path: string): string {
    return new URL(`login/api/${path}`, document.baseURI).href;
  }

  private headers(json = false): Headers {
    const h = new Headers({ Accept: 'application/json' });
    const token = this.auth.accessToken();
    if (token) h.set('Authorization', `Bearer ${token}`);
    if (json) h.set('Content-Type', 'application/json');
    return h;
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.url(path), {
        method,
        headers: this.headers(body !== undefined),
        body: body === undefined ? null : JSON.stringify(body),
        credentials: 'omit',
        cache: 'no-store',
      });
    } catch {
      throw new ApiError(0, OFFLINE);
    }
    if (res.status === 204) return undefined as T;
    const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
    const data: unknown = isJson ? await res.json().catch(() => null) : null;
    // A non-JSON 200 means the request fell through to the SPA: there is no API here.
    if (!res.ok || !isJson)
      throw new ApiError(res.ok ? 404 : res.status, message(res.ok ? 404 : res.status, data));
    return data as T;
  }

  me(): Promise<{ email: string; admin: boolean }> {
    return this.call('GET', 'me');
  }

  async list(): Promise<AdminClip[]> {
    return (await this.call<{ videos: AdminClip[] }>('GET', 'videos')).videos;
  }

  lookup(url: string): Promise<YouTubeInfo> {
    return this.call('GET', `youtube/lookup?url=${encodeURIComponent(url)}`);
  }

  async addYouTube(
    input: { youtube: string; title?: string; visible: boolean } & SourceInput,
  ): Promise<AdminClip> {
    return (await this.call<{ video: AdminClip }>('POST', 'videos', input)).video;
  }

  async update(
    id: string,
    changes: Partial<{ title: string; visible: boolean } & SourceInput>,
  ): Promise<AdminClip> {
    return (
      await this.call<{ video: AdminClip }>('PATCH', `videos/${encodeURIComponent(id)}`, changes)
    ).video;
  }

  async retry(id: string): Promise<AdminClip> {
    return (
      await this.call<{ video: AdminClip }>('PATCH', `videos/${encodeURIComponent(id)}`, {
        retry: true,
      })
    ).video;
  }

  async imports(): Promise<ImportInfo[]> {
    return (await this.call<{ imports: ImportInfo[] }>('GET', 'imports')).imports;
  }

  remove(id: string): Promise<void> {
    return this.call('DELETE', `videos/${encodeURIComponent(id)}`);
  }

  /**
   * Uploads a video with XMLHttpRequest (fetch can't report upload progress).
   * Text fields go first so the server has them before the file streams in.
   */
  upload(
    file: File,
    fields: { title?: string; visible: boolean } & SourceInput,
    onProgress: (fraction: number) => void,
    signal?: AbortSignal,
  ): Promise<UploadResult> {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined && v !== '') form.append(k, String(v));
    }
    form.append('file', file, file.name);
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', this.url('uploads'));
      this.headers().forEach((value, key) => xhr.setRequestHeader(key, value));
      xhr.responseType = 'json';
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
        const isJson = (xhr.getResponseHeader('content-type') ?? '').includes('application/json');
        if ((xhr.status === 201 || xhr.status === 202) && isJson)
          resolve(xhr.response as UploadResult);
        else reject(new ApiError(xhr.status, message(xhr.status, isJson ? xhr.response : null)));
      };
      xhr.onerror = () => reject(new ApiError(0, OFFLINE));
      xhr.onabort = () => reject(new ApiError(-1, 'Upload cancelled.'));
      signal?.addEventListener('abort', () => xhr.abort(), { once: true });
      xhr.send(form);
    });
  }
}
