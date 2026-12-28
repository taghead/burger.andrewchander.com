import { Component, inject } from '@angular/core';
import { EffectsLayer } from './effects/effects';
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
  ],
  templateUrl: './app.html',
  styleUrl: './app.sass',
})
export class App {
  protected readonly sound = inject(Sound);
  protected readonly comingSoon: { icon: IconName; label: string }[] = [
    { icon: 'add_to_photos', label: 'submit video' },
    { icon: 'feedback', label: 'feedback' },
    { icon: 'color_lens', label: 'color swap' },
  ];
}
