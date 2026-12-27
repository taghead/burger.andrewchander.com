import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { DISABLED_CONFIG, RUNTIME_CONFIG } from './runtime-config';

describe('App', () => {
  async function render() {
    TestBed.configureTestingModule({
      providers: [{ provide: RUNTIME_CONFIG, useValue: DISABLED_CONFIG }],
    });
    const fixture = TestBed.createComponent(App);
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
      'Homepage',
      'Submit',
      'Feedback',
      'Color',
    ]);
    expect(buttons.slice(1).every((b) => b.disabled)).toBe(true);
  });
});
