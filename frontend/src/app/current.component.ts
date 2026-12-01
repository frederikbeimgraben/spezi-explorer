import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Router } from '@angular/router';
import { ButtonComponent, NoteComponent } from '@stupa-makers/ui-kit';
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
 * The note with the link to the installation of the GitHub App (spec 000125), and the button
 * `Current version`: it shows when the open commit is not the newest commit of the
 * default branch, and opens the same page and object there. It is disabled when the spec ID
 * does not exist at that commit (spec 000120).
 */
@Component({
  selector: 'app-current-version',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NoteComponent, ButtonComponent],
  template: `
    @if (installUrl(); as url) {
      <app-note icon="lock">
        {{ t('noAccess') }}
        <a noteAction [href]="url" target="_blank" rel="noopener">{{ t('installApp') }}</a>
      </app-note>
    }
    @if (head(); as h) {
      <app-note icon="clock">
        {{ t('oldVersion') }}
        <app-button noteAction variant="text" size="sm" [disabled]="!exists()" (click)="open(h)">
          {{ t('currentVersion') }}
        </app-button>
      </app-note>
    }
  `,
})
export class CurrentVersionComponent {
  private readonly data = inject(DataService);
  private readonly source = inject(SourceService);
  private readonly router = inject(Router);
  readonly t = inject(I18n).t;
  readonly exists = signal(true);
  private readonly slug = appSlug(inject(DOCUMENT));

  /** The link to the installation of the GitHub App when it has no access (spec 000125). */
  readonly installUrl = computed(() =>
    this.slug !== null && this.data.failure()?.state === 'no-access'
      ? `https://github.com/apps/${this.slug}/installations/new`
      : null,
  );

  /** The newest commit of the default branch when the page shows a different commit. */
  readonly head = computed(() => {
    const s = this.data.snapshot();
    return s && s.commit !== s.head.commit ? s.head.commit : null;
  });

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

  open(head: string): void {
    const place = this.data.place();
    if (place && this.exists()) void this.router.navigate(placeLink(currentPlace(place, head)));
  }
}
