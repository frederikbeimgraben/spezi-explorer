/** What every check of one spec can read. A port of `context.py` of the kit. */
import type { GitView } from './api';
import { Project, Spec, shownPath, type Status } from './project';

export interface Context {
  readonly project: Project;
  /** The specs of the project by number. */
  readonly local: ReadonlyMap<string, Spec>;
  /** The status of each rule of the copies by short form (kit rule 000049). */
  readonly foreign: ReadonlyMap<string, Status | null>;
  readonly git: GitView;
}

/** The path of a spec from the root of the project, as it stands in an error. */
export function where(spec: Spec): string {
  return shownPath(spec.path);
}
