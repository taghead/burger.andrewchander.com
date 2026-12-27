import { DOCUMENT } from '@angular/common';
import { Component, Injector, computed, effect, inject, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Icon } from '../icon/icon';
import { reloadOnceForStaleChunk } from '../stale-deploy';
import { SupabaseService } from '../supabase.service';

@Component({
  selector: 'app-header',
  imports: [MatToolbarModule, MatButtonModule, Icon],
  templateUrl: './header.html',
  styleUrl: './header.sass',
})
export class Header {
  private readonly injector = inject(Injector);
  protected readonly supabase = inject(SupabaseService);

  readonly menuToggle = output<void>();

  protected readonly titleSubText = 'Consume the borgor';
  /** Whatever domain this copy of the site is served from. */
  protected readonly host = inject(DOCUMENT).location?.hostname || 'burger.andrewchander.com';

  protected readonly opening = signal(false);
  /** Shown when the sign-in code couldn't be downloaded (e.g. offline). */
  protected readonly loadError = signal(false);
  protected readonly authLabel = computed(() => {
    if (this.supabase.recoveringPassword()) return 'Set new password';
    return this.supabase.signedIn() ? 'Logout' : 'Login';
  });

  constructor() {
    // Arriving from a password-reset email: ask for the new password straight away.
    effect(() => {
      if (this.supabase.recoveringPassword()) {
        void this.openLogin();
      }
    });
  }

  private async openLogin(): Promise<void> {
    if (this.opening()) return;
    this.opening.set(true);
    this.loadError.set(false);
    try {
      const { openLoginDialog } = await import('../login-dialog/open-login-dialog');
      openLoginDialog(this.injector);
    } catch (err) {
      if (reloadOnceForStaleChunk(err)) return;
      console.error('Could not load the sign-in dialog', err);
      this.loadError.set(true);
    } finally {
      this.opening.set(false);
    }
  }

  protected async onAuthClick(): Promise<void> {
    if (this.supabase.signedIn() && !this.supabase.recoveringPassword()) {
      await this.supabase.signOut();
    } else {
      await this.openLogin();
    }
  }
}
