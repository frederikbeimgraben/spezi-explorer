import { ChangeDetectionStrategy, Component, Injectable, computed, effect, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Router } from '@angular/router';
import { NoteComponent, type Action } from '@stupa-makers/ui-kit';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { placeLink, type Place } from './place';
import { appSlug } from './source/login';
import { SourceService } from './source/source.service';

/**
 * The place of the open object at the newest commit of the default branch (spec 000120).
 * An upstream rule keeps its long ID; the item stays with it.
 */
export function currentPlace(place: Place, head: string): Place {
  return { ...place, ref: head };
}

/** The number of a spec of the project in an ID, or null for an upstream rule or no ID. */
export function ownNumber(id: string | null): string | null {
  return id !== null && /^[0-9]{6}$/.test(id) ? id : null;
}

/**
 * The newest commit of the default branch while the page shows an older commit, and the
 * action `Current version` of a detail (spec 000120): it opens the same page and object
 * there, and it is disabled when the spec ID does not exist at that commit.
 */
@Injectable({ providedIn: 'root' })
export class CurrentVersion {
  private readonly data = inject(DataService);
  private readonly source = inject(SourceService);
  private readonly router = inject(Router);
  private readonly t = inject(I18n).t;
  readonly exists = signal(true);

  /** The newest commit of the default branch when the page shows a different commit. */
  readonly head = computed(() => {
    const s = this.data.snapshot();
    return s && s.commit !== s.head.commit ? s.head.commit : null;
  });

  /** The action of the header of a detail, or none on the newest commit. */
  readonly actions = computed<readonly Action[]>(() =>
    this.head() === null
      ? []
      : [
          {
            key: CURRENT_KEY,
            label: this.t('currentVersion'),
            icon: 'history',
            priority: 'head',
            disabled: !this.exists(),
          },
        ],
  );

  constructor() {
    effect(() => {
      const head = this.head();
      const place = this.data.place();
      const number = ownNumber(place?.id ?? null);
      this.exists.set(true);
      if (head === null || place === null || number === null) return;
      void this.source.specExists(place, head, number).then((found) => this.exists.set(found));
    });
  }

  /** Open the same page and object at the newest commit. */
  open(): void {
    const head = this.head();
    const place = this.data.place();
    if (head && place && this.exists()) void this.router.navigate(placeLink(currentPlace(place, head)));
  }
}

/** The key of the action `Current version`. */
export const CURRENT_KEY = 'current';

/** The note with the link to the installation of the GitHub App (spec 000125). */
@Component({
  selector: 'app-current-version',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NoteComponent],
  template: `
    @if (installUrl(); as url) {
      <app-note icon="lock">
        {{ t('noAccess') }}
        <a noteAction [href]="url" target="_blank" rel="noopener">{{ t('installApp') }}</a>
      </app-note>
    }
  `,
})
export class CurrentVersionComponent {
  private readonly data = inject(DataService);
  readonly t = inject(I18n).t;
  private readonly slug = appSlug(inject(DOCUMENT));

  /** The link to the installation of the GitHub App when it has no access (spec 000125). */
  readonly installUrl = computed(() =>
    this.slug !== null && this.data.failure()?.state === 'no-access'
      ? `https://github.com/apps/${this.slug}/installations/new`
      : null,
  );
}
