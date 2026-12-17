#!/usr/bin/env python3
"""Cuts the wiki's repeated text: each fact keeps one home, other pages link to it.

Run it from the site root (the folder that holds wiki/), e.g. agbt-pixi's
site/ folder:

    python3 reduce_repetition.py

What it does (only where the page still has the exact text it expects):
  - info boxes no longer repeat facts the page text already says (costumes,
    weapons, stages, crystals, mode pages);
  - stage pages no longer repeat what their crystal page says, and the other
    way round;
  - the Weapons, Crystals and Costumes overview pages stop re-telling what the
    detail pages say, and link to them;
  - how stages work (and crystal extraction) is written once, on a new Stages
    page, and the force-field text once, on the Crystals page, instead of on
    every stage and crystal page;
  - the Story is told once, the boss pages say "same character" once, and the
    Player page links to Costumes instead of copying its table.

Safe to re-run: a rule that no longer finds its text is skipped and listed.
On wiki/shared.html it adds the alt-modes-howto block and removes the blocks
that no longer serve two pages. Afterwards run add_wiki_editor.py and
add_link_previews.py again so the new Stages page gets the same script tags
and previews as the others.
"""
import os
import re

W = 'wiki/'
changed = {}      # file -> number of rules applied
skipped = []      # (file, rule)


def page(name):
    return W + name + '.html'


def rule(name, label, pattern, repl, flags=0, expect=1, literal=False):
    """Apply one replacement to one page; `expect` is how many matches it must have."""
    path = page(name)
    if not os.path.exists(path):
        skipped.append((name, label + ' (no such page)')); return
    s = open(path).read()
    if len(repl) >= 30 and repl in s:
        return              # this rule's result (real text, not just a newline) is already on the page
    if literal:
        n = s.count(pattern)
        new = s.replace(pattern, repl) if n == expect else s
    else:
        n = len(re.findall(pattern, s, flags))
        new = re.sub(pattern, repl, s, flags=flags) if n == expect else s
    if n != expect:
        skipped.append((name, '%s (no match: already applied, or the text was edited)' % label if n == 0 else '%s (found %d, wanted %d)' % (label, n, expect))); return
    open(path, 'w').write(new)
    changed[name] = changed.get(name, 0) + 1


D = re.DOTALL

# ---------- costume pages: the info box no longer repeats the passive; no repeated "getting it" ----------
for c, label in [('firework', 'Firework'), ('dragon', 'Dragon'), ('og', 'The OG'), ('devil-fish', 'Devil Fish')]:
    n = 'costume-' + c
    rule(n, 'info box upside row', r'<tr><th scope="row">Upside</th>.*?</tr>', '', D)
    rule(n, 'info box downside row', r'<tr><th scope="row">Downside</th>.*?</tr>', '', D)
    rule(n, 'intro line', r"<b>%s</b> is one of the player ship's reskins, which each come with a passive: an upside and a downside\." % re.escape(label),
         '<b>%s</b> is a costume for the player ship.' % label)
    rule(n, 'getting it section', r'\n  <h2>Getting it</h2>\n  <p>.*?</p>\n', '\n', D)
rule('costume-classic', 'info box upside row', r'<tr><th scope="row">Upside</th>.*?</tr>', '', D)
rule('costume-classic', 'info box downside row', r'<tr><th scope="row">Downside</th>.*?</tr>', '', D)
rule('costume-classic', 'getting it section', r'\n  <h2>Getting it</h2>\n  <p>.*?</p>\n', '\n', D)

# ---------- crystals ----------
for c in ['life', 'spirit', 'creativity', 'speed', 'control', 'resistance', 'matter', 'power']:
    n = 'crystal-' + c
    rule(n, 'in the game section', r'\n  <h2>In the game</h2>\n  <p>.*?</p>\n', '\n', D)
    rule(n, 'group sentence in the intro', r' It is one of the four (?:warm crystals, which are yours|cool crystals, which Delta took)\.', '')
for c in ['life', 'spirit', 'creativity', 'speed']:
    rule('crystal-' + c, 'stage and boss sentence', r'\n  <p>In [^<]*, it closes in <b>[^<]*</b>\. The stage boss is <b>[^<]*</b>\.</p>', '')
