"""Original music for the showreel, made from sine waves and noise, so it needs no licence. 120 beats a minute, 60 seconds. Usage: python3 music.py out.wav"""
import sys, wave
import numpy as np
R = 44100; N = 60 * R; t = np.arange(N) / R; rng = np.random.default_rng(7)
left, right = np.zeros(N), np.zeros(N)
note = lambda n: 440 * 2 ** ((n - 69) / 12)
def put(sound, at, gain=1.0, pan=0.0):
    i = int(at * R); s = sound[:max(0, N - i)]
    left[i:i + len(s)] += s * gain * (1 - max(0, pan)); right[i:i + len(s)] += s * gain * (1 + min(0, pan))
def tone(f, d, bright=6, fall=1.5):
    x = np.arange(int(d * R)) / R
    return sum(np.sin(2 * np.pi * f * k * x + k) / k ** fall for k in range(1, bright + 1) if f * k < 15000)
def shape(s, a, r):
    e = np.ones(len(s)); a, r = int(a * R), int(r * R); e[:a] = np.linspace(0, 1, a); e[-r:] *= np.linspace(1, 0, r) ** 2; return s * e
chords = [(45, (57, 60, 64, 71)), (41, (57, 60, 65, 72)), (48, (55, 60, 64, 71)), (43, (55, 59, 62, 69))]
kick_x = np.arange(int(.32 * R)) / R
kick = np.sin(2 * np.pi * (46 * kick_x + 9 * (1 - np.exp(-kick_x * 26)) / 2)) * np.exp(-kick_x * 11)
def noise(d, fall, high=True):
    n = rng.standard_normal(int(d * R)); n = np.diff(n, prepend=0) if high else np.convolve(n, np.ones(9) / 9, 'same')
    return n * np.exp(-np.arange(len(n)) / R * fall)
START, END = 5.0, 56.0
# chords, with a dip on every beat once the rhythm runs
pump = np.ones(N); beat = (t % .5) / .5; on = (t >= START) & (t < END); pump[on] = .35 + .65 * np.clip(beat[on] * 1.8, 0, 1)
for bar in range(15):
    root, high = chords[bar % 4]; at = bar * 4
    for n in high:
        for detune, pan in ((.997, -.6), (1.003, .6)): put(shape(tone(note(n) * detune, 4.3, 5, 1.8), .5 if bar else 1.6, .5), at, .036, pan)
left *= pump; right *= pump
for k in range(int(START / .5), int(END / .5)):
    at = k * .5; root, high = chords[int(at // 4) % 4]
    put(kick, at, .62)
    for half in (.125, .25, .375): put(shape(tone(note(root - 12 if half != .375 else root), .12, 7, 1.2), .004, .06), at + half, .15)
    if at >= 11.5: put(noise(.06, 70), at + .25, .05, .25)
    if at >= 11.5 and k % 2: put(noise(.2, 22, False), at, .16)
    if at >= 17.5: put(noise(.03, 130), at + .125, .025, -.3); put(noise(.03, 130), at + .375, .025, -.3)
for k in range(int(11.5 / .25), int(END / .25)):
    at = k * .25; high = chords[int(at // 4) % 4][1]; n = high[(k * 3) % 4] + 12 * (1 + (k % 8 == 5))
    s = shape(tone(note(n), .3, 4, 1.7), .003, .28)
    for echo, gain, pan in ((0, .05, 0), (.375, .024, -.7), (.75, .012, .7)): put(s, at + echo, gain, pan)
# a rise into the first project, and a hit whenever a project begins
rise = rng.standard_normal(int(2 * R)); rise = np.diff(rise, prepend=0) * np.linspace(0, 1, len(rise)) ** 3; put(rise, 3, .07)
for at in (5, 11.5, 17.5, 23.5, 28, 34, 40, 45.5, 49.5, 53, 56): put(noise(1.1, 4.5, False), at, .09); put(kick * 1.0, at, .25)
put(shape(tone(note(33), 4, 8, 1.4), .01, 3.2), 56, .2)
mix = np.stack([left, right], 1); mix *= np.minimum(1, (60 - t) / 1.6)[:, None]
mix = np.tanh(mix * 1.5); mix /= np.abs(mix).max() / .89
with wave.open(sys.argv[1], 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(R); f.writeframes((mix * 32767).astype('<i2').tobytes())
