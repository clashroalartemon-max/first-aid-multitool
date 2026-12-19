"""Compare the published website with a checked-out, independently pinned release."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://clashroalartemon-max.github.io/first-aid-multitool/"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pin", help="expected SHA-256 SPKI fingerprint")
    parser.add_argument("--images", action="store_true", help="also read every optional image")
    args = parser.parse_args()
    subprocess.run(["node", "tools/release.cjs", "--verify", args.pin], check=True, cwd=ROOT)
    payload = json.loads((ROOT / "release.json").read_bytes())["payload"]
    if payload["site"] != SITE:
        raise ValueError("Unexpected site")
    entries = ["release.json", *payload["files"]]
    if args.images:
        entries.extend(payload["images"])

    def check(name):
        data = (ROOT / name).read_bytes()
        for attempt in range(2):
            try:
                url = SITE + name
                with urllib.request.urlopen(url, timeout=22) as response:
                    if response.geturl() != url or response.read(len(data) + 1) != data:
                        return name, "MISMATCH"
                    return name, "OK"
            except (OSError, ValueError) as error:
                if attempt:
                    return name, "BLOCKED " + str(error)

    # A different manifest already rules out this release. Avoid unnecessary downloads.
    result = check(entries[0])
    if result[1] != "OK":
        print(*result)
        return 1
    with ThreadPoolExecutor(max_workers=5) as pool:
        problems = [r for r in pool.map(check, entries[1:]) if r[1] != "OK"]
    for entry in problems:
        print(*entry)
    print(payload["version"], len(entries) - len(problems), "of", len(entries), "match")
    return int(bool(problems))


if __name__ == "__main__":
    sys.exit(main())
