import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthResult, SupabaseService } from '../supabase.service';

/**
 * Minimum length for NEW passwords (sign up / reset). Keep in sync with
 * Supabase > Authentication > Password settings. Sign-in accepts any length,
 * so accounts created under an older, shorter rule can still log in.
 */
export const MIN_PASSWORD_LENGTH = 10;
/** Supabase (bcrypt) rejects passwords longer than 72 bytes of UTF-8. */
export const MAX_PASSWORD_BYTES = 72;
/** Client-side pause between attempts; the real rate limit is on the server. */
const COOLDOWN_MS = 1500;

const encoder = new TextEncoder();

export function maxUtf8Bytes(max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const bytes = encoder.encode(String(control.value ?? '')).length;
    return bytes > max ? { maxbytes: { max, actual: bytes } } : null;
  };
}

type Action = 'login' | 'register' | 'reset' | 'update';

@Component({
  selector: 'app-login-dialog',
  imports: [
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    ReactiveFormsModule,
  ],
  templateUrl: './login-dialog.html',
  styleUrl: './login-dialog.sass',
})
export class LoginDialog {
  private readonly supabase = inject(SupabaseService);
  private readonly dialogRef = inject(MatDialogRef<LoginDialog>);

  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly maxBytes = MAX_PASSWORD_BYTES;
  protected readonly recovering = this.supabase.recoveringPassword;
  protected readonly busy = signal(false);
  protected readonly result = signal<AuthResult | null>(null);
  protected readonly title = computed(() =>
    this.recovering() ? 'Choose a new password' : 'Sign in or sign up',
  );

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

  /** Validates only the fields an action needs; returns true when it may proceed. */
  private validFor(action: Action): boolean {
    const { email, password } = this.form.controls;
    let ok = true;
    if (action !== 'update') {
      email.markAsTouched();
      ok &&= email.valid;
    }
    if (action !== 'reset') {
      password.markAsTouched();
      const isNew = action === 'register' || action === 'update';
      if (password.valid && isNew && password.value.length < MIN_PASSWORD_LENGTH) {
        password.setErrors({ minlength: { requiredLength: MIN_PASSWORD_LENGTH } });
      }
      ok &&= password.valid;
    }
    return ok;
  }

  private async run(action: Action): Promise<void> {
    if (this.busy() || !this.validFor(action)) return;

    const email = this.form.controls.email.value.trim();
    const password = this.form.controls.password.value;
    this.busy.set(true);
    this.result.set(null);
    try {
      let result: AuthResult;
      switch (action) {
        case 'login':
          result = await this.supabase.signIn(email, password);
          break;
        case 'register':
          result = await this.supabase.signUp(email, password);
          break;
        case 'reset':
          result = await this.supabase.resetPassword(email);
          break;
        case 'update':
          result = await this.supabase.updatePassword(password);
          break;
      }
      this.result.set(result);
      const signedInNow = action === 'register' && this.supabase.signedIn();
      if (result.ok && (action === 'login' || action === 'update' || signedInNow)) {
        this.dialogRef.close();
      }
    } catch {
      this.result.set({ ok: false, message: 'Something went wrong. Please try again.' });
    } finally {
      // Never leave a password sitting in the form after an attempt.
      this.form.controls.password.reset();
      setTimeout(() => this.busy.set(false), COOLDOWN_MS);
    }
  }

  protected login(): Promise<void> {
    return this.run('login');
  }
  protected register(): Promise<void> {
    return this.run('register');
  }
  protected forgotPassword(): Promise<void> {
    return this.run('reset');
  }
  protected updatePassword(): Promise<void> {
    return this.run('update');
  }

  /** Leave password recovery without choosing a password: end that session. */
  protected async cancelRecovery(): Promise<void> {
    await this.supabase.signOut();
    this.dialogRef.close();
  }
}
