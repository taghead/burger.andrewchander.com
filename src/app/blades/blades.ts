import {
  Component,
  ElementRef,
  computed,
  TemplateRef,
  contentChildren,
  input,
  model,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

let nextId = 0;

/** One blade: a label, an edge colour and its content. */
@Component({
  selector: 'app-blade',
  template: '<ng-template #body><ng-content /></ng-template>',
})
export class Blade {
  readonly label = input.required<string>();
  /** The heading inside the open blade (defaults to the label). */
  readonly caption = input<string>('');
  /** The blade's colour (Xbox 360 blades each had their own). */
  readonly color = input('#5fb31f');
  readonly body = viewChild.required<TemplateRef<unknown>>('body');
}

/**
 * Xbox 360-style "blades": the active blade is a wide panel; the others stand to
 * either side as tall coloured edges with vertical labels, and swing in when
 * picked. It's an ARIA tab list: the edges are tabs (arrow keys, Home/End), the
 * panel is the tab panel. Narrow screens get the edges as a row of tabs on top.
 */
@Component({
  selector: 'app-blades',
  imports: [NgTemplateOutlet],
  templateUrl: './blades.html',
  styleUrl: './blades.sass',
})
export class Blades {
  readonly label = input('Sections');
  /** Index of the open blade (two-way bindable). */
  readonly active = model(0);

  protected readonly blades = contentChildren(Blade);
  private readonly tabs = viewChildren<ElementRef<HTMLButtonElement>>('tab');
  protected readonly id = `blades-${nextId++}`;
  protected readonly tabIds = computed(() =>
    this.blades()
      .map((_, i) => `${this.id}-tab-${i}`)
      .join(' '),
  );
  /** Which way the last switch went, for the swing-in direction. */
  protected readonly direction = signal<'left' | 'right'>('right');

  /** How long a side blade must be hovered before it opens (a click opens it at once). */
  static readonly HOVER_MS = 3000;
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSwitch = 0;
  /** The blade being hovered (it shows a filling glow until it opens). */
  protected readonly arming = signal<number | null>(null);

  /**
   * Hovering a side blade for HOVER_MS opens it; a glow fills it meanwhile, and
   * moving away cancels. Right after a switch, hovers are ignored for a moment:
   * the blades move under a still pointer, which must not start another switch.
   */
  protected hover(i: number): void {
    this.unhover();
    if (Date.now() - this.lastSwitch < 700) return;
    this.arming.set(i);
    this.hoverTimer = setTimeout(() => this.select(i), Blades.HOVER_MS);
  }

  protected unhover(): void {
    if (this.hoverTimer) clearTimeout(this.hoverTimer);
    this.hoverTimer = null;
    this.arming.set(null);
  }

  protected select(i: number, focus = false): void {
    const count = this.blades().length;
    if (!count) return;
    const next = ((i % count) + count) % count;
    if (next === this.active()) return;
    this.unhover();
    this.lastSwitch = Date.now();
    this.direction.set(next > this.active() ? 'right' : 'left');
    this.active.set(next);
    if (focus) queueMicrotask(() => this.tabs()[next]?.nativeElement.focus());
  }

  protected onKey(event: KeyboardEvent, i: number): void {
    const moves: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowDown: i + 1,
      ArrowLeft: i - 1,
      ArrowUp: i - 1,
      Home: 0,
      End: this.blades().length - 1,
    };
    const to = moves[event.key];
    if (to === undefined) return;
    event.preventDefault();
    this.select(to, true);
  }
}
