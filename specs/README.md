# Specs

The binding rules of this project. The kind folders of `specs/` hold the rules
of the project, `specs/.upstream/` the rules of different repositories and
`specs/.templates/` the templates. The command `spezi install` writes this
file. Do not change it by hand (spec github.com/frederikbeimgraben/spezi:000007).

A new spec starts with
`spezi new <kind> <area>/<topic> <name> "<title>" --scope <path>` (spec github.com/frederikbeimgraben/spezi:000008).

## Tree

```
specs/
  requirements/
    functional/
      issues/      page
      references/  code, paths, specs
      sources/     access, hosts, refs, repositories
      specs/       detail, list
      uml/         links, views
    non-functional/
      accessibility/  conformance, interaction, language, perception, statement
      compatibility/  deploy
      performance/    loading
      privacy/        personal-data
      security/       access, content, login, network
      usability/      layout
  style/
    backend/   python
    frontend/  angular
    shared/    license
  workflow/
    ci/  parity
  .upstream/
    github.com/frederikbeimgraben/spezi/
```

## Index

| ID | Title | Status |
| --- | --- | --- |
| [000116](/specs/requirements/functional/issues/page/000116_issues-page.md) | The page Issues lists the errors and warnings of the check | approved |
| [000019](/specs/requirements/functional/references/code/000019_section-references.md) | The detail lists the code references | approved |
| [000020](/specs/requirements/functional/references/code/000020_line-link.md) | A code reference links to its line | approved |
| [000021](/specs/requirements/functional/references/code/000021_references-page.md) | The page References lists every reference and filters by spec | approved |
| [000071](/specs/requirements/functional/references/code/000071_reference-context.md) | A broken reference shows its lines | approved |
| [000072](/specs/requirements/functional/references/code/000072_reference-search.md) | The search finds rule ID and path of a reference | approved |
| [000022](/specs/requirements/functional/references/paths/000022_implementation-paths.md) | The detail lists the implementation paths | approved |
| [000023](/specs/requirements/functional/references/paths/000023_not-implemented.md) | A spec without implementation shows it | approved |
| [000024](/specs/requirements/functional/references/paths/000024_tests.md) | The detail lists the tests | approved |
| [000025](/specs/requirements/functional/references/paths/000025_scope-paths.md) | The detail lists the scope paths | approved |
| [000026](/specs/requirements/functional/references/specs/000026_spec-mentions.md) | The detail lists the specs that name each other | approved |
| [000104](/specs/requirements/functional/references/specs/000104_protocol-links.md) | The detail lists the protocols of a rule and the rules of a protocol | approved |
| [000105](/specs/requirements/functional/references/specs/000105_other-repository.md) | A reference to a different repository opens that repository | approved |
| [000109](/specs/requirements/functional/sources/access/000109_login-when-needed.md) | The login comes only when the source needs it | approved |
| [000108](/specs/requirements/functional/sources/hosts/000108_forges.md) | The explorer reads GitHub, GitLab and Codeberg | approved |
| [000004](/specs/requirements/functional/sources/refs/000004_ref-kinds.md) | A source is a repository and a ref | approved |
| [000005](/specs/requirements/functional/sources/refs/000005_commit-sha.md) | A commit SHA has 7 to 40 hex characters | approved |
| [000006](/specs/requirements/functional/sources/refs/000006_resolved-commit.md) | The page shows the commit of the source | approved |
| [000007](/specs/requirements/functional/sources/refs/000007_branch-refresh.md) | A branch resolves again after 60 seconds | approved |
| [000008](/specs/requirements/functional/sources/refs/000008_default-source.md) | A URL without a source opens the start page | approved |
| [000009](/specs/requirements/functional/sources/refs/000009_url-holds-view.md) | The URL holds the source, the page and the open object | approved |
| [000120](/specs/requirements/functional/sources/refs/000120_current-state.md) | The button Current version opens the newest commit | approved |
| [000001](/specs/requirements/functional/sources/repositories/000001_org-allow-list.md) | The explorer reads only repositories of STUPA-MAKERS | removed |
| [000002](/specs/requirements/functional/sources/repositories/000002_public-only.md) | Private repositories need the login of the user | approved |
| [000003](/specs/requirements/functional/sources/repositories/000003_repository-picker.md) | The repository picker puts the repositories of the user first | approved |
| [000110](/specs/requirements/functional/sources/repositories/000110_no-spezi-toml.md) | A repository without spezi.toml shows a hint | approved |
| [000015](/specs/requirements/functional/specs/detail/000015_front-matter.md) | The detail shows the front matter | approved |
| [000016](/specs/requirements/functional/specs/detail/000016_body.md) | The detail renders the rule text | approved |
| [000017](/specs/requirements/functional/specs/detail/000017_file-link.md) | The detail links to the spec file | approved |
| [000018](/specs/requirements/functional/specs/detail/000018_replaced-by.md) | A replaced spec links to its successor | approved |
| [000102](/specs/requirements/functional/specs/detail/000102_protocol-head.md) | The detail of a protocol spec shows version and media type | approved |
| [000103](/specs/requirements/functional/specs/detail/000103_protocol-schema.md) | The detail shows the schema as a field table and as raw JSON | approved |
| [000117](/specs/requirements/functional/specs/detail/000117_reference-badges.md) | A reference in the spec text shows as a link badge | approved |
| [000010](/specs/requirements/functional/specs/list/000010_every-spec-file.md) | The list shows every spec file | approved |
| [000011](/specs/requirements/functional/specs/list/000011_tree-groups.md) | The list groups by kind, area and topic | approved |
| [000012](/specs/requirements/functional/specs/list/000012_search.md) | The search finds number, rule ID and title | approved |
| [000013](/specs/requirements/functional/specs/list/000013_filters.md) | The list filters by status and kind | approved |
| [000014](/specs/requirements/functional/specs/list/000014_format-error.md) | A file with a format error stays in the list | approved |
| [000100](/specs/requirements/functional/specs/list/000100_protocol-specs.md) | The list shows the protocol specs | approved |
| [000101](/specs/requirements/functional/specs/list/000101_protocol-format-errors.md) | A protocol spec shows its format errors | approved |
| [000115](/specs/requirements/functional/specs/list/000115_upstream-rules.md) | The list shows the upstream rules with their origin | approved |
| [000098](/specs/requirements/functional/uml/links/000098_uml-element-detail.md) | An element opens a detail with its path and its specs | approved |
| [000099](/specs/requirements/functional/uml/links/000099_spec-uml-elements.md) | The detail of a spec lists its structure elements | approved |
| [000095](/specs/requirements/functional/uml/views/000095_uml-page.md) | The page Structures shows the structure specs | approved |
| [000096](/specs/requirements/functional/uml/views/000096_uml-drawing.md) | A structure spec is drawn from its Mermaid block | approved |
| [000097](/specs/requirements/functional/uml/views/000097_uml-text-alternative.md) | Each structure has a list with the same content | approved |
| [000073](/specs/requirements/non-functional/accessibility/conformance/000073_wcag-22-aa.md) | Every view meets WCAG 2.2 level AA | approved |
| [000074](/specs/requirements/non-functional/accessibility/conformance/000074_axe-every-route.md) | Every route passes an axe check in both themes | approved |
| [000075](/specs/requirements/non-functional/accessibility/conformance/000075_template-lint.md) | The template lint has the accessibility rules | approved |
| [000076](/specs/requirements/non-functional/accessibility/conformance/000076_axe-unit-per-component.md) | Every component has a jest-axe test | approved |
| [000084](/specs/requirements/non-functional/accessibility/interaction/000084_focus-ring.md) | The focus ring is 2 px and has a contrast of 3:1 | approved |
| [000085](/specs/requirements/non-functional/accessibility/interaction/000085_focus-not-hidden.md) | Sticky bars do not hide the focus | approved |
| [000086](/specs/requirements/non-functional/accessibility/interaction/000086_skip-link.md) | A skip link goes to the main content | approved |
| [000087](/specs/requirements/non-functional/accessibility/interaction/000087_page-title.md) | Each page has its own title | approved |
| [000088](/specs/requirements/non-functional/accessibility/interaction/000088_focus-after-navigation.md) | Focus goes to the heading after navigation | approved |
| [000089](/specs/requirements/non-functional/accessibility/interaction/000089_dialog-focus.md) | A dialog keeps the focus inside | approved |
| [000090](/specs/requirements/non-functional/accessibility/interaction/000090_target-size.md) | A target is at least 24 by 24 px | approved |
| [000091](/specs/requirements/non-functional/accessibility/interaction/000091_status-announced.md) | A status message is announced | approved |
| [000092](/specs/requirements/non-functional/accessibility/interaction/000092_landmarks-headings.md) | Each page has landmarks and one h1 per pane | approved |
| [000039](/specs/requirements/non-functional/accessibility/language/000039_de-en.md) | The UI is German and English | approved |
| [000093](/specs/requirements/non-functional/accessibility/language/000093_page-language.md) | The page language follows the UI language | approved |
| [000094](/specs/requirements/non-functional/accessibility/language/000094_content-language.md) | Spec text has its own lang | approved |
| [000079](/specs/requirements/non-functional/accessibility/perception/000079_text-contrast.md) | Text has a contrast of 4.5:1 | approved |
| [000080](/specs/requirements/non-functional/accessibility/perception/000080_non-text-contrast.md) | Control edges and icons have a contrast of 3:1 | approved |
| [000081](/specs/requirements/non-functional/accessibility/perception/000081_colour-not-alone.md) | Colour is not the only sign of a state | approved |
| [000082](/specs/requirements/non-functional/accessibility/perception/000082_reflow-320.md) | Every view works at a width of 320 px | approved |
| [000083](/specs/requirements/non-functional/accessibility/perception/000083_text-spacing.md) | User text spacing does not cut text | approved |
| [000077](/specs/requirements/non-functional/accessibility/statement/000077_statement-link.md) | Every page links to the accessibility statement | removed |
| [000078](/specs/requirements/non-functional/accessibility/statement/000078_barrier-report.md) | Every page links to the barrier report | removed |
| [000035](/specs/requirements/non-functional/compatibility/deploy/000035_host-name.md) | The explorer runs at specs.workflow.reutlingen.university | removed |
| [000036](/specs/requirements/non-functional/compatibility/deploy/000036_one-container.md) | The explorer is one container | approved |
| [000032](/specs/requirements/non-functional/performance/loading/000032_tarball-index.md) | One commit is loaded once | approved |
| [000033](/specs/requirements/non-functional/performance/loading/000033_cache-limit.md) | The cache keeps private data only in memory | approved |
| [000034](/specs/requirements/non-functional/performance/loading/000034_size-limits.md) | Large trees and files are refused | approved |
| [000040](/specs/requirements/non-functional/privacy/personal-data/000040_no-third-party.md) | The browser loads only from the forges | approved |
| [000027](/specs/requirements/non-functional/security/access/000027_read-only.md) | The server only reads, except the token exchange | approved |
| [000028](/specs/requirements/non-functional/security/access/000028_no-own-login.md) | The server keeps no session | approved |
| [000031](/specs/requirements/non-functional/security/content/000031_no-raw-html.md) | Spec Markdown renders without raw HTML | approved |
| [000119](/specs/requirements/non-functional/security/content/000119_csp.md) | The page has a strict Content-Security-Policy | approved |
| [000111](/specs/requirements/non-functional/security/login/000111_github-app.md) | The login is a GitHub App that only reads | approved |
| [000112](/specs/requirements/non-functional/security/login/000112_token-expiry.md) | A user token expires after 8 hours | approved |
| [000113](/specs/requirements/non-functional/security/login/000113_session-storage.md) | The user token stays in sessionStorage | approved |
| [000114](/specs/requirements/non-functional/security/login/000114_token-exchange.md) | The server only adds the secret to the token exchange | approved |
| [000029](/specs/requirements/non-functional/security/network/000029_github-hosts.md) | The server calls only the token endpoint of GitHub | approved |
| [000030](/specs/requirements/non-functional/security/network/000030_token-server-only.md) | The client secret stays on the server | approved |
| [000037](/specs/requirements/non-functional/usability/layout/000037_list-detail.md) | The pages Specs and References use list and detail | approved |
| [000038](/specs/requirements/non-functional/usability/layout/000038_system-theme.md) | The theme follows the system | approved |
| [000043](/specs/style/backend/python/000043_fastapi.md) | The server is Python with FastAPI | approved |
| [000041](/specs/style/frontend/angular/000041_ui-kit-only.md) | Pages are built from ui-kit components | approved |
| [000042](/specs/style/frontend/angular/000042_ui-kit-submodule.md) | The ui-kit is a git submodule | approved |
| [000106](/specs/style/frontend/angular/000106_kit-framework.md) | The frontend frame is the app-shell of the ui-kit | approved |
| [000107](/specs/style/frontend/angular/000107_no-own-styles.md) | The frontend has no styles of its own | approved |
| [000121](/specs/style/frontend/angular/000121_shared-parts.md) | A view uses the shared parts of the ui-kit as the kit intends | approved |
| [000044](/specs/style/shared/license/000044_gpl.md) | The repository is GPL-3.0-or-later | approved |
| [000118](/specs/workflow/ci/parity/000118_parser-parity.md) | The CI compares the parser with spezi | approved |

