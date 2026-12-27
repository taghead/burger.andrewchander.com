import { Component, input } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { PLATFORM_LABELS } from '../clips';
import { SourceInput } from './admin-api';

const httpUrl: ValidatorFn = (c) => {
  const v = String(c.value ?? '').trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password
      ? null
      : { url: true };
  } catch {
    return { url: true };
  }
};

/** Characters the API refuses in text fields (markup and control characters). */
const plainText: ValidatorFn = (c) =>
  // eslint-disable-next-line no-control-regex
  /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(String(c.value ?? ''))
    ? { plain: true }
    : null;

const text = (max: number) =>
  new FormControl('', { nonNullable: true, validators: [Validators.maxLength(max), plainText] });

export type SourceForm = FormGroup<{
  source_platform: FormControl<string>;
  source_url: FormControl<string>;
  source_title: FormControl<string>;
  source_channel: FormControl<string>;
  source_published: FormControl<string>;
  source_notes: FormControl<string>;
}>;

export function sourceForm(): SourceForm {
  return new FormGroup({
    source_platform: new FormControl('', { nonNullable: true }),
    source_url: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(2048), httpUrl],
    }),
    source_title: text(200),
    source_channel: text(200),
    source_published: new FormControl('', { nonNullable: true }),
    source_notes: text(2000),
  });
}

/** Trimmed values; for edits, empty strings are kept so a field can be cleared. */
export function sourceValues(form: SourceForm): Required<SourceInput> {
  const v = form.getRawValue();
  return {
    source_platform: v.source_platform,
    source_url: v.source_url.trim(),
    source_title: v.source_title.trim(),
    source_channel: v.source_channel.trim(),
    source_published: v.source_published,
    source_notes: v.source_notes.trim(),
  };
}

/** Optional "where did this come from" details for an archived clip. */
@Component({
  selector: 'app-source-fields',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <fieldset [formGroup]="group()">
      <legend>{{ legend() }}</legend>
      <div class="grid">
        @if (showPlatform()) {
          <mat-form-field>
            <mat-label>Originally posted on</mat-label>
            <mat-select formControlName="source_platform">
              <mat-option value="">Not saying</mat-option>
              @for (p of platforms; track p[0]) {
                <mat-option [value]="p[0]">{{ p[1] }}</mat-option>
              }
            </mat-select>
            <mat-hint>YouTube: plays in a YouTube-style frame</mat-hint>
          </mat-form-field>
        }
        <mat-form-field>
          <mat-label>Original link</mat-label>
          <input
            matInput
            type="url"
            formControlName="source_url"
            inputmode="url"
            spellcheck="false"
          />
          <mat-error>Use a full link starting with https://</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Original title</mat-label>
          <input matInput formControlName="source_title" maxlength="200" />
          <mat-error>Up to 200 characters, without &lt; or &gt;.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Channel or account</mat-label>
          <input matInput formControlName="source_channel" maxlength="200" />
          <mat-error>Up to 200 characters, without &lt; or &gt;.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Originally published</mat-label>
          <input matInput type="date" formControlName="source_published" min="2005-01-01" />
        </mat-form-field>
      </div>
      <mat-form-field class="notes">
        <mat-label>Notes</mat-label>
        <textarea matInput formControlName="source_notes" rows="2" maxlength="2000"></textarea>
        <mat-hint>For example: "Deleted by the uploader in 2023; copy from my archive."</mat-hint>
        <mat-error>Up to 2000 characters, without &lt; or &gt;.</mat-error>
      </mat-form-field>
    </fieldset>
  `,
  styleUrl: './source-fields.sass',
})
export class SourceFields {
  readonly group = input.required<SourceForm>();
  readonly legend = input('Source details (optional)');
  readonly showPlatform = input(true);
  protected readonly platforms = Object.entries(PLATFORM_LABELS);
}
