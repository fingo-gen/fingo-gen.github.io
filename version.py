"""Stamp css/js links in index.html with a hash of each file, so browsers never mix old and new files.
Run before every commit that changes css/ or js/:  python3 version.py"""
import hashlib, pathlib, re

root = pathlib.Path(__file__).parent
page = root / "index.html"
stamp = lambda m: f'{m[1]}="{m[2]}?v={hashlib.sha256((root / m[2]).read_bytes()).hexdigest()[:8]}"'
html = page.read_text(encoding="utf-8")
page.write_text(re.sub(r'(href|src)="((?:css|js)/[\w.-]+)(?:\?v=\w+)?"', stamp, html), encoding="utf-8")
