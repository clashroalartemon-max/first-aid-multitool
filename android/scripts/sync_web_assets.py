#!/usr/bin/env python3
"""Copy selected website revision into APK assets and apply Android-only UI."""
# Keep all source synchronization reproducible and isolated from the website branch.
from pathlib import Path
import shutil
import sys
import re

repo, project = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()

# Keep Android asset cache-busting aligned with the Gradle release version.
gradle_file = project / "app/build.gradle"
gradle_text = gradle_file.read_text(encoding="utf-8")
version_match = re.search(r"versionName\\s+['\"]([^'\"]+)['\"]", gradle_text)
if not version_match:
    raise SystemExit(f"Could not determine Android versionName from {gradle_file}")
cache_version = version_match.group(1)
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
pages = sorted(assets.rglob("*.html"))
for page in pages:
    source = page.read_text(encoding="utf-8-sig")
    # Do not rewrite signed JS or widen the network policy in the WebView.
    source = re.sub(r'<script src="js/pwa\.js[^"]*"[^>]*></script>', '', source)
    # Refresh cache keys even when a page already contains an older Android overlay.
    source = re.sub(r'(android-mobile\.(?:css|js)\?v=)[^"' + "'" + r'\s]+', r'\g<1>' + cache_version, source)
    if "android-mobile.css" not in source:
        source = source.replace("</head>", f'  <link rel="stylesheet" href="android-mobile.css?v={cache_version}">' + chr(10) + "</head>", 1)
    if "android-mobile.js" not in source:
        source = source.replace("</body>", f'  <script src="android-mobile.js?v={cache_version}" defer></script>' + chr(10) + "</body>", 1)
    page.write_text(source, encoding="utf-8")
print(f"Synced {len(pages)} HTML pages and Android mobile overlay into {assets}")
