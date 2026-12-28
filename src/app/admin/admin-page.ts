import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthResult, SupabaseService } from '../supabase.service';
import { AdminApi, ApiError } from './admin-api';
import { AdminDashboard } from './admin-dashboard';
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH, maxUtf8Bytes } from './password-rules';

/** Client-side pause between attempts; the real rate limit is on the server. */
const COOLDOWN_MS = 1500;

type Access =
  { state: 'checking' } | { state: 'admin'; email: string } | { state: 'denied'; message: string };

/**
 * The admin area at /login. Everything sign-in related lives under this path
 * (page, auth server at /login/auth/v1, admin API at /login/api), so it can be
 * put behind an extra gate such as Cloudflare Access / Zero Trust.
 * There is no sign-up: admins are created with `docker compose run --rm burger-setup` (or setup.sh).
 */
@Component({
  selector: 'app-admin-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    AdminDashboard,
  ],
  templateUrl: './admin-page.html',
  styleUrl: './admin-page.sass',
})
export class AdminPage {
  protected readonly auth = inject(SupabaseService);
  private readonly api = inject(AdminApi);

  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly maxBytes = MAX_PASSWORD_BYTES;
  protected readonly busy = signal(false);
  protected readonly result = signal<AuthResult | null>(null);
  protected readonly forgot = signal(false);
  protected readonly access = signal<Access>({ state: 'checking' });

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, maxUtf8Bytes(MAX_PASSWORD_BYTES)],
    }),
  });

  /** Changes only when a different user signs in, not on every token refresh. */
  private readonly userId = computed(() => this.auth.session()?.user.id ?? null);

  constructor() {
    // Whenever someone is signed in (and not mid-reset), ask the API whether they're an admin.
    effect(() => {
      if (!this.userId() || this.auth.recoveringPassword()) return;
      this.access.set({ state: 'checking' });
      this.api.me().then(
        (me) => this.access.set({ state: 'admin', email: me.email }),
        (err: unknown) =>
          this.access.set({
            state: 'denied',
            message:
              err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
          }),
      );
    });
  }

  private valid(needEmail: boolean, needPassword: boolean, isNew = false): boolean {
    const { email, password } = this.form.controls;
    let ok = true;
    if (needEmail) {
      email.markAsTouched();
      ok &&= email.valid;
    }
    if (needPassword) {
      password.markAsTouched();
      if (password.valid && isNew && password.value.length < MIN_PASSWORD_LENGTH) {
        password.setErrors({ minlength: { requiredLength: MIN_PASSWORD_LENGTH } });
      }
      ok &&= password.valid;
    }
    return ok;
  }

  private async run(action: () => Promise<AuthResult>): Promise<void> {
    this.busy.set(true);
    this.result.set(null);
    try {
      this.result.set(await action());
    } catch {
      this.result.set({ ok: false, message: 'Something went wrong. Please try again.' });
    } finally {
      // Never leave a password sitting in the form after an attempt.
      this.form.controls.password.reset();
      setTimeout(() => this.busy.set(false), COOLDOWN_MS);
    }
  }

  protected signIn(): void {
    if (this.busy() || !this.valid(true, true)) return;
    const { email, password } = this.form.getRawValue();
    void this.run(() => this.auth.signIn(email.trim(), password));
  }

  protected sendReset(): void {
    if (this.busy() || !this.valid(true, false)) return;
    void this.run(() => this.auth.resetPassword(this.form.controls.email.value.trim()));
  }

  protected savePassword(): void {
    if (this.busy() || !this.valid(false, true, true)) return;
    const password = this.form.controls.password.value;
    void this.run(() => this.auth.updatePassword(password));
  }

  protected showForgot(on: boolean): void {
    this.forgot.set(on);
    this.result.set(null);
    this.form.controls.password.reset();
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.access.set({ state: 'checking' });
    this.result.set(null);
    this.forgot.set(false);
  }
}
