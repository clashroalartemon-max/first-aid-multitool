# Deployment and quality audit notes

## Accessibility and performance

The `Accessibility and performance audit` workflow scans the initial Russian view of 19 public HTML routes at two widths (38 total) with axe-core, including WCAG 2.2 AA rules supported by the installed version. Its artifact records unresolved manual-review targets, navigation timing, encoded resource size, CLS, and measured LCP (null if not observed). Critical or serious axe violations and measured budget overruns fail the job. Moderate, minor and incomplete results require triage. This is neither a manual WCAG conformance claim nor a field performance measurement.

These browser-lab metrics are regression signals, not substitutes for field Core Web Vitals measured from real users.

## Classroom workflow

The teacher journal and live lesson controls run locally in the browser. Assignment files and learner reports are exchanged as JSON files; there is no separate classroom server, account registration or cross-device cloud synchronization.
