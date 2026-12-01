import { signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import { provideUiKit } from '@stupa-makers/ui-kit';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { SourceService } from './source/source.service';

async function show(slug: string | null, state: string): Promise<void> {
  const meta = document.createElement('meta');
  meta.name = 'github-app-slug';
  meta.content = slug ?? 'GITHUB_APP_SLUG';
  document.head.replaceChildren(meta);
  await render(CurrentVersionComponent, {
    providers: [
      provideRouter([]),
      provideUiKit(),
      { provide: DOCUMENT, useValue: document },
      {
        provide: DataService,
        useValue: { failure: signal({ state }), snapshot: signal(null), place: signal(null) },
      },
      { provide: SourceService, useValue: { specExists: () => Promise.resolve(true) } },
    ],
  });
}

describe('current', () => {
  it('installLink: no access links to the installation of the GitHub App (spec 000125)', async () => {
    await show('spezi-explorer', 'no-access');
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      'https://github.com/apps/spezi-explorer/installations/new',
    );
  });

  it('noLink: without the slug, or for a different failure, there is no link (spec 000125)', async () => {
    await show(null, 'no-access');
    expect(screen.queryByRole('link')).toBeNull();
  });
});
