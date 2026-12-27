import { Component, OnDestroy, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { PLATFORM_LABELS, PlaylistService } from '../clips';
import { AdminApi, AdminClip, ApiError } from './admin-api';
import { SourceFields, SourceForm, sourceForm, sourceValues } from './source-fields';

interface Notice {
  ok: boolean;
  text: string;
}

const ACCEPT = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];
const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
const titleControl = () =>
  new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(200), Validators.pattern(/^[^<>]*$/)],
  });

/** Without a value: keep only fields that were filled in (for new clips). */
function filled<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '')) as Partial<T>;
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    SourceFields,
  ],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.sass',
})
export class AdminDashboard implements OnDestroy {
  private readonly api = inject(AdminApi);
  private readonly playlist = inject(PlaylistService);

  readonly email = input.required<string>();
  readonly signOut = output<void>();

  protected readonly accept = ACCEPT.join(',');
  protected readonly platformLabels = PLATFORM_LABELS;
  protected readonly clips = signal<AdminClip[]>([]);
  protected readonly loading = signal(true);
  protected readonly listNotice = signal<Notice | null>(null);

  // ----- add a YouTube video -----
  protected readonly yt = new FormGroup({
    url: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(2048)],
    }),
    title: titleControl(),
    visible: new FormControl(true, { nonNullable: true }),
  });
  protected readonly ytBusy = signal(false);
  protected readonly ytNotice = signal<Notice | null>(null);

  // ----- upload -----
  protected readonly up = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200), Validators.pattern(/^[^<>]*$/)],
    }),
    visible: new FormControl(true, { nonNullable: true }),
    source: sourceForm(),
  });
  protected readonly file = signal<File | null>(null);
  protected readonly progress = signal<number | null>(null);
  protected readonly upNotice = signal<Notice | null>(null);
  private uploadAbort: AbortController | null = null;

  // ----- library -----
  protected readonly editing = signal<string | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly edit = new FormGroup({ title: titleControl(), source: sourceForm() });

  constructor() {
    void this.refresh();
  }

  ngOnDestroy(): void {
    this.uploadAbort?.abort();
  }

  protected async refresh(): Promise<void> {
    this.loading.set(true);
    try {
      this.clips.set(await this.api.list());
      // Clear an old load error, but keep confirmations such as "Deleted …".
      if (this.listNotice()?.ok === false) this.listNotice.set(null);
    } catch (err) {
      this.listNotice.set({ ok: false, text: errorText(err) });
    } finally {
      this.loading.set(false);
    }
  }

  /** Keeps the public player in this tab in step with the changes. */
  private changed(): void {
    void this.refresh();
    void this.playlist.load();
  }

  protected async lookup(): Promise<void> {
    const url = this.yt.controls.url.value.trim();
    if (!url || this.ytBusy()) return;
    this.ytBusy.set(true);
    this.ytNotice.set(null);
    try {
      const info = await this.api.lookup(url);
      if (info.exists === false)
        this.ytNotice.set({
          ok: false,
          text: "YouTube says that video doesn't exist (or it's private).",
        });
      else if (info.embeddable === false)
        this.ytNotice.set({
          ok: false,
          text: "That video can't be embedded. Upload a copy instead.",
        });
      else if (info.title) {
        this.yt.controls.title.setValue(info.title);
        this.ytNotice.set({
          ok: true,
          text: `Found "${info.title}"${info.channel ? ` by ${info.channel}` : ''}.`,
        });
      } else
        this.ytNotice.set({
          ok: false,
          text: "Couldn't fetch the title from YouTube; please type one.",
        });
    } catch (err) {
      this.ytNotice.set({ ok: false, text: errorText(err) });
    } finally {
      this.ytBusy.set(false);
    }
  }

  protected async addYouTube(): Promise<void> {
    this.yt.markAllAsTouched();
    if (this.yt.invalid || this.ytBusy()) return;
    const { url, title, visible } = this.yt.getRawValue();
    this.ytBusy.set(true);
    this.ytNotice.set(null);
    try {
      const clip = await this.api.addYouTube({
        youtube: url.trim(),
        visible,
        ...filled({ title: title.trim() }),
      });
      this.ytNotice.set({ ok: true, text: `Added "${clip.title}".` });
      this.yt.reset();
      this.changed();
    } catch (err) {
      this.ytNotice.set({ ok: false, text: errorText(err) });
    } finally {
      this.ytBusy.set(false);
    }
  }

  protected pickFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.upNotice.set(null);
    if (file && file.type && !ACCEPT.includes(file.type)) {
      this.upNotice.set({ ok: false, text: 'Choose an MP4, WebM, MOV or Ogg video.' });
      input.value = '';
      this.file.set(null);
      return;
    }
    this.file.set(file);
    if (file && !this.up.controls.title.value) {
      this.up.controls.title.setValue(
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[<>]/g, '')
          .slice(0, 200),
      );
    }
  }

  protected async upload(fileInput: HTMLInputElement): Promise<void> {
    this.up.markAllAsTouched();
    const file = this.file();
    if (!file) {
      this.upNotice.set({ ok: false, text: 'Choose a video file first.' });
      return;
    }
    if (this.up.invalid || this.progress() !== null) return;
    const { title, visible } = this.up.getRawValue();
    this.uploadAbort = new AbortController();
    this.progress.set(0);
    this.upNotice.set(null);
    try {
      const clip = await this.api.upload(
        file,
        { title: title.trim(), visible, ...filled(sourceValues(this.up.controls.source)) },
        (f) => this.progress.set(Math.round(f * 100)),
        this.uploadAbort.signal,
      );
      this.upNotice.set({ ok: true, text: `Uploaded "${clip.title}".` });
      this.up.reset();
      this.file.set(null);
      fileInput.value = '';
      this.changed();
    } catch (err) {
      this.upNotice.set({ ok: false, text: errorText(err) });
    } finally {
      this.progress.set(null);
      this.uploadAbort = null;
    }
  }

  protected cancelUpload(): void {
    this.uploadAbort?.abort();
  }

  protected async setVisible(clip: AdminClip, visible: boolean): Promise<void> {
    try {
      const updated = await this.api.update(clip.id, { visible });
      this.clips.update((list) => list.map((c) => (c.id === clip.id ? updated : c)));
      void this.playlist.load();
    } catch (err) {
      this.listNotice.set({ ok: false, text: errorText(err) });
      void this.refresh();
    }
  }

  protected startEdit(clip: AdminClip): void {
    const s = clip.source;
    this.edit.reset({
      title: clip.title,
      source: {
        source_platform: s?.platform ?? '',
        source_url: s?.url ?? '',
        source_title: s?.title ?? '',
        source_channel: s?.channel ?? '',
        source_published: s?.published ?? '',
        source_notes: s?.notes ?? '',
      },
    });
    this.confirmDelete.set(null);
    this.editing.set(clip.id);
  }

  protected async saveEdit(clip: AdminClip): Promise<void> {
    this.edit.markAllAsTouched();
    if (this.edit.invalid || !this.edit.controls.title.value.trim()) return;
    const source = sourceValues(this.edit.controls.source as SourceForm);
    // A YouTube entry's platform is always YouTube.
    const changes = clip.kind === 'youtube' ? { ...source, source_platform: 'youtube' } : source;
    try {
      const updated = await this.api.update(clip.id, {
        title: this.edit.controls.title.value.trim(),
        ...changes,
      });
      this.clips.update((list) => list.map((c) => (c.id === clip.id ? updated : c)));
      this.editing.set(null);
      this.listNotice.set({ ok: true, text: `Saved "${updated.title}".` });
      void this.playlist.load();
    } catch (err) {
      this.listNotice.set({ ok: false, text: errorText(err) });
    }
  }

  protected async remove(clip: AdminClip): Promise<void> {
    if (this.confirmDelete() !== clip.id) {
      this.confirmDelete.set(clip.id);
      return;
    }
    this.confirmDelete.set(null);
    try {
      await this.api.remove(clip.id);
      this.listNotice.set({ ok: true, text: `Deleted "${clip.title}".` });
      this.changed();
    } catch (err) {
      this.listNotice.set({ ok: false, text: errorText(err) });
    }
  }

  protected size(bytes: number | null): string {
    if (!bytes) return '';
    return bytes >= 1e9
      ? `${(bytes / 1e9).toFixed(1)} GB`
      : `${Math.max(0.1, bytes / 1e6).toFixed(1)} MB`;
  }
}
