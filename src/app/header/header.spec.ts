import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SupabaseService } from '../supabase.service';
import { Header } from './header';

function fakeSupabase(enabled: boolean) {
  const session = signal<object | null>(null);
  return {
    enabled,
    session,
    signedIn: computed(() => session() !== null),
    recoveringPassword: signal(false),
    signOut: vi.fn(async () => session.set(null)),
  };
}

async function render(fake: ReturnType<typeof fakeSupabase>) {
  TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: fake }] });
  const fixture = TestBed.createComponent(Header);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const authButton = () => el.querySelector<HTMLButtonElement>('.mat-mdc-unelevated-button');
  return { fixture, el, authButton };
}

describe('Header', () => {
  it('hides the account button when accounts are off', async () => {
    const { authButton, el } = await render(fakeSupabase(false));
    expect(authButton()).toBeNull();
    expect(el.textContent).toContain('Consume the borgor');
  });

  it('shows the hostname the site is served from', async () => {
    const { el } = await render(fakeSupabase(false));
    expect(el.querySelector('.host')?.textContent).toContain(location.hostname || 'burger');
  });

  it('switches between Login, Logout and Set new password', async () => {
    const fake = fakeSupabase(true);
    const { fixture, authButton } = await render(fake);
    expect(authButton()?.textContent?.trim()).toBe('Login');

    fake.session.set({});
    await fixture.whenStable();
    expect(authButton()?.textContent?.trim()).toBe('Logout');

    authButton()!.click();
    await fixture.whenStable();
    expect(fake.signOut).toHaveBeenCalledOnce();
    expect(authButton()?.textContent?.trim()).toBe('Login');
  });

  it('labels the button for password recovery', async () => {
    const fake = fakeSupabase(true);
    fake.session.set({});
    fake.recoveringPassword.set(true);
    const { authButton } = await render(fake);
    expect(authButton()?.textContent?.trim()).toBe('Set new password');
  });

  it('emits menuToggle from the menu button', async () => {
    const { fixture, el } = await render(fakeSupabase(false));
    const spy = vi.fn();
    fixture.componentInstance.menuToggle.subscribe(spy);
    el.querySelector<HTMLButtonElement>('button[aria-label="Open menu"]')!.click();
    expect(spy).toHaveBeenCalledOnce();
  });
});
