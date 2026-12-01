import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The frame of the text of a rule on the detail of a spec (spec 000126): a line of the
 * border colour around the text, and the text one step larger than the body text. It is one
 * of the two styles of the explorer (spec 000107).
 */
@Component({
  selector: 'app-rule-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
  styleUrl: './rule-text.component.scss',
})
export class RuleTextComponent {}
