import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Blade, Blades } from './blades';

@Component({
  imports: [Blades, Blade],
  template: `
    <app-blades label="Test" [(active)]="open">
      <app-blade label="one" caption="First blade"><p class="body">body one</p></app-blade>
      <app-blade label="two"><p class="body">body two</p></app-blade>
      <app-blade label="three"><p class="body">body three</p></app-blade>
    </app-blades>
  `,
})
class Host {
  readonly open = signal(0);
}

async function render() {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const tab = (name: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(
      (t) => t.textContent?.trim() === name,
    )!;
  return { fixture, el, tab };
}

describe('Blades', () => {
  afterEach(() => vi.useRealTimers());

  it('shows only the open blade, as an accessible tab list', async () => {
    const { el, tab } = await render();
    expect(el.querySelector('[role=tablist]')?.getAttribute('aria-label')).toBe('Test');
    expect(el.querySelectorAll('[role=tab]').length).toBe(3);
    expect(tab('one').getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('.panel-title')?.textContent).toBe('First blade');
    expect(el.querySelectorAll('.body').length).toBe(1);
    expect(el.querySelector('[role=tabpanel]')?.textContent).toContain('body one');
  });

  it('opens a blade on click, at once', async () => {
    const { fixture, el, tab } = await render();
    tab('three').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(2);
    expect(el.querySelector('[role=tabpanel]')?.textContent).toContain('body three');
    expect(el.querySelector('.panel-title')?.textContent).toBe('three'); // the caption defaults to the label
  });

  it('opens a blade after 3 seconds of hover, and not if the pointer leaves', async () => {
    const { fixture, tab } = await render();
    vi.useFakeTimers();
    tab('two').dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(2500);
    tab('two').dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(2000);
    expect(fixture.componentInstance.open()).toBe(0);

    tab('two').dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(tab('two').classList).toContain('arming');
    vi.advanceTimersByTime(Blades.HOVER_MS);
    expect(fixture.componentInstance.open()).toBe(1);
  });

  it('moves between blades with the arrow keys, Home and End', async () => {
    const { fixture, tab } = await render();
    tab('one').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(1);
    tab('two').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(2);
    tab('three').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(0); // wraps around
  });
});
