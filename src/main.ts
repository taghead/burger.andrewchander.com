import { bootstrapApplication } from '@angular/platform-browser';
import { buildAppConfig } from './app/app.config';
import { App } from './app/app';
import { loadRuntimeConfig } from './app/runtime-config';
import { clearStaleChunkFlag } from './app/stale-deploy';

function showStartupError(): void {
  const root = document.querySelector('app-root');
  if (root) {
    root.textContent = 'The burgers failed to load. Please refresh the page.';
    root.classList.add('startup-error');
  }
}

loadRuntimeConfig()
  .then((runtimeConfig) => bootstrapApplication(App, buildAppConfig(runtimeConfig)))
  .then(() => setTimeout(clearStaleChunkFlag, 10_000))
  .catch((err) => {
    console.error(err);
    showStartupError();
  });
