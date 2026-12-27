import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { RUNTIME_CONFIG, RuntimeConfig } from './runtime-config';

export function buildAppConfig(runtimeConfig: RuntimeConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideZonelessChangeDetection(),
      { provide: RUNTIME_CONFIG, useValue: runtimeConfig },
    ],
  };
}
