/**
 * The login state of the app: the token in `sessionStorage`, the user for the foot of the rail,
 * and the round trip to GitHub (spec 000109, 000111, 000112, 000113, 000114).
 */
import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import type { Fetch } from './forge';
import {
  TokenStore,
  clientId,
  fetchUser,
  finishLogin,
  isRedirect,
  startLogin,
  type LoginDeps,
  type User,
} from './login';

/** The key in `sessionStorage` of the time of the last automatic login. */
export const AUTO_LOGIN_KEY = 'spezi-explorer.auto-login';
/** The time after an automatic login in which the app starts no second one, in milliseconds. */
export const AUTO_LOGIN_PAUSE = 5 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView as Window & typeof globalThis;
  private readonly store = new TokenStore(this.window.sessionStorage, Date.now);
  /** The client ID of the GitHub App, or null when the server has no login. */
  readonly clientId = clientId(this.document);
  /** The token of the user, or null without a login. */
  readonly token = signal<string | null>(this.store.get());
  /** The logged-in user, after `loadUser`. */
  readonly user = signal<User | null>(null);
  readonly fetchFn: Fetch = (input, init) => this.window.fetch(input, init);
  /** The query of the URL that opened the app, before the router changes the URL. */
  private readonly startQuery = new URLSearchParams(this.window.location.search);
  private redirect: Promise<string | null> | null = null;

  private deps(): LoginDeps {
    return {
      storage: this.window.sessionStorage,
      crypto: this.window.crypto,
      fetchFn: this.fetchFn,
      now: Date.now,
      origin: this.window.location.origin,
    };
  }

  /**
   * The token for a request. An expired token is deleted, so the next request without a token
   * starts the login again (spec 000112).
   */
  currentToken(): string | null {
    const token = this.store.get();
    if (token !== this.token()) this.token.set(token);
    return token;
  }

  /** Open the login page of GitHub. After the login, the app opens `target` (spec 000109). */
  async login(target: string = this.window.location.href): Promise<void> {
    if (this.clientId === null) return;
    this.window.location.assign(await startLogin(this.clientId, target, this.deps()));
  }

  /**
   * Finish the login when the URL is the redirect of GitHub.
   *
   * @returns The target URL to open, or null when the URL is no redirect.
   */
  completeRedirect(): Promise<string | null> {
    this.redirect ??= this.finishRedirect();
    return this.redirect;
  }

  /**
   * Start the login because a source needs it (spec 000109). The app starts it at most one time
   * in `AUTO_LOGIN_PAUSE` milliseconds, so that a source that still needs a login after the
   * login shows `Login needed` and does not open the login again and again.
   */
  async autoLogin(): Promise<void> {
    if (this.clientId === null) return;
    const storage = this.window.sessionStorage;
    const last = Number(storage.getItem(AUTO_LOGIN_KEY) ?? '0');
    if (Date.now() - last < AUTO_LOGIN_PAUSE) return;
    storage.setItem(AUTO_LOGIN_KEY, String(Date.now()));
    this.logout();
    await this.login();
  }

  private async finishRedirect(): Promise<string | null> {
    const query = this.startQuery;
    if (!isRedirect(query)) return null;
    const target = await finishLogin(query, this.deps());
    this.token.set(this.store.get());
    return target;
  }

  /** Load the user for the foot of the rail. */
  async loadUser(): Promise<void> {
    const token = this.currentToken();
    this.user.set(token === null ? null : await fetchUser(this.fetchFn, token));
  }

  /** `Log out`: delete the token (spec 000113). */
  logout(): void {
    this.store.clear();
    this.token.set(null);
    this.user.set(null);
  }
}