for c in ['life', 'spirit', 'creativity', 'speed']:
    rule('crystal-' + c, 'extraction section (now on the Stages page)',
         r'\n  <h2>Extraction</h2>\n  <p data-snippet="crystal-extraction"[^>]*>.*?</p>', '', D)
for c in ['control', 'resistance', 'matter']:
    rule('crystal-' + c, 'force field sentences in the story',
         r' In the Finale, each of them sits inside a force field shaped like a spinning 4D shape\. The force field of \w+ is the <b>[^<]*</b>\.', '')
for c in ['control', 'resistance', 'matter', 'power']:
    rule('crystal-' + c, 'force fields paragraph (now on the Crystals page)', r'\n  <p data-snippet="force-fields-intro"[^>]*>.*?</p>', '', D)
    rule('crystal-' + c, 'force field tip (now on the Crystals page)', r'\n  <p data-snippet="force-fields-tip"[^>]*>.*?</p>',
         '\n  <p>All four force fields are explained on the <a href="crystals.html#force-fields">Crystals</a> page.</p>', D)
rule('crystal-power', 'force field sentence in the story', r' In the Finale, the force field of Power is the <b>120-cell</b>\.', '')

# ---------- stage pages: no second telling of the crystal story, no list that repeats the info box ----------
for st in ['shape-limbo', 'cyber-zoo', 'crazy-carnival', 'occultacresburg']:
    rule(st, 'story section', r'\n  <h2>Story</h2>\n(?:  <p>.*?</p>\n)+', '\n', D)
    rule(st, 'this-stage list', r'\n  <h2>This stage</h2>\n  <ul>.*?</ul>\n', '\n', D)
    rule(st, 'order row', r'<tr><th scope="row">Order</th>.*?</tr>', '', D)
    rule(st, 'how stages work (now on the Stages page)', r'\n  <h2>How stages work</h2>\n(?:  <p data-snippet="[\w-]+"[^>]*>.*?</p>\n)+',
         '\n  <p>How every stage works, including crystal extraction, is on the <a href="stages.html">Stages</a> page.</p>\n', D)
for st in ['cyber-zoo', 'crazy-carnival']:
    rule(st, 'laser gates note (now on the Stages page)', r'\n  <p data-snippet="laser-gates"[^>]*>.*?</p>', '', D)

# ---------- weapon pages: no repeated colour rules, no info box that repeats the list ----------
KEEP = {'charge-cannon': {'Given by'}, 'cyber-shotgun': {'Given by'}, 'bomb-shield': {'Made with'},
        'bouncy-ball': {'Given by', 'Crystal'}, 'line-slasher': {'Given by', 'Crystal'}}
for wp, keep in KEEP.items():
    rule(wp, 'colour rules section',
         r'\n  <h2>Colour rules</h2>\n  <p data-snippet="colour-rules"[^>]*>.*?</p>',
         '\n  <p>The colour rules (cyan, dark blue, purple, pink) are on the <a href="weapons.html">Weapons</a> page.</p>', D)
    path = page(wp)
    if os.path.exists(path):
        s = open(path).read()
        m = re.search(r'<aside class="infobox"><table>(.*?)</table></aside>', s, D)
        if m:
            rows = re.findall(r'<tr><th scope="row">([^<]*)</th>.*?</tr>', m.group(1), D)
            full = re.findall(r'<tr><th scope="row">[^<]*</th>.*?</tr>', m.group(1), D)
            kept = ''.join(r for r, lab in zip(full, rows) if lab in keep)
            if kept and kept != m.group(1):
                open(path, 'w').write(s.replace(m.group(0), '<aside class="infobox"><table>%s</table></aside>' % kept))
                changed[wp] = changed.get(wp, 0) + 1

