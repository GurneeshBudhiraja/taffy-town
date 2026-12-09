#!/usr/bin/env python3
"""Cuts the highlight video from the screen recordings.

Granny stands bottom-left and her speech bubble says what is happening; the desktop recording plays
on the right and the phone recording overlaps its right edge. Nothing jumps: pieces of a recording
crossfade, sections crossfade, the phone slides up into place and back down, and the desktop glides
to the middle when the phone is gone. The music stops as the end card arrives.

    python3 tools/video/cut.py            writes ~/Movies/TaffyTown/hl/draft.mp4
    python3 tools/video/cut.py short      the cut under a minute, draft-short.mp4
Needs the PNGs from tools/video/cards.mjs.
"""
import glob
import os
import subprocess

HL = os.path.expanduser("~/Movies/TaffyTown/hl")
MUSIC = os.path.expanduser("~/Movies/TaffyTown/music-big-day-out.mp3")
FPS = 30
XF = 0.4  # crossfade between sections
XP = 0.3  # crossfade between pieces of one section

# Keep in step with cards.mjs.
DXC, DXL, DY, DW, DH = 650, 590, 163, 1160, 753
PX, PY, PW, PH = 1620, 375, 250, 541


def rec(pattern):
    """A recording (macOS puts a narrow space before PM in screen recording names)."""
    hits = sorted(glob.glob(os.path.expanduser(pattern)))
    if not hits:
        raise SystemExit(f"recording not found: {pattern}")
    return hits[0]


WIN = rec("~/Desktop/Screen Recording 2026-12-08 at 7.46.11*.mov")  # windowed: the feed card, a van leaving
FULL = rec("~/Desktop/full screen d1*.mov")  # full screen: the farm
LAB = rec("~/Desktop/full screen d8*.mov")  # full screen: Lab, taste test, Market, Rush
LAND = rec("~/Desktop/full screen buy*.mov")  # full screen: buying a plot
PHONE = rec("~/Downloads/ScreenRecording_12-08-2026 7-58-04*.MP4")  # the phone, in the Reddit app

# ("card", png, seconds) | ("still", line, png, seconds) | ("game", line, [(rec, start, length, speed)], phone (start, length) or None)
SECTIONS = [
    ("card", "open", 3.0),
    ("game", "play", [(WIN, 5.0, 9.5, 1.4)], (16.0, 9.5)),
    ("game", "farm", [(FULL, 15.0, 6.0, 1.1)], None),
    ("game", "grow", [(FULL, 25.0, 6.0, 1.3), (FULL, 36.0, 6.5, 1.3)], (36.0, 12.5)),
    ("game", "vans", [(FULL, 43.5, 8.5, 1.2), (WIN, 127.0, 3.2, 1.0)], (119.0, 13.0)),
    ("card", "twist", 1.8),
    ("game", "lab", [(LAB, 8.0, 8.0, 1.6), (LAB, 19.0, 5.0, 1.3), (LAB, 24.0, 5.0, 1.6), (LAB, 55.0, 7.0, 1.6)], (132.0, 23.0)),
    ("game", "vote", [(LAB, 62.0, 12.0, 1.5)], (156.0, 12.0)),
    ("still", "name", "name-card", 4.2),
    ("game", "market", [(LAB, 86.0, 7.0, 1.5), (LAB, 101.0, 4.5, 1.4)], None),
    ("game", "land", [(LAND, 0.5, 8.0, 1.7)], None),
    ("game", "rush", [(LAB, 117.0, 7.0, 1.4), (LAB, 128.0, 15.0, 2.5)], (178.0, 22.0)),
    ("card", "close", 4.5),
]


# Under a minute, for the Devpost entry (the rules ask for less than one minute): the same story, tighter.
SHORT = [
    ("card", "open", 2.4),
    ("game", "play", [(WIN, 6.0, 8.0, 1.6)], (17.0, 8.0)),
    ("game", "grow", [(FULL, 25.0, 6.0, 1.6), (FULL, 36.0, 6.5, 1.6)], (36.0, 12.5)),
    ("game", "vans", [(FULL, 43.5, 8.5, 1.5), (WIN, 127.5, 2.5, 1.0)], (119.0, 13.0)),
    ("card", "twist", 1.5),
    ("game", "lab", [(LAB, 9.0, 6.0, 1.9), (LAB, 19.0, 5.0, 1.6), (LAB, 24.0, 5.0, 2.0), (LAB, 56.0, 6.0, 2.0)], (132.0, 23.0)),
    ("game", "vote", [(LAB, 63.0, 11.0, 1.8)], (157.0, 11.0)),
    ("still", "name", "name-card", 3.6),
    ("game", "market", [(LAB, 86.0, 7.0, 1.8), (LAB, 101.0, 4.5, 1.6)], None),
    ("game", "rush", [(LAB, 118.0, 6.0, 1.6), (LAB, 128.0, 14.0, 3.0)], (178.0, 22.0)),
    ("card", "close", 3.5),
]


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(" ".join(cmd)[:3000])
        print(r.stderr[-3000:])
        raise SystemExit(1)


