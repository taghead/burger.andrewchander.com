import { TestBed } from '@angular/core/testing';
import type { AuthError } from '@supabase/supabase-js';
import { DISABLED_CONFIG, RUNTIME_CONFIG } from './runtime-config';
import { SupabaseService, describeAuthError } from './supabase.service';

const err = (fields: Partial<AuthError>) => fields as AuthError;

describe('describeAuthError', () => {
  it('explains network failures and rate limits', () => {
    expect(describeAuthError(err({ name: 'AuthRetryableFetchError', status: 0 }))).toMatch(/reach/);
    expect(describeAuthError(err({ status: 429 }))).toMatch(/Too many/);
    expect(describeAuthError(err({ status: 400, code: 'over_email_send_rate_limit' }))).toMatch(
      /Too many/,
    );
  });

  it('explains password and sign-up problems', () => {
    expect(describeAuthError(err({ status: 422, code: 'weak_password' }))).toMatch(/too weak/);
    expect(describeAuthError(err({ status: 422, code: 'same_password' }))).toMatch(/different/);
    expect(describeAuthError(err({ status: 422, code: 'signup_disabled' }))).toMatch(/closed/);
  });

  it('stays silent on errors that could reveal whether an account exists', () => {
    expect(describeAuthError(err({ status: 400, code: 'invalid_credentials' }))).toBeNull();
    expect(describeAuthError(err({ status: 422, code: 'user_already_exists' }))).toBeNull();
    expect(describeAuthError(null)).toBeNull();
  });
});

describe('SupabaseService without configuration', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: RUNTIME_CONFIG, useValue: DISABLED_CONFIG }],
    });
  });

  it('is disabled and never loads the SDK', async () => {
    const service = TestBed.inject(SupabaseService);
    expect(service.enabled).toBe(false);
    expect(service.signedIn()).toBe(false);
    const result = await service.signIn('a@b.co', 'password123');
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/disabled/);
    await expect(service.signOut()).resolves.toBeUndefined();
  });
});
