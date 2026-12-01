import { provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { UrlSerializer, provideRouter, withComponentInputBinding } from '@angular/router';
import { UI_KIT_AVATAR_SOURCE } from '@stupa-makers/ui-kit';
import { provideFramework, provideRouteMotion } from '@stupa-makers/ui-kit/shell';
import { App } from './app/app';
import { GITHUB_AVATARS } from './app/avatar';
import { explorerConfig } from './app/config';
import { PlaceUrlSerializer, routes } from './app/routes';

bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), provideRouteMotion()),
    { provide: UrlSerializer, useClass: PlaceUrlSerializer },
    { provide: UI_KIT_AVATAR_SOURCE, useValue: GITHUB_AVATARS },
    provideFramework(explorerConfig()),
  ],
}).catch((e: unknown) => console.error(e));
