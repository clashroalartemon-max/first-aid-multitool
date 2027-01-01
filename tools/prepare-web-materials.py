#!/usr/bin/env python3
"""Prepare deterministic, unsigned web materials from an exact Git commit.

No signing keys, network, working-tree edits or publication. A previous public
key embedded in source is only an input: release.cjs --sign generates a fresh
key and release.json when the prepared tree is signed separately.
"""
from __future__ import annotations
import argparse, hashlib, io, json, os, pathlib, re, subprocess, tarfile, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SAFE = re.compile(r"^[a-z0-9._/-]+$")
WEB_EXT = {"css", "html", "js", "json", "md", "png", "svg", "wav", "webm", "webmanifest", "webp", "woff2"}
REQUIRED_ANCILLARY = {".nojekyll", "robots.txt", "sitemap.xml", "tools/release.cjs", "tools/refresh_bank_review.cjs", "tools/lesson_topics.cjs",
                      "tools/update_entry.cjs", "update/index.html", "update/run.js", "update/style.css"}

def git(*args: str) -> bytes:
    return subprocess.check_output(["git", "-C", str(ROOT), *args])

def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

def safe(name: str) -> bool:
    return bool(SAFE.fullmatch(name)) and not name.startswith("/") and ".." not in name and all(p and (not p.startswith(".") or name == ".nojekyll") for p in name.split("/"))

def build(commit: str, out: pathlib.Path) -> dict:
    # Finish both artifacts in a sibling staging directory before publishing
    # the directory. No final-named partially prepared tar on validation error.
    if out.exists() or out.is_symlink():
        raise FileExistsError("Output must be a new directory")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".web-materials-", dir=out.parent) as temp:
        staging=pathlib.Path(temp)/"prepared"
        staging.mkdir()
        result=prepare(commit,staging)
        if out.exists() or out.is_symlink():
            raise FileExistsError("Output already exists")
        os.rename(staging,out) # same filesystem: publish complete pair together
        return result

def prepare(commit: str, out: pathlib.Path) -> dict:
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Use an exact, full Git commit SHA")
    if git("rev-parse", "--verify", commit + "^{commit}").decode().strip() != commit:
        raise ValueError("An exact commit object is required")
    date = git("show", "-s", "--format=%cI", commit).decode().strip()
    epoch = int(git("show", "-s", "--format=%ct", commit).decode())
    artifact = out / "web-materials.tar"
    metadata = out / "web-materials.json"
    if artifact.exists() or metadata.exists():
        raise FileExistsError("Output already exists; choose an empty output directory")
    # An independent archive is read from Git, never from an edited checkout.
    with tempfile.TemporaryFile() as source:
        subprocess.run(["git", "-C", str(ROOT), "archive", "--format=tar", commit], stdout=source, check=True)
        source.seek(0)
        with tarfile.open(fileobj=source, mode="r:") as archive:
            members = {m.name: m for m in archive.getmembers() if m.isfile()}
            def read(name: str) -> bytes:
                if not safe(name) or name not in members:
                    raise ValueError("Missing or unsafe material: " + name)
                f = archive.extractfile(members[name])
                if f is None: raise ValueError("Not a regular file: " + name)
                return f.read()
            match = re.search(rb"var CORE = (\[[\s\S]*?\]);", read("sw.js"))
            if not match: raise ValueError("No CORE declaration")
            core = json.loads(match.group(1))
            if not isinstance(core, list) or any(not isinstance(n,str) or not n.startswith("./") for n in core):
                raise ValueError("Invalid CORE declaration")
            names = [n[2:] for n in core if n != "./"] + ["sw.js"]
            if len(set(names)) != len(names): raise ValueError("Duplicate core material")
            if any(not safe(n) or n not in members or n.rsplit(".",1)[-1] not in WEB_EXT for n in names):
                raise ValueError("Missing, unsafe or unreviewed CORE material type")
            actual_pages = sorted(n for n in members if "/" not in n and n.endswith(".html"))
            if actual_pages != sorted(n for n in names if "/" not in n and n.endswith(".html")):
                raise ValueError("Root HTML material mismatch")
            dirs = ("media/method/", "scenarios/media/", "en/scenarios/media/", "zh/scenarios/media/")
            images = [n for n in members if any(n.startswith(d) and "/" not in n[len(d):] for d in dirs) and n.endswith(".svg") and n not in names]
            speech = [n for n in members if re.fullmatch(r"lab/speech/(?:ru022-\d\d\.bin|worker\.js)", n)]
            if set(speech) != {"lab/speech/worker.js"} | {f"lab/speech/ru022-{i:02d}.bin" for i in range(12)}:
                raise ValueError("Speech material set changed unexpectedly")
            if any(not re.fullmatch(r"[a-z0-9_/-]+\.svg", n) or not safe(n) for n in images):
                raise ValueError("Unsafe optional image path")
            # These tracked ancillary files are required by current hosting,
            # but not included in the signed runtime CORE. No secret files.
            if not REQUIRED_ANCILLARY <= members.keys(): raise ValueError("Required hosting/release material missing")
            ancillary = list(REQUIRED_ANCILLARY)
            ancillary += [n for n in members if re.fullmatch(r"[a-f0-9]{32}\.txt", n)]
            selected = sorted(set(names + images + speech + ancillary))
            if "release.json" in selected: raise ValueError("Prior signature must not enter unsigned material")
            if any(not safe(n) or n not in members for n in selected): raise ValueError("Unsafe or missing material")
            records = []
            # Stable streaming tar metadata independent of machine, directory or wall clock.
            with tarfile.open(artifact, mode="x:", format=tarfile.USTAR_FORMAT) as package:
                for name in selected:
                    data = read(name)
                    member = tarfile.TarInfo(name)
                    member.size, member.mtime = len(data), epoch
                    member.mode = 0o644
                    member.uid = member.gid = 0
                    member.uname = member.gname = ""
                    package.addfile(member, io.BytesIO(data))
                    records.append({"path": name, "bytes": len(data), "sha256": digest(data)})
            with artifact.open("rb") as f:
                package_sha = hashlib.file_digest(f, "sha256").hexdigest()
            result = {"format":"first-aid-pre-sign-materials-1", "sourceCommit":commit, "sourceCommitDate":date,
                      "counts":{"core":len(names),"images":len(images),"speech":len(speech),"ancillary":len(set(ancillary)-set(names+images+speech)),"total":len(selected)},
                      "archiveSha256":package_sha,"files":records}
            metadata.write_text(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    return result

def main() -> None:
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--commit", required=True, help="Full source Git SHA")
    p.add_argument("--out", required=True, type=pathlib.Path, help="New, separate output directory")
    args=p.parse_args()
    if args.out.is_symlink(): p.error("Output must not be a symbolic link")
    out=args.out.resolve()
    if out == ROOT or ROOT in out.parents:
        p.error("Output must be outside the source checkout")
    result=build(args.commit,out)
    print(json.dumps({k: v for k,v in result.items() if k!='files'},ensure_ascii=False,sort_keys=True))
if __name__=="__main__": main()