def png(name):
    return os.path.join(HL, f"{name}.png")


def ease(a, b):
    """0 before a, 1 after b, smooth in between (an ffmpeg expression in t)."""
    e = f"clip((t-{a:.3f})/{b - a:.3f},0,1)"
    return f"({e}*{e}*(3-2*{e}))"


def has_phone(s):
    return s[0] == "game" and s[3] is not None


def length(s):
    if s[0] == "card":
        return s[2]
    if s[0] == "still":
        return s[3]
    pieces = s[2]
    return sum(l / sp for _, _, l, sp in pieces) - XP * (len(pieces) - 1)


ENC = ["-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", str(FPS)]


def render(i, s, prev_phone, next_phone):
    out = os.path.join(HL, f"s{i:02d}.mp4")
    T = length(s)
    args = ["ffmpeg", "-y", "-loglevel", "error"]
    if s[0] == "card":
        run(args + ["-loop", "1", "-t", f"{T}", "-i", png(s[1]), "-vf", f"fps={FPS},format=yuv420p", *ENC, out])
        return out
    if s[0] == "still":
        for name in ["bg", s[2], "granny", f"say-{s[1]}"]:
            args += ["-loop", "1", "-t", f"{T}", "-i", png(name)]
        f = ["[0:v][1:v]overlay=0:0[a]", "[a][2:v]overlay=0:0[b]",
             f"[3:v]format=rgba,fade=in:st={XF + 0.05}:d=0.35:alpha=1[say]", f"[b][say]overlay=0:0,fps={FPS}[v]"]
        run(args + ["-filter_complex", ";".join(f), "-map", "[v]", "-t", f"{T:.3f}", *ENC, out])
        return out

    _, line, pieces, phone = s
    n = len(pieces)
    for src, start, l, _ in pieces:
        args += ["-ss", f"{start}", "-t", f"{l}", "-i", src]
    idx = n
    ip = None
    if phone:
        args += ["-ss", f"{phone[0]}", "-t", f"{phone[1]}", "-i", PHONE]
        ip, idx = idx, idx + 1
    still = {}
    for name in ["bg", "mask-d", "rim-d", "granny", f"say-{line}"] + (["mask-p", "rim-p"] if phone else []):
        args += ["-loop", "1", "-t", f"{T + 1}", "-i", png(name)]
        still[name] = idx
        idx += 1
    f = []
    # the desktop recording: each piece sped up and sized, crossfading into the next
    for k, (_, _, _, sp) in enumerate(pieces):
        f.append(f"[{k}:v]setpts=(PTS-STARTPTS)/{sp},fps={FPS},scale={DW}:{DH}:flags=lanczos,setsar=1,format=yuv420p[p{k}]")
    cur, acc = "p0", pieces[0][2] / pieces[0][3]
    for k in range(1, n):
        f.append(f"[{cur}][p{k}]xfade=transition=fade:duration={XP}:offset={acc - XP:.3f}[x{k}]")
        cur, acc = f"x{k}", acc + pieces[k][2] / pieces[k][3] - XP
    f.append(f"[{still['mask-d']}:v]format=gray[md];[{cur}]format=yuva420p[dv];[dv][md]alphamerge[desk]")
    # where the desktop stands: left of the phone while it is there, in the middle otherwise;
    # the phone rises into place after the crossfade in, and sinks away before the crossfade out
    dx, py = f"{DXC}", None
    if phone:
        dx, py = f"{DXL}", f"{PY}"
        if not prev_phone:
            dx = f"({DXC}-{DXC - DXL}*{ease(XF, XF + 0.6)})"
            py = f"({PY}+{1100 - PY}*(1-{ease(XF, XF + 0.6)}))"
        if not next_phone:
            dx = f"({dx}+{DXC - DXL}*{ease(T - XF - 0.6, T - XF)})"
            py = f"({py}+{1100 - PY}*{ease(T - XF - 0.6, T - XF)})"
    f.append(f"[{still['bg']}:v]fps={FPS},format=yuva420p[bg]")
    f.append(f"[bg][desk]overlay=x='{dx}':y={DY}:eval=frame:shortest=1[l1]")
    f.append(f"[l1][{still['rim-d']}:v]overlay=x='{dx}-{DXL}':y=0:eval=frame[l2]")
    top = "l2"
    if phone:
        f.append(f"[{ip}:v]setpts=(PTS-STARTPTS)/{phone[1] / T:.4f},fps={FPS},scale={PW}:{PH}:flags=lanczos,setsar=1,format=yuva420p[pv]")
        f.append(f"[{still['mask-p']}:v]format=gray[mp];[pv][mp]alphamerge[ph]")
        f.append(f"[l2][ph]overlay=x={PX}:y='{py}':eval=frame:eof_action=repeat[l3]")
        f.append(f"[l3][{still['rim-p']}:v]overlay=x=0:y='{py}-{PY}':eval=frame[l4]")
        top = "l4"
    f.append(f"[{top}][{still['granny']}:v]overlay=0:0[l5]")
    f.append(f"[{still[f'say-{line}']}:v]format=rgba,fade=in:st={XF + 0.05}:d=0.35:alpha=1[say]")
    f.append("[l5][say]overlay=0:0[v]")
    run(args + ["-filter_complex", ";".join(f), "-map", "[v]", "-t", f"{T:.3f}", *ENC, out])
    return out


