#!/usr/bin/env python3
"""Moves the wiki's repeated paragraphs into one Shared text page.

Run it from the site root (the folder that holds wiki/), e.g. agbt-pixi's
site/ folder:

    python3 make_shared_snippets.py

For every page that contains one of the repeated texts below, word for word,
the text is replaced by a small placeholder, and wiki/shared.html gets the
text once. wiki/snippets.js fills the placeholders in when a page loads, so
changing a block on wiki/shared.html changes every page that uses it.

Safe to re-run: pages already converted are skipped, and a page whose text
was edited since (so it no longer matches) is left alone and reported. An
existing wiki/shared.html is never overwritten. Afterwards run
add_wiki_editor.py and add_link_previews.py again so that the new Shared
text page gets the same script tags and previews as the others.
"""
import os

# (name, title, tag, text) -- tag is the placeholder's element: p (a paragraph) or span (inside a cell or list item)
S = {}
def snip(name, title, tag, text): S[name] = (title, tag, text)

snip('colour-rules', 'Colour rules', 'p',
     '<b style="color:#00e6ff">Cyan</b> is destroyed by any shot, <b style="color:#4a38ff">dark blue</b> only by a charged shot, '
     '<b style="color:#b300ff">purple</b> can\'t be destroyed, and <b style="color:#ff00d4">pink</b> can\'t be destroyed and hits for 2.')
snip('stage-basics', 'How stages work', 'p',
     'You can play the four stages in any order, and the first time you enter one it starts with a tutorial. Every stage is one screen '
     'and a string of attack phases, and it ends in a boss. Each stage teaches you its weapon and gives it to you for good.')
snip('crystal-extraction', 'Crystal extraction', 'p',
     'Every stage ends with its crystal. Shoot it 9 times to extract it. Any shot works, and it never hurts you. '
     'Meanwhile the Mothership closes in, and its edge hits for 3. It leaves once you\'re done.')
snip('laser-gates', 'Laser gates', 'p', 'In the extraction, shoot a gate\'s cyan block to turn its beam off.')
snip('force-fields-intro', 'Force fields', 'p',
     'The Finale\'s phases 2 to 5 are the four force fields of the cool crystals. Each is a spinning 4D shape, and its lines hurt to touch. '
     'The gaps between the lines are safe.')
snip('force-fields-tip', 'Force field tip', 'p',
     '<b>Tip:</b> a shot that slips through a gap and hits the crystal inside still counts.')
snip('gender-line', 'Gender line', 'span', 'Gender concept didn\'t existed at that time you creep')
COST = {
 'firework': ('Firework', 'It moves 20% faster, and a full charge also bursts 6 pellets around you.', 'Purple hits you for +1.'),
 'dragon': ('Dragon', 'Hold fire to rapid fire while the charge builds, and it charges 1.4 times faster.', '1 less max HP.'),
 'og': ('The OG', 'While you charge, nearby heal orbs glide to you.', 'It always moves 25% slower.'),
 'devil-fish': ('Devil Fish', 'Hit with 3 shots in a row and you earn a free charge: your next let-go fires fully charged.',
                'A miss resets the count, and you have one life less than the difficulty gives (never below 1).'),
}
for slug, (nm, up, down) in COST.items():
    snip('costume-%s-upside' % slug, nm + ' upside', 'span', up)
    snip('costume-%s-downside' % slug, nm + ' downside', 'span', down)

def ph(name):
    title, tag, _ = S[name]
    return ('<%s data-snippet="%s" data-title="%s"><a href="shared.html#s-%s">%s (shared text)</a></%s>'
            % (tag, name, title, name, title, tag))

# (file, exact old html, new html, snippet names it uses)
R = []
for f in ['bomb-shield', 'bouncy-ball', 'charge-cannon', 'cyber-shotgun', 'line-slasher']:
    R.append((f, '<p>%s</p>' % S['colour-rules'][2], ph('colour-rules'), ['colour-rules']))
STAGE_FULL = S['stage-basics'][2] + (' Every stage also ends with its crystal: shoot it 9 times to extract it. Any shot works, '
                                     'and it never hurts you, but the Mothership closes in meanwhile and its edge hits for 3.')
for f in ['shape-limbo', 'cyber-zoo', 'crazy-carnival', 'occultacresburg']:
    R.append((f, '<p>%s</p>' % STAGE_FULL, ph('stage-basics') + '\n  ' + ph('crystal-extraction'), ['stage-basics', 'crystal-extraction']))
