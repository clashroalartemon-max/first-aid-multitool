#!/usr/bin/env python3
"""Repository-wide static integrity checks for the First Aid Multitool site."""
import json
import posixpath
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []
SKIP_DIRS = {".git", "archive", "dist", "__pycache__"}


def fail(message):
    ERRORS.append(message)


def tracked_files():
    return {
        p.relative_to(ROOT).as_posix()
        for p in ROOT.rglob("*")
        if p.is_file() and not any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts)
    }


class PageParser(HTMLParser):
    def __init__(self, path, known):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.known = known
        self.refs = []
        self.ids = set()
        self.duplicate_ids = set()
        self.has_lang = False
        self.has_viewport = False
        self.csp = ""
        self.inline_handlers = []
        self.javascript_urls = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.has_lang = bool(attrs.get("lang", "").strip())
        if tag == "meta" and (attrs.get("name") or "").lower() == "viewport":
            self.has_viewport = True
        if tag == "meta" and (attrs.get("http-equiv") or "").lower() == "content-security-policy":
            self.csp = attrs.get("content", "")
        for name, value in attrs.items():
            if name.lower().startswith("on") and len(name) > 2:
                self.inline_handlers.append(name)
            if name.lower() in {"href", "src", "action", "formaction"} and isinstance(value, str):
                if value.lstrip().lower().startswith("javascript:"):
                    self.javascript_urls.append(value)

        element_id = attrs.get("id")
        if element_id:
            if element_id in self.ids:
                self.duplicate_ids.add(element_id)
            self.ids.add(element_id)

        for attr in ("href", "src"):
            value = attrs.get(attr)
            if value:
                self.refs.append((tag, attr, value, attrs))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)


def check_local_reference(source, value, known, label):
    value = value.strip()
    if not value or value.startswith("#"):
        return
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc or not parsed.path:
        return
    raw_path = unquote(parsed.path)
    if raw_path.startswith("/"):
        target = posixpath.normpath(raw_path.lstrip("/"))
    else:
        target = posixpath.normpath(posixpath.join(posixpath.dirname(source), raw_path))
    if target == ".":
        target = "index.html"
    if target.startswith("../") or target == ".." or target not in known:
        fail(f"{source}: broken local {label} '{value}' (resolved: {target})")


def validate_html(known):
    pages = sorted(p for p in known if p.endswith(".html") and "/" not in p)
    for page in pages:
        parser = PageParser(page, known)
        try:
            parser.feed((ROOT / page).read_text(encoding="utf-8-sig"))
            parser.close()
        except (OSError, UnicodeError) as exc:
            fail(f"{page}: cannot read HTML: {exc}")
            continue
        if not parser.has_lang:
            fail(f"{page}: missing lang attribute on html element")
        if not parser.has_viewport:
            fail(f"{page}: missing responsive viewport meta")
        for duplicate_id in sorted(parser.duplicate_ids):
            fail(f"{page}: duplicate id '{duplicate_id}'")
        if not parser.csp:
            fail(f"{page}: missing Content-Security-Policy meta")
        else:
            directives = {}
            for directive in parser.csp.split(";"):
                parts = directive.strip().split()
                if parts:
                    directives[parts[0].lower()] = [part.lower() for part in parts[1:]]
            required = {
                "default-src": {"'self'"},
                "script-src": {"'self'"},
                "object-src": {"'none'"},
                "base-uri": {"'none'"},
            }
            for name, values in required.items():
                if not values.issubset(set(directives.get(name, []))):
                    fail(f"{page}: CSP directive {name} must include {', '.join(sorted(values))}")
            if "'unsafe-inline'" in directives.get("script-src", []):
                fail(f"{page}: CSP script-src must not allow unsafe-inline")
        for handler in parser.inline_handlers:
            fail(f"{page}: inline event handler {handler} is blocked by the site's CSP")
        for value in parser.javascript_urls:
            fail(f"{page}: unsafe javascript: URL '{value[:80]}'")
        for tag, attr, value, attrs in parser.refs:
            check_local_reference(page, value, known, f"{tag}[{attr}]")
            if tag == "a" and (attrs.get("target") or "").lower() == "_blank":
                rel = set((attrs.get("rel") or "").lower().split())
                if "noopener" not in rel:
                    fail(f"{page}: target=_blank link lacks rel=noopener: {value}")


