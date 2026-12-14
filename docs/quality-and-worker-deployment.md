# Deployment and quality audit notes

## Accessibility and performance

The `Accessibility and performance audit` workflow scans all 16 public HTML routes at desktop and mobile widths with axe-core (WCAG 2.0/2.1 A/AA and best-practice rules). It also records navigation timing, encoded resource size, LCP and CLS where available. The JSON report is uploaded as a GitHub Actions artifact. Critical and serious axe violations fail the workflow; moderate and minor findings are reported for prioritized remediation.

These browser-lab metrics are regression signals, not substitutes for field Core Web Vitals measured from real users. The JSON report also records LayoutShift source selectors and previous/current rectangles to help diagnose CLS.

## Cloudflare classroom Worker

The Worker deployment is deliberately manual. Before running it, add two GitHub Actions repository secrets:

- `CLOUDFLARE_API_TOKEN`: Cloudflare API token with permission to edit/deploy Workers for the target account.
- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID that owns the Worker.

Then open Actions → Deploy classroom Worker → Run workflow, enter `DEPLOY`, and start the run. The workflow runs syntax and protocol tests before deployment. No credentials are committed to the repository.

After deployment, verify `/api/health` on the Worker’s actual `workers.dev` URL and create a room from the live teacher interface. A green GitHub deployment job alone does not prove end-to-end operation in a real browser.
