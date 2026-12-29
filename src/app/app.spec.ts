import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { App } from './app';
import { DISABLED_CONFIG, RUNTIME_CONFIG } from './runtime-config';

describe('App', () => {
  async function render() {
    TestBed.configureTestingModule({
      providers: [{ provide: RUNTIME_CONFIG, useValue: DISABLED_CONFIG }, provideRouter(routes)],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the header, player and footer', async () => {
    const el = await render();
    expect(el.querySelector('app-header')).not.toBeNull();
    expect(el.querySelector('app-body iframe')).not.toBeNull();
    expect(el.querySelector('app-footer')).not.toBeNull();
  });

  it('says the site was hand-made and later updated with AI', async () => {
    const el = await render();
    const origin = el.querySelector('footer .origin')?.textContent ?? '';
    expect(origin).toContain('Hand-made');
    expect(origin).toContain('AI');
  });

  it('lists the menu items, with unfinished ones disabled', async () => {
    const el = await render();
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('mat-drawer nav button')];
    expect(buttons.map((b) => b.textContent?.trim().split(/\s+/)[0])).toEqual([
      'homepage',
      'sounds',
      'commercial',
      'mascot',
      'pile-up',
      'burger',
      'remix',
      'submit',
      'feedback',
      'color',
    ]);
    expect(buttons[1]?.disabled).toBe(false); // the sound switch
    expect(buttons[2]?.disabled).toBe(false); // the commercial breaks switch
    expect(buttons[3]?.disabled).toBe(false); // the mascot & pop-ups switch
    expect(buttons[4]?.disabled).toBe(false); // the pile-up switch
    expect(buttons[5]?.disabled).toBe(false); // the burger game switch
    expect(buttons[6]?.disabled).toBe(false); // the remix switch
    expect(buttons.slice(7).every((b) => b.disabled)).toBe(true);
  });

  it('serves the admin page at /login, and the player for unknown paths', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: RUNTIME_CONFIG, useValue: DISABLED_CONFIG }, provideRouter(routes)],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/login');
    expect(harness.routeNativeElement?.textContent).toContain(
      "Sign-in isn't set up on this server",
    );
    await harness.navigateByUrl('/no-such-page');
    expect(harness.routeNativeElement?.querySelector('iframe')).not.toBeNull();
  });
});
