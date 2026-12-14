# Deployment and quality audit notes

## Accessibility and performance

The `Accessibility and performance audit` workflow scans all 16 public HTML routes at desktop and mobile widths with axe-core (WCAG 2.0/2.1 A/AA and best-practice rules). It also records navigation timing, encoded resource size, LCP and CLS where available. The JSON report is uploaded as a GitHub Actions artifact. Critical axe violations fail the workflow; serious, moderate and minor findings are reported for prioritized remediation.

These browser-lab metrics are regression signals, not substitutes for field Core Web Vitals measured from real users.

## Classroom workflow

The teacher journal and live lesson controls run locally in the browser. Assignment files and learner reports are exchanged as JSON files; there is no separate classroom server, account registration or cross-device cloud synchronization.