def validate_css(known):
    for source in sorted(p for p in known if p.endswith(".css")):
        content = (ROOT / source).read_text(encoding="utf-8-sig")
        for match in re.finditer(r"url\(\s*(['\"]?)(.*?)\1\s*\)", content, re.I):
            value = match.group(2).strip()
            if value and not value.startswith("#"):
                check_local_reference(source, value, known, "CSS url()")


def validate_json(known):
    for source in sorted(p for p in known if p.endswith((".json", ".webmanifest"))):
        try:
            json.loads((ROOT / source).read_text(encoding="utf-8-sig"))
        except (OSError, UnicodeError, json.JSONDecodeError) as exc:
            fail(f"{source}: invalid JSON: {exc}")


def validate_manifest(known):
    path = ROOT / "manifest.webmanifest"
    if not path.is_file():
        fail("manifest.webmanifest: missing PWA manifest")
        return
    try:
        manifest = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError):
        return
    for icon in manifest.get("icons", []):
        if isinstance(icon, dict) and isinstance(icon.get("src"), str):
            check_local_reference("manifest.webmanifest", icon["src"], known, "PWA icon")



def validate_service_worker(known):
    path = ROOT / "sw.js"
    if not path.is_file():
        fail("sw.js: missing service worker")
        return
    content = path.read_text(encoding="utf-8-sig")
    cache_match = re.search(r"var\s+CACHE\s*=\s*['\"]([^'\"]+)['\"]", content)
    if not cache_match or not cache_match.group(1).strip():
        fail("sw.js: cache version is missing")
    core_match = re.search(r"var\s+CORE\s*=\s*\[([\s\S]*?)\];", content)
    if not core_match:
        fail("sw.js: CORE precache list is missing or malformed")
        return
    entries = re.findall(r"['\"]([^'\"]+)['\"]", core_match.group(1))
    seen = set()
    for entry in entries:
        parsed = urlsplit(entry)
        if parsed.scheme or parsed.netloc:
            fail(f"sw.js: precache entry must be same-origin: {entry}")
            continue
        target = posixpath.normpath(unquote(parsed.path).lstrip("./"))
        if target in seen:
            fail(f"sw.js: duplicate precache entry: {entry}")
        seen.add(target)
        if target in {"", "."}:
            target = "index.html"
        if target not in known:
            fail(f"sw.js: precache entry does not exist: {entry} (resolved: {target})")

    # Every local script and stylesheet referenced by a top-level page must
    # be available in the offline precache, not merely exist on the server.
    precached = {
        posixpath.normpath(unquote(urlsplit(entry).path).lstrip("./"))
        for entry in entries
        if not urlsplit(entry).scheme and not urlsplit(entry).netloc
    }
    for page in sorted(p for p in known if p.endswith(".html") and "/" not in p):
        parser = PageParser(page, known)
        try:
            parser.feed((ROOT / page).read_text(encoding="utf-8-sig"))
            parser.close()
        except (OSError, UnicodeError):
            continue
        for tag, attr, value, attrs in parser.refs:
            is_script = tag == "script" and attr == "src"
            is_stylesheet = tag == "link" and attr == "href" and "stylesheet" in (attrs.get("rel") or "").lower().split()
            if not (is_script or is_stylesheet):
                continue
            parsed = urlsplit(value)
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            target = posixpath.normpath(unquote(parsed.path).lstrip("./"))
            if target not in precached:
                fail(f"{page}: offline-critical asset is missing from sw.js CORE: {value}")

    if not re.search(r"\.addAll\(\s*requests\s*\)", content):
        fail("sw.js: install handler must precache the complete CORE request list")


def main():
    known = tracked_files()
    validate_html(known)
    validate_css(known)
    validate_json(known)
    validate_manifest(known)
    validate_service_worker(known)
    if ERRORS:
        print(f"Site integrity validation failed: {len(ERRORS)} issue(s)")
        for error in ERRORS:
            print(f" - {error}")
        return 1
    print(f"Site integrity validation passed: {len(known)} files; HTML links/assets, CSS URLs, JSON and PWA manifest are valid.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
