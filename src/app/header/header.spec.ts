import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Header } from './header';

async function render() {
  localStorage.removeItem('burger.game.v1'); // no game in progress: the plain menu button
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Header);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

async function render2() {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Header);
  await fixture.whenStable();
  localStorage.removeItem('burger.game.v1');
  return fixture.nativeElement as HTMLElement;
}

describe('Header', () => {
  it('has no sign-in button (admins go to /login directly)', async () => {
    const { el } = await render();
    expect(el.textContent).toContain('Consume the borgor');
    expect(el.textContent).not.toMatch(/log ?in|sign ?in/i);
    expect(el.querySelector('a[href="/login"]')).toBeNull();
  });

  it('links the title back to the player', async () => {
    const { el } = await render();
    expect(el.querySelector('a.brand')?.getAttribute('href')).toBe('/');
  });

  it('shows the hostname the site is served from', async () => {
    const { el } = await render();
    expect(el.querySelector('.host')?.textContent).toContain(location.hostname || 'burger');
  });

  it('emits menuToggle from the menu button', async () => {
    const { fixture, el } = await render();
    const spy = vi.fn();
    fixture.componentInstance.menuToggle.subscribe(spy);
    el.querySelector<HTMLButtonElement>('button[aria-label="Open menu"]')!.click();
    expect(spy).toHaveBeenCalledOnce();
  });

  it('turns the menu button into Settings late in the game', async () => {
    const { fixture, el } = await render();
    localStorage.setItem('burger.game.v1', JSON.stringify({ stage: 'play', xp: 1e9 }));
    TestBed.resetTestingModule();
    const late = await render2();
    expect(late.querySelector('button[aria-label="Open settings"]')).not.toBeNull();
    fixture.destroy();
    void el;
  });
});
