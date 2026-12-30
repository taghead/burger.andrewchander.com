import { Component, inject } from '@angular/core';
import { EffectsLayer } from './effects/effects';
import { AdBreaks } from './commercials/ads';
import { Hud, HudLayer } from './hud/hud';
import { PileUp } from './body/pileup';
import { Game } from './game/game';
import { GameLayer } from './game/game-layer';
import { Scene } from './game/scene';
import { WebglStage } from './webgl/webgl-stage';
import { UiFade } from './ui-fade';
import { Detective } from './case/detective';
import { DetectiveView } from './case/detective-view';
import { Novel } from './game/novel';
import { Remix } from './remix/remix';
import { Sound } from './effects/sound.service';
import { MatSidenavModule } from '@angular/material/sidenav';
import { RouterOutlet } from '@angular/router';
import { Footer } from './footer/footer';
import { Header } from './header/header';
import { Icon, IconName } from './icon/icon';
import { BootIntro } from './visualizer/boot-intro';
import { VisualizerBackground } from './visualizer/visualizer-background';

@Component({
  selector: 'app-root',
  imports: [
    MatSidenavModule,
    RouterOutlet,
    Icon,
    Header,
    Footer,
    VisualizerBackground,
    BootIntro,
    EffectsLayer,
    HudLayer,
    GameLayer,
    Scene,
    WebglStage,
    DetectiveView,
    Novel,
  ],
  templateUrl: './app.html',
  styleUrl: './app.sass',
})
export class App {
  protected readonly ui = inject(UiFade);
  protected readonly detective = inject(Detective);
  protected readonly sound = inject(Sound);
  protected readonly ads = inject(AdBreaks);
  protected readonly hud = inject(Hud);
  protected readonly pileup = inject(PileUp);
  protected readonly game = inject(Game);
  protected readonly remix = inject(Remix);
  protected readonly comingSoon: { icon: IconName; label: string }[] = [
    { icon: 'add_to_photos', label: 'submit video' },
    { icon: 'feedback', label: 'feedback' },
    { icon: 'color_lens', label: 'color swap' },
  ];
}