# ---------- Weapons overview: a short table that links to the five pages, colour rules written once ----------
wo = page('weapons')
if os.path.exists(wo):
    s = open(wo).read()
    n0 = s
    # the five long sections repeat the weapon pages word for word
    m = re.search(r'\n  <h2>Charge Cannon</h2>.*?(?=\n</main>)', s, D)
    if m:
        s = s.replace(m.group(0), '\n')
    # link the weapons in the table (and add the Bomb Shield, which only the Cyber Shotgun page linked to)
    for label, slug in [('Charge Cannon', 'charge-cannon'), ('Cyber Shotgun', 'cyber-shotgun'), ('Bouncy Ball', 'bouncy-ball'), ('Line Slasher', 'line-slasher')]:
        s = s.replace('<tr><th scope="row">%s</th>' % label, '<tr><th scope="row"><a href="%s.html">%s</a></th>' % (slug, label))
    if 'bomb-shield.html">Bomb Shield' not in s:
        s = s.replace('<tr><th scope="row"><a href="bouncy-ball.html">Bouncy Ball</a></th>',
                      '<tr><th scope="row"><a href="bomb-shield.html">Bomb Shield</a></th><td>Made with the Cyber Shotgun</td></tr>\n      <tr><th scope="row"><a href="bouncy-ball.html">Bouncy Ball</a></th>', 1)
    # the colour rules come from the shared text (one wording for the whole wiki)
    if s != n0:
        open(wo, 'w').write(s); changed['weapons'] = changed.get('weapons', 0) + 1
    else:
        skipped.append(('weapons', 'overview (nothing matched)'))

# ---------- Crystals overview: the story is on the Story page ----------
rule('crystals', 'story paragraphs', r'<h2>The story</h2>\n(?:  <p>.*?</p>\n)+',
     '<h2>The story</h2>\n  <p>The White Universal Crystal was made of these eight aspects until Delta struck it and broke it apart. The whole tale is on the <a href="story.html">Story</a> page.</p>\n', D)

rule('crystals', 'cool colours sentence', r' In the Finale, each sits inside a force field shaped like a spinning 4D shape\.', '')
rule('crystals', 'force fields section', r'\n  <h2>See also</h2>',
     '\n  <h2 id="force-fields">Force fields</h2>\n'
     "  <p>The Finale's phases 2 to 5 are the four force fields of the cool crystals. Each is a spinning 4D shape, and its lines hurt to touch. The gaps between the lines are safe.</p>\n"
     '  <p><b>Tip:</b> a shot that slips through a gap and hits the crystal inside still counts.</p>\n\n  <h2>See also</h2>')

# ---------- Story: told once ----------
rule('story', 'in order section', r'\n  <h2>In order</h2>\n  <ol>.*?</ol>\n', '\n', D)
rule('story', 'infobox told-by row', r'<tr><th scope="row">Told by</th>.*?</tr>', '', D)
rule('story', 'infobox starts row', r'<tr><th scope="row">Starts</th>.*?</tr>', '', D)
rule('story', 'read-more links', r'    <li><a href="outer-space.html">Outer Space</a>, the final run.</li>',
     '    <li><a href="outer-space.html">Outer Space</a>, the final run.</li>\n    <li><a href="particles.html">Particles</a>, for what the crystals are made of.</li>\n    <li><a href="player.html">The Player</a>, the little yellow ship.</li>', literal=True)

# ---------- Delta: the story is on the Story page ----------
rule('delta', 'who he is section', r'\n  <h2>Who he is</h2>\n  <p>.*?</p>\n', '\n', D)
rule('delta', 'story link', 'the character who broke the White Universal Crystal.', 'the character who broke the White Universal Crystal (see <a href="story.html">Story</a>).', literal=True)

# ---------- boss pages: "same character" said once ----------
rule('kangunroo', 'same-character sentences',
     r'It is the same character in both of its forms: the normal boss you fight in the Cyber Zoo stage, and <b>Kangunroo Delta</b>, the version that comes back in the boss rush\. Its Delta form is not a different character\.',
     '<b>Kangunroo Delta</b>, the version that comes back in the boss rush, is the same character.')
rule('plasmadrache', 'same-character sentence', r'It is the same character in both of its forms: the stage boss, and <b>Plasmadrache Delta</b> in the boss rush\.',
     '<b>Plasmadrache Delta</b>, its form in the boss rush, is the same character.')
