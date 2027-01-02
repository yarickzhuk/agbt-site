#!/usr/bin/env python3
"""Shrinks the game's WAV sounds: every .wav under game/assets/sounds becomes
an .mp3 (VBR, about 130 kbps), the .wav is deleted, and the filenames in
game/js/*.js are rewritten from .wav to .mp3. Needs ffmpeg with libmp3lame.

Run it from the site root (the folder that holds game/):

    python3 compress_sounds.py

Safe to re-run: files that are already .mp3 are left alone. Every converted
file is checked: its length must match the WAV within 15 ms (so loops that are
synced to the beat still line up), or the WAV is kept and reported.
Sounds below 22.05 kHz are resampled to 22.05 kHz (MPEG-2.5 is not reliable in
Safari). After this, run tools/make_offline_manifest.py as usual.
"""
import glob, os, re, subprocess, sys, wave
root = sys.argv[1] if len(sys.argv) > 1 else '.'
snd = os.path.join(root, 'game', 'assets', 'sounds')
before = after = 0
kept = []
done = []
for wav in sorted(glob.glob(os.path.join(snd, '**', '*.wav'), recursive=True)):
    mp3 = wav[:-4] + '.mp3'
    w = wave.open(wav); rate = w.getframerate(); secs = w.getnframes() / rate; w.close()
    cmd = ['ffmpeg', '-v', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-q:a', '4']
    if rate < 22050: cmd += ['-ar', '22050']
    subprocess.run(cmd + [mp3], check=True)
    # decoded length (the container's own duration includes encoder padding, the player's does not)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-f', 's16le', '-'], capture_output=True).stdout
    ch = wave.open(wav).getnchannels(); orate = 22050 if rate < 22050 else rate
    d = len(raw) / 2 / ch / orate
    if abs(d - secs) > 0.015:
        os.remove(mp3); kept.append((os.path.relpath(wav, snd), secs, d)); continue
    before += os.path.getsize(wav); after += os.path.getsize(mp3)
    os.remove(wav); done.append(os.path.basename(wav)[:-4])
n = 0
conv = set(done); kept_names = {os.path.basename(k[0])[:-4] for k in kept}
def fix(m):
    lit = m.group(1)                      # the text between the quotes, ends in .wav
    if '${' in lit:                       # a name built in code, e.g. roasts/${key}_${n}.wav
        folder = lit.split('${')[0].rstrip('/').split('/')[-1]
        if any(k.startswith(folder) for k in kept_names): return m.group(0)
    elif os.path.basename(lit)[:-4] not in conv: return m.group(0)
    return m.group(0)[:-5] + '.mp3' + m.group(0)[-1]
pat = re.compile(r"['`]([^'`\n]*?\.wav)['`]")
for js in glob.glob(os.path.join(root, 'game', 'js', '**', '*.js'), recursive=True):
    lines = open(js).read().split('\n'); ch = False
    for k, ln in enumerate(lines):
        if ln.lstrip().startswith(('//', '*', '/*')): continue
        new_ln = pat.sub(fix, ln)
        if new_ln != ln: lines[k] = new_ln; ch = True
    if ch: open(js, 'w').write('\n'.join(lines)); n += 1
print('converted %d files: %.1f MB -> %.1f MB | js files updated: %d' % (len(done), before / 1e6, after / 1e6, n))
for k in kept: print('KEPT as WAV (length differs):', k)
