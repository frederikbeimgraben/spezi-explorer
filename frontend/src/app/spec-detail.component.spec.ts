import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import { provideUiKit } from '@stupa-makers/ui-kit';
import { DEMO_COMMIT, demoPlace, showDemo } from '../testing/demo';
import { ExplorerComponent } from './explorer.component';
import { I18n } from './i18n';
import { SpecDetailComponent, splitDiagram } from './spec-detail.component';

async function show(id: string, lang: 'de' | 'en' = 'de'): Promise<void> {
  await render(SpecDetailComponent, {
    inputs: { id },
    providers: [provideRouter([]), provideUiKit(), { provide: ExplorerComponent, useValue: { split: signal(true) } }],
    configureTestBed: () => {
      TestBed.inject(I18n).lang.set(lang);
      showDemo(demoPlace('specs', id));
    },
  });
}

describe('SpecDetailComponent', () => {
  it('specDiagram: the page of a structure spec draws its Mermaid block in place of the code (spec 000096)', () => {
    const body = 'Text.\n\n## Diagram\n\n```mermaid\nstateDiagram-v2\n  [*] --> a\n```\n\n## Elements\n';
    expect(splitDiagram(body, true)).toEqual({ before: 'Text.\n\n## Diagram\n\n', after: '\n## Elements\n' });
    expect(splitDiagram(body, false)).toEqual({ before: body, after: null });
    expect(splitDiagram('No block.', true)).toEqual({ before: 'No block.', after: null });
  });

  it('protocolHead: shows version, media type and the schema table (spec 000102, 000103)', async () => {
    await show('000010');
    for (const text of ['Protocol', 'v2', 'application/json', 'token', 'The token.']) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }
  });

  it('frontMatter: shows rule ID, title, kind, status, owner and date (spec 000015)', async () => {
    await show('000005');
    expect(screen.getByRole('heading', { name: 'A commit SHA has 7 to 40 hex characters' })).toBeTruthy();
    for (const text of ['000005', 'Funktional', 'Entwurf', 'o', '06.11.2026']) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }
  });

  it('ruleText: the text of the rule stands in its frame (spec 000126)', async () => {
    await show('000004');
    expect(document.querySelector('app-rule-text')?.textContent).toContain('A source must have a ref');
  });

  it('body: renders the body; Reason and Test stay as text (spec 000016)', async () => {
    await show('000004');
    expect(screen.getByText(/^Reason:/)).toBeTruthy();
    expect(screen.getByText(/^Test:/)).toBeTruthy();
  });

  it('badges: a reference in the body is a link to the rule (spec 000117)', async () => {
    await show('000004');
    const hrefs = [...document.querySelectorAll('.mdv a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(`/github.com/o/demo@${DEMO_COMMIT}:000005`);
    expect(hrefs).toContain('/github.com/x/other:000001');
  });

  it('fileLink: opens the spec file at the commit SHA (spec 000017)', async () => {
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    await show('000005', 'en');
    screen.getByRole('button', { name: 'Open the file on the forge' }).click();
    expect(open).toHaveBeenCalledWith(
      `https://github.com/o/demo/blob/${DEMO_COMMIT}/specs/requirements/functional/sources/refs/000005_commit-sha.md`,
      '_blank',
      'noopener',
    );
    open.mockRestore();
  });

  it('notImplemented: implementation null shows Nicht umgesetzt (spec 000023)', async () => {
    await show('000005');
    expect(screen.getByText('Nicht umgesetzt')).toBeTruthy();
  });

  it('missingPath: a path that does not exist shows fehlt (spec 000022)', async () => {
    await show('000004');
    expect(screen.getByText('fehlt')).toBeTruthy();
  });

  it('formatError: shows each violation (spec 000014)', async () => {
    await show('000008');
    expect(screen.getAllByText('Fehler').length).toBeGreaterThan(0);
    expect(screen.getByText('no front matter')).toBeTruthy();
  });

  it('structures: lists the structure elements below its implementation (spec 000099)', async () => {
    await show('000004');
    expect(screen.getByText('Project')).toBeTruthy();
    expect(screen.queryByText('Spec')).toBeNull();
  });
});
