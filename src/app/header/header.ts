import { DOCUMENT } from '@angular/common';
import { Component, inject, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { UiFade } from '../ui-fade';

/**
 * The public header has no sign-in button: admins go to /login directly, which
 * can sit behind Cloudflare Zero Trust (or any SSO proxy) on its own.
 */
@Component({
  selector: 'app-header',
  imports: [MatToolbarModule, MatButtonModule, RouterLink, Icon],
  templateUrl: './header.html',
  styleUrl: './header.sass',
})
export class Header {
  readonly menuToggle = output<void>();
  protected readonly ui = inject(UiFade);

  protected readonly titleSubText = 'Consume the borgor';
  /** Whatever domain this copy of the site is served from. */
  protected readonly host = inject(DOCUMENT).location?.hostname || 'burger.andrewchander.com';
}
