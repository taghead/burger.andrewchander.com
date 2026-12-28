import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The cast. All original burgers; each is themed only by its props. */
export type MascotKind = 'buddy' | 'knight' | 'sword' | 'visor' | 'ghost' | 'mage';

/** One burger mascot, drawn in SVG, with an outfit for its kind. */
@Component({
  selector: 'app-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 64 72" aria-hidden="true" focusable="false" [class]="kind()">
      <ellipse cx="32" cy="68" rx="18" ry="3" class="shadow" />
      @if (kind() === 'sword') {
        <!-- an iron slab on its back -->
        <rect
          x="44"
          y="-14"
          width="11"
          height="62"
          rx="2"
          class="slab"
          transform="rotate(16 50 20)"
        />
      }
      <rect x="22" y="56" width="5" height="11" rx="2.5" class="leg" />
      <rect x="37" y="56" width="5" height="11" rx="2.5" class="leg" />
      <rect x="8" y="46" width="48" height="12" rx="6" class="bun" />
      <rect x="6" y="38" width="52" height="9" rx="4.5" class="patty" />
      <path d="M7 38 h50 l-4 5 -6 -3 -6 4 -6 -3 -6 4 -6 -3 -6 4 -5 -3 z" class="cheese" />
      <path d="M8 38 Q8 10 32 10 Q56 10 56 38 Z" class="bun" />
      @switch (kind()) {
        @case ('knight') {
          <path d="M6 36 Q6 4 32 4 Q58 4 58 36 Z" class="helmet" />
          <rect x="14" y="24" width="36" height="5" rx="2" class="slit" />
        }
        @case ('ghost') {
          <path
            d="M4 40 Q4 2 32 2 Q60 2 60 40 l-6 6 -6 -6 -8 6 -8 -6 -8 6 -8 -6 -6 6 z"
            class="sheet"
          />
          <ellipse cx="24" cy="24" rx="4" ry="6" class="hole" />
          <ellipse cx="40" cy="24" rx="4" ry="6" class="hole" />
        }
        @default {
          <ellipse cx="24" cy="18" rx="2" ry="1" class="seed" />
          <ellipse cx="38" cy="16" rx="2" ry="1" class="seed" />
          <ellipse cx="25" cy="28" rx="3" ry="4" class="eye" />
          <ellipse cx="39" cy="28" rx="3" ry="4" class="eye" />
          <circle cx="26" cy="26.5" r="1.1" class="glint" />
          <circle cx="40" cy="26.5" r="1.1" class="glint" />
          <ellipse cx="18" cy="33" rx="3" ry="1.6" class="blush" />
          <ellipse cx="46" cy="33" rx="3" ry="1.6" class="blush" />
          <path d="M29 33 Q32 36 35 33" class="mouth" />
        }
      }
      @if (kind() === 'visor') {
        <!-- a sci-fi visor band -->
        <path d="M12 22 Q32 16 52 22 L50 32 Q32 28 14 32 Z" class="visor" />
      }
      @if (kind() === 'mage') {
        <path d="M6 34 Q10 0 32 -6 Q54 0 58 34 Q46 22 32 22 Q18 22 6 34 Z" class="hood" />
        <rect x="-14" y="2" width="18" height="12" rx="2" class="window" />
      }
    </svg>
  `,
  styles: `
:host
  display: block
svg
  width: 100%
  height: 100%
  overflow: visible
.bun
  fill: #e0a050
  stroke: #7a4a1a
  stroke-width: 1.5
.patty
  fill: #5b3416
.cheese
  fill: #ffcc33
.seed
  fill: #fff6dc
.eye
  fill: #1d1208
.glint
  fill: #fff
.blush
  fill: #ff8a80
  opacity: 0.7
.mouth
  fill: none
  stroke: #1d1208
  stroke-width: 1.6
  stroke-linecap: round
.leg
  fill: #5b3416
.shadow
  fill: rgba(0, 0, 0, 0.35)
.helmet
  fill: #9e9e9e
  stroke: #424242
  stroke-width: 1.5
.slit
  fill: #111
.sheet
  fill: #f5f5f5
  stroke: #bdbdbd
  stroke-width: 1
.hole
  fill: #111
.visor
  fill: #ffb300
  stroke: #6d4c00
  stroke-width: 1.2
.hood
  fill: #3949ab
  stroke: #1a237e
  stroke-width: 1.2
.window
  fill: rgba(5, 25, 50, 0.9)
  stroke: #7fdcff
  stroke-width: 1.5
.slab
  fill: #1b1b1b
  stroke: #616161
  stroke-width: 1.2
  `,
})
export class Mascot {
  readonly kind = input<MascotKind>('buddy');
}