rule('plasmadrache', 'second same-character sentence', r'He is the same character as the stage boss, with two phases\.', 'He has two phases.')
rule('trap-circle', 'same-character sentence', r'It is the same character in both of its forms: the stage boss, and <b>Trap Circle Delta</b> in Outer Space\.',
     '<b>Trap Circle Delta</b>, its form in Outer Space, is the same character.')
rule('showman', 'same-character sentence', r'He is the same character in both of his forms: the stage boss, and <b>Showman Delta</b> in the boss rush\.',
     '<b>Showman Delta</b>, his form in the boss rush, is the same character.')

# ---------- Player: Costumes is on its own page ----------
rule('player', 'costume table',
     r'\n  <div class="infobox" style="margin-top:0">\s*<table>\s*<tr><th scope="row">Classic</th>.*?</table>\s*</div>',
     '\n  <p>All six ships, and how to earn them, are on the <a href="costumes.html">Costumes</a> page.</p>', D)

# ---------- Costumes overview ----------
rule('costumes', 'intro paragraph',
     r"Clear a stage to earn its ship\. Each one has a passive, an upside and a downside\. Open the <b>Costumes</b> row on the title screen to pick one\. Costumes are remembered on your device, so once a costume is earned, it stays earned, even when you start a fresh tab\.",
     'Each ship has a passive: an upside and a downside. Pick one from the <b>Costumes</b> row on the title screen. Earned costumes are remembered on your device, even in a fresh tab.')
rule('costumes', 'delta row', r'<td>No colours, backwards sound, a mirrored screen: a challenge, not a boost</td>',
     '<td>A challenge, not a boost: see <a href="delta.html">Delta</a></td>')

# ---------- Options: the costumes bullet pointed at the wrong page ----------
rule('options', 'costumes bullet', r'See the <a href="player.html">Player</a> page for what each one does\.', 'See <a href="costumes.html">Costumes</a>.')

# ---------- Speedrun / Endless / Options: the "how to start" text is shared ----------
HOWTO = ('alt-modes-howto', 'How to start the alternative modes',
         '<b>Speedrun Mode</b> and <b>Endless Mode</b> share the <b>Alternative Game Modes</b> row of the title screen, which appears once you beat the game. '
         'Pick one with the up and down arrows and press Z or Space to play (on a phone, tap it). X goes back. The line under the list shows the mode\'s rules and your record.')
PH = '<p data-snippet="%s" data-title="%s"><a href="shared.html#s-%s">%s (shared text)</a></p>' % (HOWTO[0], HOWTO[1], HOWTO[0], HOWTO[1])
for mode in ['speedrun-mode', 'endless-mode']:
    rule(mode, 'how-to-start paragraph', r'<h2>How to start it</h2>\n  <p>.*?</p>', '<h2>How to start it</h2>\n  ' + PH, D)
    rule(mode, 'info box where row', r'<tr><th scope="row">Where</th>.*?</tr>', '', D)
    path = page(mode)
    if os.path.exists(path):
        s = open(path).read()
        if 'data-snippet="alt-modes-howto"' in s and 'src="snippets.js"' not in s:
            open(path, 'w').write(s.replace('</body>', '<script src="snippets.js" defer></script>\n</body>'))

