import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import type { AuthError, Session, SupabaseClient } from '@supabase/supabase-js';
import { RUNTIME_CONFIG } from './runtime-config';
import { reloadOnceForStaleChunk } from './stale-deploy';

/**
 * Result of an auth action. `ok` drives the colour of the message; messages
 * never reveal whether an account exists for an email address.
 */
export interface AuthResult {
  ok: boolean;
  message: string;
}

const DISABLED: AuthResult = { ok: false, message: 'Accounts are disabled on this site.' };
const UNAVAILABLE: AuthResult = {
  ok: false,
  message: 'Accounts are unavailable right now. Please try again later.',
};
const GENERIC_LOGIN_ERROR = 'Invalid email or password.';
const GENERIC_SIGNUP_MESSAGE =
  'If this email can be registered, a confirmation link is on its way. Check your inbox.';
const GENERIC_RESET_MESSAGE = 'If an account exists for this email, a reset link has been sent.';

/**
 * Messages for errors that are safe to show because they say nothing about
 * whether an account exists. Returns null for anything else.
 */
export function describeAuthError(error: AuthError | null | undefined): string | null {
  if (!error) return null;
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) {
    return "Can't reach the sign-in server. Check your connection and try again.";
  }
  if (error.status === 429 || error.code?.startsWith('over_')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  switch (error.code) {
    case 'weak_password':
      return 'That password is too weak. Try a longer one.';
    case 'same_password':
      return 'Choose a password that is different from your current one.';
    case 'signup_disabled':
      return 'Sign-ups are currently closed.';
    case 'email_address_invalid':
      return "That email address can't be used.";
    default:
      return null;
  }
}

@Injectable({ providedIn: 'root' })
export class SupabaseService implements OnDestroy {
  private readonly config = inject(RUNTIME_CONFIG);
  /** The Supabase SDK is downloaded only when accounts are enabled. */
  private readonly clientPromise: Promise<SupabaseClient | null> | null;
  private unsubscribe: () => void = () => undefined;

  readonly enabled = !!(this.config.supabaseUrl && this.config.supabaseAnonKey);
  readonly session = signal<Session | null>(null);
  readonly signedIn = computed(() => this.session() !== null);
  /** True after arriving from a password-reset email, until a new password is saved. */
  readonly recoveringPassword = signal(false);

  constructor() {
    this.clientPromise = this.enabled ? this.init() : null;
  }

  private async init(): Promise<SupabaseClient | null> {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const client = createClient(this.config.supabaseUrl!, this.config.supabaseAnonKey!, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
      const { data } = client.auth.onAuthStateChange((event, session) => {
        this.session.set(session);
        if (event === 'PASSWORD_RECOVERY') {
          this.recoveringPassword.set(true);
        } else if (event === 'SIGNED_OUT') {
          this.recoveringPassword.set(false);
        }
      });
      this.unsubscribe = () => data.subscription.unsubscribe();
      return client;
    } catch (err) {
      if (reloadOnceForStaleChunk(err)) return null;
      console.error('Could not start Supabase auth', err);
      return null;
    }
  }

  ngOnDestroy(): void {
    this.unsubscribe();
  }

  private redirectUrl(): string {
    // The site's root, including any sub-path it is served from (e.g. GitHub Pages).
    return new URL('.', document.baseURI).href;
  }

  /** Runs an auth call against the client, mapping "no client" to a friendly result. */
  private async withClient(
    run: (client: SupabaseClient) => Promise<AuthResult>,
  ): Promise<AuthResult> {
    if (!this.clientPromise) return DISABLED;
    const client = await this.clientPromise;
    return client ? run(client) : UNAVAILABLE;
  }

  signIn(email: string, password: string): Promise<AuthResult> {
    return this.withClient(async (client) => {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (!error) return { ok: true, message: 'Signed in.' };
      if (error.code === 'email_not_confirmed') {
        // Only returned for a correct password, so it reveals nothing new.
        return { ok: false, message: 'Please confirm your email first, using the link we sent.' };
      }
      return { ok: false, message: describeAuthError(error) ?? GENERIC_LOGIN_ERROR };
    });
  }

  signUp(email: string, password: string): Promise<AuthResult> {
    return this.withClient(async (client) => {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: this.redirectUrl() },
      });
      const safe = describeAuthError(error);
      if (safe) return { ok: false, message: safe };
      // Projects without email confirmation sign the new user straight in.
      if (!error && data.session)
        return { ok: true, message: "Account created. You're signed in." };
      return { ok: true, message: GENERIC_SIGNUP_MESSAGE };
    });
  }

  resetPassword(email: string): Promise<AuthResult> {
    return this.withClient(async (client) => {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: this.redirectUrl(),
      });
      const safe = describeAuthError(error);
      return safe ? { ok: false, message: safe } : { ok: true, message: GENERIC_RESET_MESSAGE };
    });
  }

  updatePassword(password: string): Promise<AuthResult> {
    return this.withClient(async (client) => {
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        return {
          ok: false,
          message:
            describeAuthError(error) ?? 'Could not update the password. Request a new reset link.',
        };
      }
      this.recoveringPassword.set(false);
      return { ok: true, message: 'Password updated.' };
    });
  }

  async signOut(): Promise<void> {
    this.recoveringPassword.set(false);
    if (!this.clientPromise) return;
    const client = await this.clientPromise;
    // Ends this browser's session, including its refresh token on the server.
    // Supabase clears the local session even if the network call fails.
    await client?.auth.signOut({ scope: 'local' });
    this.session.set(null);
  }
}
