import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from '@stupa-makers/ui-kit';
import { FrameworkShellComponent } from '@stupa-makers/ui-kit/shell';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { keepLast } from './last-repo';
import { CURRENT, FRAME_ACTIONS, LOGIN, LOG_IN, PERSON, SEARCH } from './shell-state';
import { SourceSheetComponent } from './source.component';
import { AuthService } from './source/auth.service';
import type { PickerRepo } from './source/repos';
import { SourceService } from './source/source.service';

/**
 * The frame of the explorer: the app-shell of the ui-kit with the rail, the view settings and
 * the login at the foot of the rail, and the sheet of the ref (spec 000106).
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FrameworkShellComponent, SourceSheetComponent],
  template: `
    <app-framework-shell (action)="onAction($event)" />
    <app-source-sheet />
  `,
})
export class App {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly source = inject(SourceService);
  private readonly router = inject(Router);
  private readonly data = inject(DataService);

  constructor() {
    // (spec 000038): no stored choice, so the theme follows the system.
    inject(ThemeService).init();
    // (spec 000093): the page language follows the UI language.
    effect(() => {
      document.documentElement.lang = this.i18n.lang();
    });
    effect(() => CURRENT.set(this.data.place()));
    effect(() => {
      const user = this.auth.user();
      PERSON.set(user ? { name: user.login, principalId: user.avatarUrl } : null);
    });
    // (spec 000008): the browser keeps the repository that loaded last.
    effect(() => {
      const catalog = this.data.catalog();
      if (catalog) keepLast(catalog.source);
    });
    // (spec 000003): the search loads the repositories of the user once per login.
    let repos: { token: string | null; list: Promise<readonly PickerRepo[]> } | null = null;
    SEARCH.repos = () => {
      const token = this.auth.currentToken();
      if (repos?.token !== token) repos = { token, list: this.source.pickerRepos() };
      return repos.list;
    };
    LOGIN.set(this.auth.clientId !== null);
    FRAME_ACTIONS.logout = () => this.logout();
    // (spec 000007): a push to the default branch shows without a reload.
    inject(DestroyRef).onDestroy(this.source.startRefresh());
    void this.start();
  }

  /** Finish a login that comes back from GitHub, and load the user (spec 000109). */
  private async start(): Promise<void> {
    try {
      const target = await this.auth.completeRedirect();
      if (target !== null) await this.router.navigateByUrl(new URL(target).pathname, { replaceUrl: true });
    } catch {
      await this.router.navigateByUrl('/', { replaceUrl: true });
    }
    try {
      await this.auth.loadUser();
    } catch {
      this.auth.logout();
    }
  }

  /** `Log out`: the token and the private data in memory go (spec 000113, 000033). */
  private logout(): void {
    this.auth.logout();
    this.source.forget();
    this.data.reload();
  }

  onAction(key: string): void {
    if (key === LOG_IN) void this.auth.login();
  }
}
