#!/usr/bin/env python3
"""Writes offline-files.json (every file under game/, with size and hash) and
stamps the build id into sw.js, so the service worker knows what to cache and
when a new build replaces the old one.

Run it from the site root (the folder that holds index.html, sw.js and game/)
after the game has been built, every build:

    python3 make_offline_manifest.py

Safe to re-run: same files give the same output. Files under game/assets/sounds
and game/assets/docs are marked core:false; they are downloaded only when the
player presses "Play offline" (or as they are played).
"""
import hashlib, json, os, re, sys
root = sys.argv[1] if len(sys.argv) > 1 else '.'
files = []
h = hashlib.sha1()
for d, _, names in sorted(os.walk(os.path.join(root, 'game'))):
    for n in sorted(names):
        p = os.path.join(d, n)
        if '/assets/docs' in p.replace(os.sep, '/'): continue   # the PDF manual: saved only if opened while online
        rel = os.path.relpath(p, root).replace(os.sep, '/')
        data = open(p, 'rb').read()
        fh = hashlib.sha1(data).hexdigest()[:10]
        h.update((rel + fh).encode())
        core = not rel.startswith('game/assets/sounds/')
        files.append({'p': rel, 's': len(data), 'h': fh, 'core': core})
build = h.hexdigest()[:10]
out = {'build': build, 'files': files}
open(os.path.join(root, 'offline-files.json'), 'w').write(json.dumps(out, separators=(',', ':')))
sw = os.path.join(root, 'sw.js')
s = open(sw).read()
s2 = re.sub(r"const BUILD = '[^']*';", "const BUILD = '%s';" % build, s, count=1)
open(sw, 'w').write(s2)
tot = sum(f['s'] for f in files); core = sum(f['s'] for f in files if f['core'])
print('build %s | %d files | %.1f MB total | %.1f MB core' % (build, len(files), tot / 1e6, core / 1e6))