def main():
    global SECTIONS
    short = len(os.sys.argv) > 1 and os.sys.argv[1] == "short"
    if short:
        SECTIONS = SHORT
    # the post's title, cut from the first recording, for the "your name on it" part
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1.0", "-i", WIN, "-frames:v", "1", "-vf", "crop=1280:160:600:642", png("title-crop")])
    parts, lens = [], []
    for i, s in enumerate(SECTIONS):
        prev_phone = i > 0 and has_phone(SECTIONS[i - 1])
        next_phone = i + 1 < len(SECTIONS) and has_phone(SECTIONS[i + 1])
        parts.append(render(i, s, prev_phone, next_phone))
        lens.append(length(s))
        print("section", i, s[1], f"{lens[-1]:.1f} s", flush=True)
    # join everything with crossfades
    args = ["ffmpeg", "-y", "-loglevel", "error"]
    for p in parts:
        args += ["-i", p]
    f, cur, acc = [], "0:v", lens[0]
    starts = [0.0]
    for k in range(1, len(parts)):
        off = acc - XF
        starts.append(off)
        f.append(f"[{cur}][{k}:v]xfade=transition=fade:duration={XF}:offset={off:.3f}[j{k}]")
        cur, acc = f"j{k}", off + lens[k]
    total, close_at = acc, starts[-1]
    # music: the track from its start, crossfading into its own ending so that its last chord (84.0 s
    # into the track) lands as the end card arrives and rings out over it
    hit, lead, xm = 84.0, 6.0, 1.0
    head = close_at + 0.3 - lead + xm
    f.append(f"[{len(parts)}:a]asplit[m1][m2]")
    f.append(f"[m1]atrim=0:{head:.3f},asetpts=PTS-STARTPTS[a1]")
    f.append(f"[m2]atrim=start={hit - lead:.3f},asetpts=PTS-STARTPTS[a2]")
    f.append(f"[a1][a2]acrossfade=d={xm}:c1=tri:c2=tri,atrim=0:{total:.2f},volume=0.9[a]")
    out = os.path.join(HL, "draft-short.mp4" if short else "draft.mp4")
    run(args + ["-i", MUSIC, "-filter_complex", ";".join(f), "-map", f"[{cur}]", "-map", "[a]", *ENC, "-c:a", "aac", "-b:a", "192k", "-t", f"{total:.2f}", out])
    # a comfortable level for music with no voice over it (YouTube plays music-only videos loud)
    mixed = out.replace(".mp4", "-mix.mp4")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", out, "-c:v", "copy", "-af", "loudnorm=I=-19:TP=-2:LRA=9", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", mixed])
    print(f"draft: {mixed} ({total:.1f} s, end card at {close_at:.1f} s)")


if __name__ == "__main__":
    main()
