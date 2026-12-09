#!/usr/bin/env python3
"""Cuts the highlight video from the screen recordings: each section is one or more pieces of a
recording, sped up a little, shown in the rounded frame on the warm background with its caption,
then the sections are joined and laid over the music.

    python3 tools/video/cut.py            writes ~/Movies/TaffyTown/hl/draft.mp4
Needs the PNGs from tools/video/cards.mjs.
"""
import glob
import os
import subprocess

HL = os.path.expanduser("~/Movies/TaffyTown/hl")
MUSIC = os.path.expanduser("~/Movies/TaffyTown/music-big-day-out.mp3")
FPS = 30
X, Y, W, H = 297, 196, 1326, 860  # the frame, as in cards.mjs
LX = 70  # the frame's left edge when a phone stands beside it
PX, PW = 1460, 398  # the phone, as in cards.mjs


def rec(pattern):
    """A recording on the Desktop (macOS puts a narrow space before PM in the name)."""
    hits = sorted(glob.glob(os.path.expanduser(f"~/Desktop/{pattern}")))
    if not hits:
        raise SystemExit(f"recording not found: {pattern}")
    return hits[0]


WIN = rec("Screen Recording 2026-12-08 at 7.46.11*.mov")  # windowed: the feed card and a van leaving
FULL = rec("full screen d1*.mov")  # full screen: the farm (D2-D4)
LAB = rec("full screen d8*.mov")  # full screen: Lab, taste test, Market, Rush (D5-D8)
LAND = rec("full screen buy*.mov")  # full screen: buying a plot
PHONE = sorted(glob.glob(os.path.expanduser("~/Downloads/ScreenRecording_12-08-2026 7-58-04*.MP4")))[0]  # the phone, in the Reddit app

# (card, pieces[, phone]): pieces is a list of (recording, start s, length s, speed) shown in the frame
# under the caption card, or a number of seconds to hold a full-screen card. phone is (start s, length s)
# of the phone recording, played beside the desktop at whatever speed makes it end with it.
SECTIONS = [
    ("open", 3.0),
    ("c-play", [(WIN, 5.0, 9.5, 1.5)], (16.0, 9.5)),
    ("c-farm", [(FULL, 15.0, 6.0, 1.2)]),
    ("c-grow", [(FULL, 25.0, 6.0, 1.3), (FULL, 36.0, 6.5, 1.3)], (36.0, 12.5)),
    ("c-vans", [(FULL, 43.5, 8.5, 1.2), (WIN, 127.0, 3.2, 1.0)], (119.0, 13.0)),
    ("twist", 1.6),
    ("c-lab", [(LAB, 8.0, 8.0, 1.6), (LAB, 19.0, 5.0, 1.3), (LAB, 24.0, 5.0, 1.6), (LAB, 55.0, 7.0, 1.6)], (132.0, 23.0)),
    ("c-vote", [(LAB, 62.0, 12.0, 1.5)], (156.0, 12.0)),
    ("name", 3.2),
    ("c-market", [(LAB, 86.0, 7.0, 1.6), (LAB, 101.0, 4.5, 1.5)]),
    ("c-land", [(LAND, 0.5, 8.0, 1.8)]),
    ("c-rush", [(LAB, 117.0, 7.0, 1.4), (LAB, 128.0, 15.0, 2.5)], (178.0, 22.0)),
    ("close", 4.0),
]


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(" ".join(cmd))
        print(r.stderr[-3000:])
        raise SystemExit(1)


def card(name):
    return os.path.join(HL, f"{name}.png")


def section(i, caption, pieces, phone=None):
    out = os.path.join(HL, f"s{i:02d}.mp4")
    if not isinstance(pieces, list):  # a full-screen card, popping in from white
        layers = [card("bg"), card(caption)]
        run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-t", str(pieces), "-i", layers[0], "-loop", "1", "-t", str(pieces), "-i", layers[1],
             "-filter_complex", f"[0][1]overlay,fps={FPS},scale=1920:1080,fade=in:st=0:d=0.3:color=white,format=yuv420p",
             "-c:v", "libx264", "-crf", "17", "-preset", "medium", out])
        return out
    args = ["ffmpeg", "-y", "-loglevel", "error"]
    for src, start, length, _ in pieces:
        args += ["-ss", str(start), "-t", str(length), "-i", src]
    n = len(pieces)
    total = sum(length / speed for _, _, length, speed in pieces)
    if phone:
        args += ["-ss", str(phone[0]), "-t", str(phone[1]), "-i", PHONE]
    args += ["-loop", "1", "-i", card("bg"), "-loop", "1", "-i", card("mask2" if phone else "mask"),
             "-loop", "1", "-i", card("ring2" if phone else "ring"), "-loop", "1", "-i", card(caption)]
    ph = n if phone else None
    base = n + (1 if phone else 0)
    bg, mask, ring, cap = base, base + 1, base + 2, base + 3
    f = []
    for k, (_, _, _, speed) in enumerate(pieces):
        f.append(f"[{k}:v]setpts=(PTS-STARTPTS)/{speed},fps={FPS},scale={W}:{H}:flags=lanczos,setsar=1[p{k}]")
    f.append("".join(f"[p{k}]" for k in range(n)) + f"concat=n={n}:v=1:a=0[game]")
    # Everything that moves goes on one black canvas, which the mask cuts into rounded windows.
    f.append(f"color=c=black:s=1920x1080:r={FPS}[canvas]")
    f.append(f"[canvas][game]overlay={LX if phone else X}:{Y}:shortest=1[g1]")
    if phone:
        f.append(f"[{ph}:v]setpts=(PTS-STARTPTS)/{phone[1] / total:.4f},fps={FPS},scale={PW}:{H}:flags=lanczos,setsar=1[ph]")
        f.append(f"[g1][ph]overlay={PX}:{Y}:eof_action=repeat[g2]")
    else:
        f.append("[g1]null[g2]")
    f.append(f"[{mask}:v]format=gray[m]")
    f.append("[g2]format=yuva420p[ga];[ga][m]alphamerge[gm]")
    f.append(f"[{bg}:v]fps={FPS},format=yuv420p[b]")
    f.append(f"[b][gm]overlay=0:0:shortest=1[v1]")
    f.append(f"[v1][{ring}:v]overlay=0:0:shortest=1[v2]")
    f.append(f"[{cap}:v]format=rgba,fade=in:st=0.15:d=0.35:alpha=1[c]")
    f.append(f"[v2][c]overlay=0:0:shortest=1,format=yuv420p[v]")
    args += ["-filter_complex", ";".join(f), "-map", "[v]", "-t", f"{total:.3f}",
             "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-r", str(FPS), out]
    run(args)
    return out


def main():
    parts = []
    for i, (caption, pieces, *phone) in enumerate(SECTIONS):
        parts.append(section(i, caption, pieces, phone[0] if phone else None))
        print("section", i, caption)
    lst = os.path.join(HL, "list.txt")
    with open(lst, "w") as fh:
        fh.writelines(f"file '{p}'\n" for p in parts)
    silent = os.path.join(HL, "silent.mp4")
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", silent])
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", silent],
                               capture_output=True, text=True).stdout)
    out = os.path.join(HL, "draft.mp4")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-stream_loop", "1", "-i", MUSIC,
         "-filter_complex", f"[1:a]atrim=0:{dur:.2f},afade=t=in:st=0:d=0.3,afade=t=out:st={dur - 1.5:.2f}:d=1.5,volume=0.9[a]",
         "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", out])
    print(f"draft: {out} ({dur:.1f} s)")


if __name__ == "__main__":
    main()