for f in ['crystal-life', 'crystal-spirit', 'crystal-creativity', 'crystal-speed']:
    R.append((f, '<p>%s</p>' % S['crystal-extraction'][2], ph('crystal-extraction'), ['crystal-extraction']))
for f in ['cyber-zoo', 'crazy-carnival']:
    R.append((f, '<p>%s</p>' % S['laser-gates'][2], ph('laser-gates'), ['laser-gates']))
for f in ['crystal-control', 'crystal-resistance', 'crystal-matter', 'crystal-power']:
    R.append((f, '<p>%s</p>' % S['force-fields-intro'][2], ph('force-fields-intro'), ['force-fields-intro']))
    R.append((f, '<p>%s</p>' % S['force-fields-tip'][2], ph('force-fields-tip'), ['force-fields-tip']))
for f in ['kangunroo', 'plasmadrache']:
    R.append((f, '<td>%s</td>' % S['gender-line'][2], '<td>%s</td>' % ph('gender-line'), ['gender-line']))
for slug, (nm, up, down) in COST.items():
    for kind, label, text in (('upside', 'Upside', up), ('downside', 'Downside', down)):
        n = 'costume-%s-%s' % (slug, kind)
        R.append(('costume-' + slug, '<td>%s</td>' % text, '<td>%s</td>' % ph(n), [n]))
        R.append(('costume-' + slug, '<li><b>%s:</b> %s</li>' % (label, text), '<li><b>%s:</b> %s</li>' % (label, ph(n)), [n]))
        R.append(('costumes', '<td>%s</td>' % text, '<td>%s</td>' % ph(n), [n]))

SCRIPT = '<script src="snippets.js" defer></script>\n'
changed = {}
skipped = []
used = set()
for f, old, new, names in R:
    path = 'wiki/%s.html' % f
    if not os.path.exists(path):
        skipped.append((f, names[0], 'page not found')); continue
    s = open(path).read()
    if new in s:
        used.update(names); continue                      # already converted
    c = s.count(old)
    if c != 1:
        skipped.append((f, names[0], 'text not found' if c == 0 else 'found %d times' % c)); continue
    s = s.replace(old, new)
    if 'src="snippets.js"' not in s:
        s = s.replace('</body>', SCRIPT + '</body>')
    open(path, 'w').write(s)
    changed[f] = changed.get(f, 0) + 1
    used.update(names)

# the Shared text page itself (never overwritten)
PAGE = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shared text - A Game Before Time Wiki</title>
<meta name="description" content="Text that several wiki pages of A Game Before Time use, written once.">
<meta name="robots" content="noindex">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Tektur:wght@500;700;800&family=Chakra+Petch:wght@400;600&display=swap">
<link rel="stylesheet" href="style.css">
<style>:root { --c: #00e6ff; }</style>
</head>
<body>
<header><div class="wrap"><a href="../">&larr; A Game Before Time</a></div></header>
<main class="wrap">
  <span class="kicker" style="display:block;padding-top:32px">Wiki</span>
  <h1 style="padding-top:12px">Shared text</h1>
  <p style="margin-top:20px">Text that several pages use is written here, once. Change a block on this page and every page that uses it changes. Each page finds its text by the name shown under the heading, so don't rename a block.</p>
  <p class="todo">To edit: open this page with ?edit=1, press Edit page, change the text, press Download page, then publish the downloaded shared.html in place of the old one.</p>
%s</main>
<footer><div class="wrap">A Game Before Time wiki &middot; <a href="index.html">Wiki index</a> &middot; <a href="../">Back to the main site</a></div></footer>
</body>
</html>
'''
BLOCK = '''
  <section id="s-%s">
    <h2 class="snippet-name">%s</h2>
    <p class="todo" style="margin:0 0 8px">Name: %s</p>
    <div class="snippet-body">%s</div>
  </section>
'''
shared = 'wiki/shared.html'
made = False
if used and not os.path.exists(shared):
    blocks = ''.join(BLOCK % (n, S[n][0], n, S[n][2]) for n in S if n in used)
    open(shared, 'w').write(PAGE % blocks)
    made = True
missing = []
if os.path.exists(shared):
    t = open(shared).read()
    missing = [n for n in used if 'id="s-%s"' % n not in t]

print('pages changed:', len(changed), '(%d replacements)' % sum(changed.values()))
print('shared.html:', 'created' if made else 'already there', '| blocks used:', len(used))
if missing: print('WARNING: shared.html has no block for:', ', '.join(sorted(missing)))
for f, n, why in skipped: print('skipped', f, n, '-', why)
