import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { RUNTIME_CONFIG, RuntimeConfig } from './runtime-config';
import { reloadOnceForStaleChunk } from './stale-deploy';

export function buildAppConfig(runtimeConfig: RuntimeConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideZonelessChangeDetection(),
      // A lazy page that fails to load after a redeploy reloads once (see stale-deploy.ts).
      provideRouter(
        routes,
        withNavigationErrorHandler((e) => void reloadOnceForStaleChunk(e.error)),
      ),
      { provide: RUNTIME_CONFIG, useValue: runtimeConfig },
    ],
  };
}
