import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ButtonComponent,
  InputComponent,
  PageHeaderComponent,
  SectionComponent,
  type ListRow,
  type LoadState,
} from '@stupa-makers/ui-kit';
import { RecordSectionComponent } from '@stupa-makers/ui-kit/screens';
import { I18n } from './i18n';
import { placeFromInput, placeLink } from './place';
import { AuthService } from './source/auth.service';
import { SourceService } from './source/source.service';
import { filterRepos, type PickerRepo } from './source/repos';

/**
 * The start page: a field for a repository and, after the login, the repository picker. It
 * sends no request to a forge before the user selects a repository (spec 000003, 000008).
 */
@Component({
  selector: 'app-start',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ButtonComponent, InputComponent, PageHeaderComponent, SectionComponent, RecordSectionComponent],
  template: `
    <app-page-header [title]="t('startHeading')" [subtitle]="t('startText')" />
    <form (submit)="$event.preventDefault(); open()">
      <app-section [heading]="t('openSection')" [level]="2">
        <app-input
          [label]="t('repoField')"
          [hint]="t('repoFieldHint')"
          [error]="error()"
          [formControl]="field"
        />
        <app-button type="submit">{{ t('openRepo') }}</app-button>
      </app-section>
    </form>
    @if (loggedIn()) {
      <app-record-section [heading]="t('yourRepos')" [level]="2" [rows]="repos()" />
    }
  `,
})
export class StartComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly source = inject(SourceService);
  readonly t = inject(I18n).t;
  readonly field = new FormControl('', { nonNullable: true });
  readonly error = signal('');
  readonly loggedIn = computed(() => this.auth.token() !== null);
  private readonly picker = signal<readonly PickerRepo[] | null>(null);
  /** The text of the field, which filters the picker (spec 000003). */
  private readonly typed = toSignal(this.field.valueChanges, { initialValue: '' });

  /** The repositories of the picker, in the order of spec 000003. */
  readonly repos = computed<LoadState<readonly ListRow[]>>(() => {
    const all = this.picker();
    if (all === null) return { state: 'loading' };
    const list = filterRepos(all, this.typed());
    if (all.length && !list.length) return { state: 'empty', heading: this.t('noMatch'), icon: 'searchOff' };
    return list.length
      ? {
          state: 'ready',
          data: list.map((r) => ({
            id: r.fullName,
            title: r.fullName,
            ...(r.private ? { meta: ['private'] } : {}),
            link: { commands: placeLink({ host: 'github.com', owner: r.fullName.split('/')[0], repo: r.fullName.split('/')[1], ref: null, page: 'specs', id: null, item: null }) },
          })),
        }
      : { state: 'empty', heading: this.t('noRepos'), icon: 'package' };
  });

  constructor() {
    effect(() => {
      if (!this.loggedIn()) return;
      void this.source.pickerRepos().then(
        (r) => this.picker.set(r),
        () => this.picker.set([]),
      );
    });
  }

  /** Open the repository of the field (spec 000008). */
  open(): void {
    const place = placeFromInput(this.field.value);
    this.error.set(place ? '' : this.t('repoInvalid'));
    if (place) void this.router.navigate(placeLink(place));
  }
}
