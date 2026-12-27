import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { SupabaseService } from '../supabase.service';
import { LoginDialog, MAX_PASSWORD_BYTES, maxUtf8Bytes } from './login-dialog';

describe('maxUtf8Bytes', () => {
  const v = maxUtf8Bytes(MAX_PASSWORD_BYTES);
  it('counts bytes, not characters', () => {
    expect(v(new FormControl('a'.repeat(72)))).toBeNull();
    expect(v(new FormControl('a'.repeat(73)))).not.toBeNull();
    // 'é' is 2 bytes in UTF-8: 37 of them = 74 bytes, over the limit.
    expect(v(new FormControl('é'.repeat(37)))).not.toBeNull();
    expect(v(new FormControl('é'.repeat(36)))).toBeNull();
  });
});

describe('LoginDialog', () => {
  const calls: string[] = [];
  const fakeSupabase = {
    recoveringPassword: signal(false),
    signedIn: signal(false),
    signIn: async () => (
      calls.push('signIn'),
      { ok: false, message: 'Invalid email or password.' }
    ),
    signUp: async () => (calls.push('signUp'), { ok: true, message: 'sent' }),
    resetPassword: async () => (calls.push('reset'), { ok: true, message: 'sent' }),
    updatePassword: async () => (calls.push('update'), { ok: true, message: 'ok' }),
    signOut: async () => undefined,
  };
  const close = vi.fn();

  async function render() {
    calls.length = 0;
    TestBed.configureTestingModule({
      providers: [
        { provide: SupabaseService, useValue: fakeSupabase },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(LoginDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = async (name: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(`input[formcontrolname=${name}]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const press = async (label: string) => {
      const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
      btn.click();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
      await fixture.whenStable();
    };
    return { el, type, press };
  }

  it('lets a short legacy password through to sign-in', async () => {
    const { type, press } = await render();
    await type('email', 'old@example.com');
    await type('password', 'short1');
    await press('Sign in');
    expect(calls).toEqual(['signIn']);
  });

  it('blocks short passwords for new accounts without calling the server', async () => {
    const { el, type, press } = await render();
    await type('email', 'new@example.com');
    await type('password', 'short1');
    await press('Sign up');
    expect(calls).toEqual([]);
    expect(el.querySelector('mat-error')?.textContent).toContain('at least 10');
  });

  it('needs only an email for a reset, and rejects bad emails', async () => {
    const { type, press } = await render();
    await type('email', 'not-an-email');
    await press('Forgot password');
    expect(calls).toEqual([]);
    await type('email', 'old@example.com');
    await press('Forgot password');
    expect(calls).toEqual(['reset']);
  });
});
