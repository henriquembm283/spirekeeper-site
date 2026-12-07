#!/usr/bin/env python3
"""Rebuilds this site from the Spirekeeper page of the wildlogic-site repo.

Usage: python3 sync.py /path/to/wildlogic-site
The page is written in wildlogic-site/build.py; this script copies it here and
points its links at spirekeeper.com. Run it again whenever that page changes.
"""
import re, shutil, sys
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "../wildlogic-site").resolve()
OUT = Path(__file__).resolve().parent
SITE, HOME = "https://spirekeeper.com/", "https://wildlogic.pt/"

html = (SRC / "spirekeeper" / "index.html").read_text(encoding="utf-8")

def swap(old, new, count=None):
    global html
    n = html.count(old)
    assert n and (count is None or n == count), f"expected {count or 'some'} of {old!r}, found {n}"
    html = html.replace(old, new)

swap('<link rel="canonical" href="https://wildlogic.pt/spirekeeper/">', f'<link rel="canonical" href="{SITE}">', 1)
swap('<meta property="og:url" content="https://wildlogic.pt/spirekeeper/">', f'<meta property="og:url" content="{SITE}">', 1)
swap('<meta property="og:site_name" content="Wildlogic">', '<meta property="og:site_name" content="Spirekeeper">', 1)
swap('<meta property="og:image" content="https://wildlogic.pt/assets/img/og.jpg">', f'<meta property="og:image" content="{SITE}assets/video/trailer-poster.jpg">', 1)
swap('<a href="../spirekeeper/" aria-current="page">Spirekeeper</a><a href="../index.html#work">Projects</a><a href="../index.html#contact">Contact</a>',
     f'<a href="{HOME}">Wildlogic</a><a href="{HOME}#contact">Contact</a>', 1)
swap('<a class="home" href="../" aria-label="Wildlogic home">', f'<a class="home" href="{HOME}" aria-label="Wildlogic, the studio behind Spirekeeper">', 1)
swap('<a href="../spirekeeper/">Spirekeeper</a><a href="../spirekeeper/privacy/">Spirekeeper privacy</a><a href="../privacy/">Privacy</a>',
     f'<a href="{HOME}">Wildlogic</a><a href="{HOME}spirekeeper/privacy/">Privacy</a>', 1)
html = html.replace('href="privacy/"', f'href="{HOME}spirekeeper/privacy/"')
for a in ("assets/", "favicon.svg", "apple-touch-icon.png"):
    swap(f'"../{a}', f'"{a}')
left = re.findall(r'(?:href|src|poster)="(\.\./[^"]*|https://wildlogic\.pt/spirekeeper/)"', html)
assert not left, f"links still pointing at the old place: {left}"
(OUT / "index.html").write_text(html, encoding="utf-8")

# only the files the page uses
used = set(re.findall(r'(?:href|src|poster)="(assets/[^"#?]+)"', html))
css = (SRC / "assets" / "site.css").read_text(encoding="utf-8")
used |= {"assets/" + u for u in re.findall(r'url\("([^")]+)"\)', css)} | {"assets/fonts/OFL-bricolage.txt"}
shutil.rmtree(OUT / "assets", ignore_errors=True)
for u in sorted(used):
    (OUT / u).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SRC / u, OUT / u)
for f in ("favicon.svg", "apple-touch-icon.png"):
    shutil.copy2(SRC / f, OUT / f)

head = html[:html.index("</head>")]
nf = (head.replace("Spirekeeper | A painted tower defense by Wildlogic", "Page not found | Spirekeeper")
          .replace(f'<link rel="canonical" href="{SITE}">', '<meta name="robots" content="noindex">')
          .replace('href="assets/', 'href="/assets/').replace('href="favicon.svg"', 'href="/favicon.svg"').replace('href="apple-touch-icon.png"', 'href="/apple-touch-icon.png"'))
(OUT / "404.html").write_text(nf + '</head>\n<body>\n<a class="skip" href="#main">Skip to content</a>\n<main id="main">\n<article class="doc"><h1>This page wandered off</h1><p class="tldr">The link may be old or mistyped.<small><a href="/">Go to Spirekeeper</a></small></p></article>\n</main>\n</body>\n</html>\n', encoding="utf-8")
(OUT / "CNAME").write_text("spirekeeper.com\n")
(OUT / ".nojekyll").write_text("")
(OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n")
(OUT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{SITE}</loc></url></urlset>\n')
print("built", len(used), "asset files")
