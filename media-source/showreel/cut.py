"""Joins the scenes, footage, captions and music into the 60-second showreel. Usage: python3 cut.py <work folder> <folder with the 720p films> <folder with the header shots>"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
W, FILMS, SHOTS = (p.rstrip('/') + '/' for p in sys.argv[1:4]); ROOT = '../../'
FULL = 'scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1,fps=30'
frames = lambda n: ('frames', n)
# project: [(source, start, seconds, filter before scaling)]
reel = [
 ('hero', [(frames('hero'), 0, 5, '')]),
 ('fitxr', [('../fitxr/room-to-world.mp4', 1.35, 5, 'crop=1248:702:0:430'), ('../fitxr/world-loop.mp4', .5, 1.5, 'crop=1248:702:0:430')]),
 ('games', [(frames('games'), 0, 6, '')]),
 ('amundsen', [(ROOT + 'public/media/film/amundsen.mp4', 20.4, 2, ''), (ROOT + 'public/media/film/amundsen.mp4', 42.6, 2, ''), (ROOT + 'public/media/film/amundsen.mp4', 53.6, 2, '')]),
 ('dreal', [(frames('dreal'), 0, 4.5, '')]),
 ('canoe', [(FILMS + 'canoe.mp4', .8, 2, ''), (FILMS + 'canoe.mp4', 9.2, 1.5, ''), (FILMS + 'canoe.mp4', 13, 2.5, '')]),
 ('kontiki', [(SHOTS + 'kontiki-1.mp4', 0, 2, ''), (SHOTS + 'kontiki-2.mp4', .2, 2.5, ''), (SHOTS + 'kontiki-3.mp4', 0, 1.5, '')]),
 ('beatmodeon', [(FILMS + 'beatmodeon.mp4', 30.8, 1.5, ''), (FILMS + 'beatmodeon.mp4', 35.5, 1.5, ''), (FILMS + 'beatmodeon.mp4', 39.6, 2.5, '')]),
 ('delta', [('../glitch/delta-hostess.mp4', 1, 2, ''), (SHOTS + 'delta-3.mp4', 1, 2, '')]),
 ('selpak', [(FILMS + 'selpak.mp4', 8.3, 1.5, ''), (FILMS + 'selpak.mp4', 28.6, 2, '')]),
 ('eidsvoll', [('../glitch/eidsvoll-cook.mp4', 1.3, 3, 'crop=2200:1238:0:170')]),
 ('end', [(frames('end'), 0, 4, '')]),
]
def make(item):
    name, shots = item; args, graph = [], ''
    for i, (source, start, seconds, before) in enumerate(shots):
        args += ['-framerate', '30', '-i', f'{W}{source[1]}/%04d.jpg'] if isinstance(source, tuple) else ['-ss', str(start), '-i', source]
        graph += f"[{i}:v]{before + ',' if before else ''}{FULL},trim=end_frame={round(seconds * 30)},setpts=PTS-STARTPTS,format=yuv420p[s{i}];"
    total = sum(shot[2] for shot in shots); n = len(shots)
    graph += ''.join(f'[s{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[v]'
    if name != 'end':
        args += ['-loop', '1', '-framerate', '30', '-t', str(total), '-i', f'{W}caption-{name}.png']
        graph += f';[{n}:v]format=rgba,fade=in:st=0.15:d=0.3:alpha=1,fade=out:st={total - .3}:d=0.25:alpha=1[c];[v][c]overlay=shortest=1,format=yuv420p[v2]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args, '-filter_complex', graph, '-map', '[v2]' if name != 'end' else '[v]', '-an', '-r', '30', '-frames:v', str(round(total * 30)), '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', f'{W}part-{name}.mp4'], check=True)
with ThreadPoolExecutor(3) as pool: list(pool.map(make, reel))
open(W + 'parts.txt', 'w').write(''.join(f"file '{W}part-{name}.mp4'\n" for name, _ in reel))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', W + 'parts.txt', '-i', W + 'music.wav', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', '48000', '-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', W + 'showreel.mp4'], check=True)
