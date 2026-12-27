import { Injector } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { LoginDialog } from './login-dialog';

/**
 * Opens the sign-in dialog. Loaded with import() on first use, so the dialog,
 * its form controls and Material's dialog code stay out of the initial bundle.
 */
export function openLoginDialog(injector: Injector): void {
  const dialog = injector.get(MatDialog);
  if (dialog.openDialogs.length > 0) return;
  dialog.open(LoginDialog, {
    injector,
    autoFocus: 'first-tabbable',
    restoreFocus: true,
    ariaModal: true,
  });
}