STAGES_PAGE = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stages - A Game Before Time Wiki</title>
<meta name="description" content="How the stages of A Game Before Time work: the four stages, their bosses, weapons and crystals, and how each one ends.">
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
  <span class="kicker" style="display:block;padding-top:32px">Gameplay</span>
  <h1 style="padding-top:12px">Stages</h1>
  <p style="margin-top:20px">Four stages, then <a href="outer-space.html">Outer Space</a>. Every stage has the same shape, so it is explained here once.</p>

  <h2>The four stages</h2>
  <div style="overflow-x:auto"><div class="infobox" style="margin-top:0"><table>
    <tr><th scope="col">Stage</th><th scope="col">Boss</th><th scope="col">Weapon</th><th scope="col">Crystal</th></tr>
    <tr><th scope="row"><a href="shape-limbo.html">Shape Limbo</a></th><td><a href="trap-circle.html">Trap Circle</a></td><td><a href="charge-cannon.html">Charge Cannon</a></td><td><a href="crystal-life.html">Life</a></td></tr>
    <tr><th scope="row"><a href="cyber-zoo.html">Cyber Zoo</a></th><td><a href="kangunroo.html">Kangunroo</a></td><td><a href="cyber-shotgun.html">Cyber Shotgun</a></td><td><a href="crystal-spirit.html">Spirit</a></td></tr>
    <tr><th scope="row"><a href="crazy-carnival.html">Crazy Carnival</a></th><td><a href="showman.html">Showman</a></td><td><a href="bouncy-ball.html">Bouncy Ball</a></td><td><a href="crystal-creativity.html">Creativity</a></td></tr>
    <tr><th scope="row"><a href="occultacresburg.html">Occ&uuml;ltacresburg</a></th><td><a href="plasmadrache.html">Plasmadrache</a></td><td><a href="line-slasher.html">Line Slasher</a></td><td><a href="crystal-speed.html">Speed</a></td></tr>
  </table></div></div>

  <h2>How a stage works</h2>
  <p>You can play the four stages in any order, and the first time you enter one it starts with a tutorial. Every stage is one screen and a string of attack phases, and it ends in a boss. Each stage teaches you its weapon and gives it to you for good.</p>

  <h2>Crystal extraction</h2>
  <p>Every stage ends with its crystal. Shoot it 9 times to extract it. Any shot works, and it never hurts you. Meanwhile the Mothership closes in, and its edge hits for 3. It leaves once you're done.</p>
  <p>The Mothership comes from a different side in each stage. In the two stages with laser gates, Cyber Zoo and Crazy Carnival, shoot a gate's cyan block to turn its beam off.</p>

  <h2>After the four</h2>
  <p>Clear all four stages and <a href="outer-space.html">Outer Space</a> opens: the final run.</p>
</main>
<footer><div class="wrap">A Game Before Time wiki &middot; <a href="index.html">Wiki index</a> &middot; <a href="outer-space.html">Outer Space</a> &middot; <a href="../">Back to the main site</a></div></footer>
</body>
</html>
'''
stp = page('stages')
if not os.path.exists(stp) and os.path.exists(page('shape-limbo')):
    open(stp, 'w').write(STAGES_PAGE)
    changed['stages'] = 1
if 'href="stages.html"' not in open(page('index')).read():
    rule('index', 'index card for Stages', r'(<h2>Stages</h2>\n  <ul class="cards">\n)',
         r'\1    <li><a href="stages.html" style="--k:#00e6ff"><b>All stages</b><span>How every stage works</span></a></li>\n', 0)

# shared.html: the blocks that now serve one page (or none) are removed
sh = W + 'shared.html'
if os.path.exists(sh):
    t = open(sh).read()
    if 'id="s-alt-modes-howto"' not in t and any('alt-modes-howto' in open(page(m)).read() for m in ['speedrun-mode', 'endless-mode'] if os.path.exists(page(m))):
        block = ('\n  <section id="s-%s">\n    <h2 class="snippet-name">%s</h2>\n    <p class="todo" style="margin:0 0 8px">Name: %s</p>\n    <div class="snippet-body">%s</div>\n  </section>\n'
                 % (HOWTO[0], HOWTO[1], HOWTO[0], HOWTO[2]))
        assert t.count('</main>') == 1
        open(sh, 'w').write(t.replace('</main>', block + '</main>'))
        changed['shared'] = changed.get('shared', 0) + 1

if os.path.exists(sh):
    t = open(sh).read()
    t0 = t
    for name in ['stage-basics', 'crystal-extraction', 'laser-gates', 'force-fields-intro', 'force-fields-tip', 'colour-rules']:
        t = re.sub(r'\n  <section id="s-%s">.*?</section>\n' % name, '\n', t, flags=D)
    if t != t0:
        open(sh, 'w').write(t)
        changed['shared'] = changed.get('shared', 0) + 1

print('pages changed:', len(changed), '| rules applied:', sum(changed.values()))
for f, why in skipped:
    print('skipped', f, '-', why)
