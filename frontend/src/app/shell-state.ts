/**
 * The state that the frame config reads. `provideFramework` reads the config before the app has
 * an injector, so these signals live outside the services (spec 000106).
 */
import { signal } from '@angular/core';
import type { PersonRef } from '@stupa-makers/ui-kit';
import type { Place } from './place';
import type { PickerRepo } from './source/repos';

/** The place that the pages show, or null without a repository (spec 000008). */
export const CURRENT = signal<Place | null>(null);

/** The logged-in user for the foot of the rail: the login name and the avatar URL. */
export const PERSON = signal<PersonRef | null>(null);

/** The server offers the login: the page has the client ID of the GitHub App (spec 000111). */
export const LOGIN = signal(false);

/** The action keys of the frame. */
export const LOG_IN = 'login';
export const LOG_OUT = 'logout';

/** The calls of the frame that the app sets once it has an injector. */
export const FRAME_ACTIONS = { logout: (): void => undefined };

/** The repositories of the user for the search of the rail; the app sets it (spec 000003). */
export const SEARCH = { repos: (): Promise<readonly PickerRepo[]> => Promise.resolve([]) };
