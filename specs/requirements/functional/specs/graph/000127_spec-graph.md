---
id: "000127"
title: The page Graph draws the links between the rules
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/graph.spec.ts:graph.links"
  - "frontend/src/app/graph.spec.ts:graph.filter"
  - "frontend/src/app/pages.spec.ts:pages.graph"
implementation:
  - frontend/src/app/graph.ts
  - frontend/src/app/graph.component.ts
  - frontend/src/app/graph.component.scss
scope:
  - frontend
---

# The page Graph draws the links between the rules

The rail must have the entry `Graph` after `Structures`. The page must draw each rule at the source as a node and each link between two rules as a line, with the graph view of the ui-kit. A link is a reference to a rule in the text of a rule, or an entry of `replaces` or `replaced_by`. A rule of an upstream copy and a rule of a different repository that a link names must be nodes too. Two nodes must have one line at most.

The page must have the layout of the graph page of STUPA-Workflow: the drawing fills the page, and the search and the filters `Kind`, `Status` and `Origin` float above it. The search must keep the rules whose number, ID or title contains the text, and their neighbours. It must ignore case.

The colour and the icon of a node must show the kind of the rule. A rule that is not in force must be grey. A click on a node must show a panel with the title, the ID, the kind and the status of the rule and the button `Open`, which opens the rule on the page `Specs`. On a phone, the panel must be a sheet at the bottom.

Reason: The graph shows at once which rules depend on each other, in the same way as the graph of STUPA-Workflow.

Test: Unit test of the nodes, the lines and the filters, and a test of the page.