## Upstream

The rules of different repositories that apply to this project (spec github.com/frederikbeimgraben/spezi:000049).

| ID | Title | Status |
| --- | --- | --- |
| [github.com/frederikbeimgraben/spezi:000045](/specs/.upstream/github.com/frederikbeimgraben/spezi/agents/work/approval/000045_one-spec-per-question.md) | An agent asks for the approval of one spec in one question | approved |
| [github.com/frederikbeimgraben/spezi:000046](/specs/.upstream/github.com/frederikbeimgraben/spezi/agents/work/approval/000046_show-the-whole-spec.md) | An agent shows the whole spec for its approval | approved |
| [github.com/frederikbeimgraben/spezi:000043](/specs/.upstream/github.com/frederikbeimgraben/spezi/agents/work/questions/000043_ask-each-detail.md) | An agent asks the user about each open detail | approved |
| [github.com/frederikbeimgraben/spezi:000044](/specs/.upstream/github.com/frederikbeimgraben/spezi/agents/work/questions/000044_follow-the-spec.md) | To follow a spec is not an assumption | approved |
| [github.com/frederikbeimgraben/spezi:000345](/specs/.upstream/github.com/frederikbeimgraben/spezi/agents/work/questions/000345_one-detail-per-question.md) | An agent asks about one detail in one question | approved |
| [github.com/frederikbeimgraben/spezi:000018](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000018_only-the-rule.md) | A spec contains only the rule | approved |
| [github.com/frederikbeimgraben/spezi:000019](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000019_one-thing.md) | One rule controls one thing | approved |
| [github.com/frederikbeimgraben/spezi:000020](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000020_examinable.md) | A rule can be examined | approved |
| [github.com/frederikbeimgraben/spezi:000021](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000021_must-and-must-not.md) | The rule text uses must and must not | approved |
| [github.com/frederikbeimgraben/spezi:000022](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000022_reason.md) | A rule gives its reason | approved |
| [github.com/frederikbeimgraben/spezi:000023](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000023_test.md) | A rule names its test | approved |
| [github.com/frederikbeimgraben/spezi:000024](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000024_current-rule.md) | A spec states the current rule | approved |
| [github.com/frederikbeimgraben/spezi:000025](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000025_ste.md) | A spec is written in ASD-STE100 | approved |
| [github.com/frederikbeimgraben/spezi:000026](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000026_product-terms.md) | Product terms stay as the product shows them | approved |
| [github.com/frederikbeimgraben/spezi:000097](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000097_present-tense-facts.md) | A fact in a rule is in the present tense | approved |
| [github.com/frederikbeimgraben/spezi:000098](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000098_short-keeps-reason.md) | A shorter version of a rule keeps the cause | approved |
| [github.com/frederikbeimgraben/spezi:000099](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000099_unit-tests-key.md) | The unit tests of a rule are in tests | approved |
| [github.com/frederikbeimgraben/spezi:000100](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000100_dates.md) | A spec shows a date only when the rule depends on it | approved |
| [github.com/frederikbeimgraben/spezi:000101](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000101_no-tickets.md) | A spec does not refer to tickets, pull requests or threads | approved |
| [github.com/frederikbeimgraben/spezi:000102](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000102_english.md) | A spec is in English | approved |
| [github.com/frederikbeimgraben/spezi:000103](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000103_instruction-length.md) | An instruction has at most 20 words | approved |
| [github.com/frederikbeimgraben/spezi:000104](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000104_description-length.md) | A description has at most 25 words | approved |
| [github.com/frederikbeimgraben/spezi:000105](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000105_active-voice.md) | A spec uses the active voice | approved |
| [github.com/frederikbeimgraben/spezi:000106](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000106_one-instruction.md) | One sentence holds one instruction | approved |
| [github.com/frederikbeimgraben/spezi:000107](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000107_one-word.md) | A spec uses one word for one thing | approved |
| [github.com/frederikbeimgraben/spezi:000108](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000108_no-ing.md) | A spec uses no -ing form as a noun or an adjective | approved |
| [github.com/frederikbeimgraben/spezi:000346](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/content/000346_measurable-words.md) | A rule gives a value for a quality word | approved |
| [github.com/frederikbeimgraben/spezi:000042](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/decisions/000042_whole-decision.md) | A decision spec has fixed sections | approved |
| [github.com/frederikbeimgraben/spezi:000109](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/decisions/000109_one-decision.md) | A decision spec records one decision | approved |
| [github.com/frederikbeimgraben/spezi:000008](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000008_copy-the-template.md) | A new spec starts as a copy of the template | approved |
| [github.com/frederikbeimgraben/spezi:000009](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000009_front-matter.md) | A spec starts with a YAML front matter | approved |
| [github.com/frederikbeimgraben/spezi:000010](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000010_status.md) | The status shows the approval | approved |
| [github.com/frederikbeimgraben/spezi:000011](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000011_one-rule-per-file.md) | One file holds one rule | approved |
| [github.com/frederikbeimgraben/spezi:000012](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000012_rule-id.md) | The rule ID has kind, path and number | approved |
| [github.com/frederikbeimgraben/spezi:000013](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000013_unique-number.md) | The number is the identity of a rule | approved |
| [github.com/frederikbeimgraben/spezi:000014](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000014_moved-rule.md) | A moved rule keeps its number | approved |
| [github.com/frederikbeimgraben/spezi:000015](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000015_labels.md) | Labels in a rule are fixed | approved |
| [github.com/frederikbeimgraben/spezi:000016](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000016_file-name.md) | The file name is number and name | approved |
| [github.com/frederikbeimgraben/spezi:000017](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000017_spec-reference.md) | Code refers to a rule with (spec <number>) | approved |
| [github.com/frederikbeimgraben/spezi:000110](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000110_copy-with-new.md) | spezi new makes the copy of the template | approved |
| [github.com/frederikbeimgraben/spezi:000111](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000111_front-matter-block.md) | A spec starts with a front matter block | approved |
| [github.com/frederikbeimgraben/spezi:000112](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000112_valid-yaml.md) | The front matter is valid YAML | approved |
| [github.com/frederikbeimgraben/spezi:000113](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000113_no-other-keys.md) | The front matter has no other keys | approved |
| [github.com/frederikbeimgraben/spezi:000114](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000114_paths-exist.md) | Each path of the front matter exists | approved |
| [github.com/frederikbeimgraben/spezi:000115](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000115_no-body-metadata.md) | The body holds no metadata | approved |
| [github.com/frederikbeimgraben/spezi:000116](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000116_approval-in-words.md) | An agent sets approved only after the approval in words | approved |
| [github.com/frederikbeimgraben/spezi:000117](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000117_replaced-is-named.md) | A replaced rule is in replaces of a rule in force | approved |
| [github.com/frederikbeimgraben/spezi:000118](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000118_replaced-by-list.md) | replaced_by lists each rule that replaces the rule | approved |
| [github.com/frederikbeimgraben/spezi:000119](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000119_body-order.md) | The body has the title, the rule text and the labels | approved |
| [github.com/frederikbeimgraben/spezi:000120](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000120_no-other-headings.md) | A spec uses no other headings | approved |
| [github.com/frederikbeimgraben/spezi:000121](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000121_id-from-path.md) | The file does not hold the rule ID | approved |
| [github.com/frederikbeimgraben/spezi:000122](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000122_next-number.md) | A new rule gets the highest number plus one | approved |
| [github.com/frederikbeimgraben/spezi:000123](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000123_renumber-on-conflict.md) | The later pull request gives its specs new numbers | approved |
| [github.com/frederikbeimgraben/spezi:000124](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000124_never-reuse.md) | A number is never used again | approved |
| [github.com/frederikbeimgraben/spezi:000126](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000126_label-paragraph.md) | A label starts its own paragraph | approved |
| [github.com/frederikbeimgraben/spezi:000127](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000127_labels-last.md) | The labels come after the rule text and the sections | approved |
| [github.com/frederikbeimgraben/spezi:000128](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000128_reference-list.md) | One reference can hold a list of rules | approved |
| [github.com/frederikbeimgraben/spezi:000129](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000129_no-range.md) | A reference holds no range of numbers | approved |
| [github.com/frederikbeimgraben/spezi:000130](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000130_no-bare-number.md) | A Markdown file has no rule number outside a reference | approved |
| [github.com/frederikbeimgraben/spezi:000199](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000199_new-key-same-pr.md) | A new key of the front matter changes the model in the same pull request | approved |
| [github.com/frederikbeimgraben/spezi:000200](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000200_no-way-back.md) | A replaced or removed spec stays out of force | approved |
| [github.com/frederikbeimgraben/spezi:000201](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/format/000201_comeback-new-spec.md) | A rule that comes back gets a new spec | approved |
| [github.com/frederikbeimgraben/spezi:000004](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000004_tree.md) | The tree sorts by kind, then by area and topic | approved |
| [github.com/frederikbeimgraben/spezi:000005](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000005_folder-names.md) | Folder names are lower case kebab case | approved |
| [github.com/frederikbeimgraben/spezi:000006](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000006_one-place.md) | A rule is written in one place | approved |
| [github.com/frederikbeimgraben/spezi:000007](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000007_index.md) | The index lists every rule | approved |
| [github.com/frederikbeimgraben/spezi:000051](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000051_project-rules-only.md) | specs/ holds the rules of the project and the files of the kit | approved |
| [github.com/frederikbeimgraben/spezi:000131](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000131_kind-order.md) | A rule goes to the first kind that applies | approved |
| [github.com/frederikbeimgraben/spezi:000132](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000132_area-topic.md) | Below the kind folder are the area and the topic | approved |
| [github.com/frederikbeimgraben/spezi:000133](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000133_topic-folder.md) | A rule is in the topic folder that it controls | approved |
| [github.com/frederikbeimgraben/spezi:000134](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000134_owning-area.md) | A rule for two areas is in the area that owns the code | approved |
| [github.com/frederikbeimgraben/spezi:000135](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000135_index-copies.md) | The index lists the rules of the copies | approved |
| [github.com/frederikbeimgraben/spezi:000136](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000136_index-not-by-hand.md) | Nobody changes the index by hand | approved |
| [github.com/frederikbeimgraben/spezi:000137](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/layout/000137_index-in-pr.md) | A pull request with a new rule updates the index | approved |
| [github.com/frederikbeimgraben/spezi:000027](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000027_whole-format.md) | A protocol spec has fixed sections | approved |
| [github.com/frederikbeimgraben/spezi:000028](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000028_schema-file.md) | A JSON format has a JSON Schema file beside its spec | approved |
| [github.com/frederikbeimgraben/spezi:000029](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000029_checked-example.md) | A protocol has a complete example | approved |
| [github.com/frederikbeimgraben/spezi:000030](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000030_breaking-change.md) | A change that breaks a format is a new protocol spec | approved |
| [github.com/frederikbeimgraben/spezi:000031](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000031_code-against-schema.md) | A test checks the output of the code against the schema | approved |
| [github.com/frederikbeimgraben/spezi:000032](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000032_protocols-key.md) | A rule names the formats that it uses | approved |
| [github.com/frederikbeimgraben/spezi:000138](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000138_one-format.md) | A protocol spec describes one format | approved |
| [github.com/frederikbeimgraben/spezi:000139](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000139_format-in-one-spec.md) | One format is in one protocol spec | approved |
| [github.com/frederikbeimgraben/spezi:000140](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000140_schema-dialect.md) | A schema uses JSON Schema 2020-12 | approved |
| [github.com/frederikbeimgraben/spezi:000141](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000141_schema-by-hand.md) | A person writes the schema file | approved |
| [github.com/frederikbeimgraben/spezi:000142](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000142_no-schema-for-other.md) | A format that is not JSON has no schema file | approved |
| [github.com/frederikbeimgraben/spezi:000143](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000143_schema-table.md) | A format that is not JSON has a table in Schema | approved |
| [github.com/frederikbeimgraben/spezi:000144](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000144_json-is-schema.md) | Each JSON file below protocols is a schema file | approved |
| [github.com/frederikbeimgraben/spezi:000145](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000145_example-matches-schema.md) | A JSON example matches its schema | approved |
| [github.com/frederikbeimgraben/spezi:000146](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000146_version-number.md) | The version of a format is a whole number from 1 | approved |
| [github.com/frederikbeimgraben/spezi:000147](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000147_compatible-in-place.md) | A compatible change keeps the spec and its version | approved |
| [github.com/frederikbeimgraben/spezi:000148](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000148_old-format-replaced.md) | The old format is replaced when the product drops it | approved |
| [github.com/frederikbeimgraben/spezi:000149](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000149_compatible-changes.md) | Only two changes of a format are compatible | approved |
| [github.com/frederikbeimgraben/spezi:000150](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000150_test-makes-format.md) | The test makes the format with the code | approved |
| [github.com/frederikbeimgraben/spezi:000151](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000151_test-reads-fixture.md) | The test of a read format validates its fixture | approved |
| [github.com/frederikbeimgraben/spezi:000152](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000152_no-empty-protocols.md) | A spec without a format has no key protocols | approved |
| [github.com/frederikbeimgraben/spezi:000153](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/protocols/000153_protocols-in-force.md) | Each entry of protocols is in force | approved |
| [github.com/frederikbeimgraben/spezi:000047](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000047_foreign-reference.md) | A reference to a rule of a different repository names the repository | approved |
| [github.com/frederikbeimgraben/spezi:000048](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000048_upstream-copy.md) | The rules of a different repository are an unchanged copy | approved |
| [github.com/frederikbeimgraben/spezi:000049](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000049_upstream-applies.md) | Each rule of a different repository applies unless a project rule replaces it | approved |
| [github.com/frederikbeimgraben/spezi:000050](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000050_no-contradiction.md) | A rule of the project does not contradict a rule of a different repository | approved |
| [github.com/frederikbeimgraben/spezi:000082](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000082_lock-file.md) | spezi.lock holds the commit and the hash of each copy | approved |
| [github.com/frederikbeimgraben/spezi:000092](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000092_transitive-copy.md) | A copy brings the upstreams of its repository | approved |
| [github.com/frederikbeimgraben/spezi:000154](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000154_same-repo-number.md) | A reference to a rule of the same repository is the number | approved |
| [github.com/frederikbeimgraben/spezi:000155](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000155_short-form.md) | Code, front matter and spec text use the short form | approved |
| [github.com/frederikbeimgraben/spezi:000156](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000156_reference-in-force.md) | A reference names a rule in force | approved |
| [github.com/frederikbeimgraben/spezi:000157](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000157_include-limits.md) | include limits the copy to its folders | approved |
| [github.com/frederikbeimgraben/spezi:000158](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000158_include-folder-form.md) | A folder of include is a path of kebab-case folders | approved |
| [github.com/frederikbeimgraben/spezi:000159](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000159_own-left-out.md) | A copy leaves out the own folders of its repository | approved |
| [github.com/frederikbeimgraben/spezi:000160](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000160_include-wins.md) | include wins over own | approved |
| [github.com/frederikbeimgraben/spezi:000161](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000161_no-hidden-folders.md) | A copy leaves out the hidden folders | approved |
| [github.com/frederikbeimgraben/spezi:000162](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000162_migrated-copy.md) | A copy of an older kit holds the migrated rules | approved |
| [github.com/frederikbeimgraben/spezi:000163](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000163_copy-not-by-hand.md) | Nobody changes a file of a copy by hand | approved |
| [github.com/frederikbeimgraben/spezi:000164](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000164_copy-commands.md) | Only these commands change a copy | approved |
| [github.com/frederikbeimgraben/spezi:000165](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000165_gitattributes-line.md) | gitattributes keeps the line ends of the copies | approved |
| [github.com/frederikbeimgraben/spezi:000166](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000166_install-adds-line.md) | spezi install adds the line to gitattributes | approved |
| [github.com/frederikbeimgraben/spezi:000167](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000167_keep-line.md) | No command removes the line of gitattributes | approved |
| [github.com/frederikbeimgraben/spezi:000168](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000168_replace-upstream-rule.md) | A project rule replaces a rule of a copy that must not apply | approved |
| [github.com/frederikbeimgraben/spezi:000169](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000169_drop-with-decision.md) | A decision spec drops a rule of a copy | approved |
| [github.com/frederikbeimgraben/spezi:000170](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000170_no-reference-to-replaced.md) | A reference does not point to a replaced rule | approved |
| [github.com/frederikbeimgraben/spezi:000171](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000171_report-contradiction.md) | An agent reports a contradiction to the owner | approved |
| [github.com/frederikbeimgraben/spezi:000172](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000172_ref-form.md) | ref names a tag, a branch or a commit | approved |
| [github.com/frederikbeimgraben/spezi:000173](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000173_lock-writers.md) | Only six commands write spezi.lock | approved |
| [github.com/frederikbeimgraben/spezi:000174](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000174_lock-not-by-hand.md) | Nobody changes spezi.lock by hand | approved |
| [github.com/frederikbeimgraben/spezi:000175](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000175_lock-check.md) | spezi check finds a lock that does not agree | approved |
| [github.com/frederikbeimgraben/spezi:000176](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000176_transitive-cases.md) | Each repository of transitive gets a copy or a skip | approved |
| [github.com/frederikbeimgraben/spezi:000177](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000177_direct-copy-lock.md) | The copy of a direct upstream holds its spezi.lock | approved |
| [github.com/frederikbeimgraben/spezi:000178](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000178_transitive-no-lock.md) | The copy of a transitive upstream holds no spezi.lock | approved |
| [github.com/frederikbeimgraben/spezi:000179](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000179_include-union.md) | One commit of a transitive upstream gives the union of include | approved |
| [github.com/frederikbeimgraben/spezi:000180](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000180_commit-conflict.md) | Two commits of a transitive upstream are an error | approved |
| [github.com/frederikbeimgraben/spezi:000181](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000181_direct-table-wins.md) | A direct table removes the conflict of two commits | approved |
| [github.com/frederikbeimgraben/spezi:000182](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000182_transitive-same-rules.md) | A copy of a transitive upstream follows the copy rules | approved |
| [github.com/frederikbeimgraben/spezi:000183](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/references/000183_transitive-commands.md) | Only init, add and update change transitive | approved |
| [github.com/frederikbeimgraben/spezi:000033](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000033_whole-structure.md) | A structure spec has fixed sections | approved |
| [github.com/frederikbeimgraben/spezi:000034](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000034_mermaid-diagram.md) | The diagram is one Mermaid block of a fixed type | approved |
| [github.com/frederikbeimgraben/spezi:000035](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000035_elements-table.md) | Each element of the diagram has a row in the element table | approved |
| [github.com/frederikbeimgraben/spezi:000036](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000036_element-path.md) | An element names the code that holds it | approved |
| [github.com/frederikbeimgraben/spezi:000037](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000037_diagram-size.md) | A diagram has at most 25 elements | approved |
| [github.com/frederikbeimgraben/spezi:000038](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000038_diagram-follows-code.md) | A change of the structure changes the diagram | approved |
| [github.com/frederikbeimgraben/spezi:000039](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000039_structures-key.md) | A rule names the structures that it uses | approved |
| [github.com/frederikbeimgraben/spezi:000184](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000184_one-structure.md) | A structure spec shows one structure | approved |
| [github.com/frederikbeimgraben/spezi:000185](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000185_structure-in-one-spec.md) | One structure is in one structure spec | approved |
| [github.com/frederikbeimgraben/spezi:000186](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000186_binding-property.md) | A structure spec names the property that binds the code | approved |
| [github.com/frederikbeimgraben/spezi:000187](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000187_diagram-type.md) | The first line of the diagram names its type | approved |
| [github.com/frederikbeimgraben/spezi:000188](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000188_no-styles.md) | The diagram holds no styles | approved |
| [github.com/frederikbeimgraben/spezi:000189](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000189_row-name.md) | A row names one element with its name in the diagram | approved |
| [github.com/frederikbeimgraben/spezi:000190](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000190_row-for-each-element.md) | Each element of the diagram has a row | approved |
| [github.com/frederikbeimgraben/spezi:000191](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000191_meaning-sentence.md) | Meaning tells in one sentence what the element is | approved |
| [github.com/frederikbeimgraben/spezi:000192](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000192_path-exists.md) | The path of an element exists | approved |
| [github.com/frederikbeimgraben/spezi:000193](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000193_path-dash.md) | An element without code has the path - | approved |
| [github.com/frederikbeimgraben/spezi:000194](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000194_paths-in-implementation.md) | A structure spec lists its element paths in implementation | approved |
| [github.com/frederikbeimgraben/spezi:000195](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000195_diagram-shows-code.md) | A diagram shows the code as it is | approved |
| [github.com/frederikbeimgraben/spezi:000196](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000196_planned-structure.md) | A planned structure is a draft without implementation | approved |
| [github.com/frederikbeimgraben/spezi:000197](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000197_no-empty-structures.md) | A spec without a structure has no key structures | approved |
| [github.com/frederikbeimgraben/spezi:000198](/specs/.upstream/github.com/frederikbeimgraben/spezi/conventions/specs/structures/000198_structures-in-force.md) | Each entry of structures is in force | approved |
| [github.com/frederikbeimgraben/spezi:000369](/specs/.upstream/github.com/frederikbeimgraben/spezi/decisions/cli/devshell/000369_no-flake.md) | spezi writes no flake | approved |
| [github.com/frederikbeimgraben/spezi:000041](/specs/.upstream/github.com/frederikbeimgraben/spezi/structures/specs/lifecycle/000041_status-life-cycle.md) | The status of a spec moves from draft to approved, replaced or removed | approved |
| [github.com/frederikbeimgraben/spezi:000040](/specs/.upstream/github.com/frederikbeimgraben/spezi/structures/specs/model/000040_spec-model.md) | A spec has a front matter, a body and links to other specs | approved |
| [github.com/frederikbeimgraben/spezi:000001](/specs/.upstream/github.com/frederikbeimgraben/spezi/workflow/specs/process/000001_precedence.md) | A spec wins over other guidance | approved |
| [github.com/frederikbeimgraben/spezi:000002](/specs/.upstream/github.com/frederikbeimgraben/spezi/workflow/specs/process/000002_spec-first.md) | A change request starts as a spec | approved |
| [github.com/frederikbeimgraben/spezi:000003](/specs/.upstream/github.com/frederikbeimgraben/spezi/workflow/specs/process/000003_change-process.md) | A change goes through a pull request | approved |
| [github.com/frederikbeimgraben/spezi:000202](/specs/.upstream/github.com/frederikbeimgraben/spezi/workflow/specs/process/000202_tell-the-owner.md) | An agent tells the owner when code and a spec do not agree | approved |
