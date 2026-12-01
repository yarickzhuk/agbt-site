#!/usr/bin/env python3
"""Adds the wiki edit-mode script to every wiki page.

Run it from the site root (the folder that holds wiki/), e.g. agbt-pixi's
site/ folder, after wiki/editor.js is in place:

    python3 add_wiki_editor.py

It inserts <script src="editor.js" defer></script> just before </body> in each
wiki/*.html, and is safe to re-run (pages that already have it are skipped).
"""
import glob
TAG = '<script src="editor.js" defer></script>\n'
added = skipped = 0
for f in sorted(glob.glob('wiki/*.html')):
    s = open(f).read()
    if 'src="editor.js"' in s:
        skipped += 1
        continue
    assert s.count('</body>') == 1, f
    open(f, 'w').write(s.replace('</body>', TAG + '</body>'))
    added += 1
print(added, 'pages updated,', skipped, 'already had it')
