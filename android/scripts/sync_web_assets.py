#!/usr/bin/env python3
"""Copy current main-branch website into APK assets and apply Android-only UI."""
# Keep all source synchronization reproducible and isolated from the website branch.
from pathlib import Path
import shutil
import sys
import re

repo, project = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
assets = project / "app/src/main/assets/www"
if not (repo / "index.html").is_file():
    raise SystemExit(f"Website root not found: {repo}")
if assets.exists():
    shutil.rmtree(assets)
assets.mkdir(parents=True)
for item in repo.iterdir():
    if item.name in {".git", ".github", "android", "app", "build", "node_modules"}:
        continue
    dest = assets / item.name
    if item.is_dir():
        shutil.copytree(item, dest, ignore=shutil.ignore_patterns(".DS_Store", "Thumbs.db"))
    elif item.is_file():
        shutil.copy2(item, dest)

overlay = project / "overlay"
shutil.copy2(overlay / "android-mobile.css", assets / "android-mobile.css")
shutil.copy2(overlay / "android-mobile.js", assets / "android-mobile.js")
# The app uses a local HTTPS asset origin; PWA service-worker registration is not needed here.
pwa = assets / "js/pwa.js"
if pwa.is_file():
    pwa_source = pwa.read_text(encoding="utf-8-sig")
    pwa_source = pwa_source.replace('"use strict";', '"use strict";' + chr(10) + '  if (location.pathname.startsWith("/assets/www/")) return;', 1)
    pwa.write_text(pwa_source, encoding="utf-8")

pages = sorted(assets.rglob("*.html"))
for page in pages:
    source = page.read_text(encoding="utf-8-sig")
    source = source.replace("connect-src 'self'", "connect-src 'self' https: wss:")
    # Refresh cache keys even when a page already contains an older Android overlay.
    source = re.sub(r'(android-mobile\\.(?:css|js)\\?v=)[^"' + "'" + r'\\s]+', r'\\g<1>4.8.4', source)
    if "android-mobile.css" not in source:
        source = source.replace("</head>", '  <link rel="stylesheet" href="android-mobile.css?v=4.8.4">' + chr(10) + "</head>", 1)
    if "android-mobile.js" not in source:
        source = source.replace("</body>", '  <script src="android-mobile.js?v=4.8.4" defer></script>' + chr(10) + "</body>", 1)
    page.write_text(source, encoding="utf-8")
print(f"Synced {len(pages)} HTML pages and Android mobile overlay into {assets}")
