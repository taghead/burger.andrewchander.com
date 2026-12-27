import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SupabaseService } from '../supabase.service';
import { AdminApi, ApiError } from './admin-api';
import { AdminPage } from './admin-page';

function fakeAuth(enabled = true) {
  const session = signal<{ user: { id: string } } | null>(null);
  return {
    enabled,
    ready: signal(true),
    session,
    signedIn: computed(() => session() !== null),
    recoveringPassword: signal(false),
    signIn: vi.fn(async () => ({ ok: false, message: 'Invalid email or password.' })),
    resetPassword: vi.fn(async () => ({
      ok: true,
      message: 'If an account exists for this email, a reset link has been sent.',
    })),
    updatePassword: vi.fn(async () => ({ ok: true, message: 'Password updated.' })),
    signOut: vi.fn(async () => session.set(null)),
    accessToken: () => 'tok',
  };
}

async function render(auth: ReturnType<typeof fakeAuth>, api: Partial<AdminApi> = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: SupabaseService, useValue: auth },
      { provide: AdminApi, useValue: { me: vi.fn(), list: vi.fn(async () => []), ...api } },
    ],
  });
  const fixture = TestBed.createComponent(AdminPage);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const type = (label: string, value: string) => {
    const input = [...el.querySelectorAll('mat-form-field')]
      .find((f) => f.querySelector('mat-label')?.textContent?.trim() === label)!
      .querySelector('input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const button = (name: string) =>
    [...el.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === name,
    ) as HTMLButtonElement;
  return { fixture, el, type, button };
}

describe('AdminPage', () => {
  it('explains when sign-in is not configured', async () => {
    const { el } = await render(fakeAuth(false));
    expect(el.textContent).toContain("Sign-in isn't set up on this server");
  });

  it('offers sign in and password reset, but no sign-up', async () => {
    const auth = fakeAuth();
    const { el, type, button, fixture } = await render(auth);
    expect(el.textContent).not.toMatch(/Sign up|Create account|Register/);
    type('Email', 'admin@example.com');
    type('Password', 'whatever');
    button('Sign in').click();
    await fixture.whenStable();
    expect(auth.signIn).toHaveBeenCalledWith('admin@example.com', 'whatever');
    expect(el.textContent).toContain('Invalid email or password.');
    // The password never stays in the form after an attempt.
    expect(el.querySelector<HTMLInputElement>('input[type=password]')!.value).toBe('');

    // A short client-side cooldown follows every attempt.
    expect(button('Sign in').disabled).toBe(true);
    await new Promise((r) => setTimeout(r, 1600));
    button('Forgot password').click();
    await fixture.whenStable();
    expect(el.querySelector('input[type=password]')).toBeNull();
    button('Send reset link').click();
    await fixture.whenStable();
    expect(auth.resetPassword).toHaveBeenCalledWith('admin@example.com');
  });

  it('asks for a long enough new password after a reset link', async () => {
    const auth = fakeAuth();
    auth.session.set({ user: { id: 'u' } });
    auth.recoveringPassword.set(true);
    const { el, type, button, fixture } = await render(auth);
    type('New password', 'short');
    button('Save password').click();
    await fixture.whenStable();
    expect(auth.updatePassword).not.toHaveBeenCalled();
    expect(el.textContent).toContain('at least 10 characters');
  });

  it('shows the dashboard for admins and a clear message for everyone else', async () => {
    const admin = fakeAuth();
    admin.session.set({ user: { id: 'u' } });
    const ok = await render(admin, {
      me: vi.fn(async () => ({ email: 'admin@example.com', admin: true })),
    });
    await ok.fixture.whenStable();
    expect(ok.el.textContent).toContain('Signed in as admin@example.com');

    TestBed.resetTestingModule();
    const other = fakeAuth();
    other.session.set({ user: { id: 'v' } });
    const denied = await render(other, {
      me: vi.fn(async () => Promise.reject(new ApiError(403, "This account isn't an admin."))),
    });
    await denied.fixture.whenStable();
    expect(denied.el.textContent).toContain("This account isn't an admin.");
    denied.button('Sign out').click();
    await denied.fixture.whenStable();
    expect(other.signOut).toHaveBeenCalled();
  });
});
