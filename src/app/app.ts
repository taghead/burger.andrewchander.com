import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { Body } from './body/body';
import { Footer } from './footer/footer';
import { Header } from './header/header';
import { Icon, IconName } from './icon/icon';

@Component({
  selector: 'app-root',
  imports: [MatSidenavModule, MatButtonModule, Icon, Header, Body, Footer],
  templateUrl: './app.html',
  styleUrl: './app.sass',
})
export class App {
  protected readonly comingSoon: { icon: IconName; label: string }[] = [
    { icon: 'add_to_photos', label: 'Submit video' },
    { icon: 'feedback', label: 'Feedback' },
    { icon: 'color_lens', label: 'Color swap' },
  ];
}
