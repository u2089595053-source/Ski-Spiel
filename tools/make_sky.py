"""Erzeugt assets/env.hdr (Beleuchtung) und assets/sky.jpg (Hintergrund) aus
rocky_ridge_puresky (Poly Haven, CC0). Aufruf: python3 make_sky.py <4k.hdr> <zielordner>"""
import sys
import numpy as np
from PIL import Image

SUN = np.array([0.88, 0.21, -0.40]); SUN /= np.linalg.norm(SUN)
SKY_K = 1.5  # Tonkurve sky.jpg: v = (x/(x+K))^(1/2.2); der Shader rechnet sie zurueck


def read(path):
    b = open(path, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i)
    r = b[i:j].split(); H, W = int(r[1]), int(r[3]); p = j + 1
    out = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        p += 4
        for c in range(4):
            x = 0
            while x < W:
                n = b[p]; p += 1
                if n > 128:
                    n -= 128; out[y, x:x + n, c] = b[p]; p += 1
                else:
                    out[y, x:x + n, c] = np.frombuffer(b, np.uint8, n, p); p += n
                x += n
    e = out[..., 3].astype(np.float32)
    return out[..., :3].astype(np.float32) * np.exp2(e - 136)[..., None] * (e > 0)[..., None]


def write(path, a):
    H, W, _ = a.shape; m = a.max(-1); f, e = np.frexp(np.maximum(m, 1e-9))
    s = (f * 256 / np.maximum(m, 1e-9))[..., None]
    px = np.concatenate([np.clip(a * s, 0, 255), (e + 128)[..., None]], -1).astype(np.uint8)
    open(path, 'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (H, W) + px.tobytes())


src, dst = sys.argv[1:3]
a = read(src); H, W, _ = a.shape
lum = a @ np.array([.2126, .7152, .0722], np.float32)
sy, sx = np.unravel_index(lum.argmax(), lum.shape)
print('Sonne im Bild: Hoehe %.1f Grad' % (90 - 180 * sy / H))
target = (np.arctan2(SUN[2], SUN[0]) / (2 * np.pi) + .5) * W
a = np.roll(a, int(round(target - sx)), 1)
# Sonne auf die Hoehe des Spiel-Lichts anheben (Zeilen dehnen)
el = (np.arange(H // 2)[::-1] + .5) / H * 180
sun0, sun1 = 90 - 180 * sy / H, np.degrees(np.arcsin(SUN[1]))
el0 = np.where(el < sun1, el / sun1 * sun0, sun0 + (el - sun1) / (90 - sun1) * (90 - sun0))
up = a[np.clip(((90 - el0) / 180 * H).astype(int), 0, H // 2 - 1)]
up = up / (up @ np.array([.2126, .7152, .0722], np.float32)).mean()
t = (up / (up + SKY_K)).clip(0, 1) ** (1 / 2.2)
Image.fromarray((t * 255 + .5).astype(np.uint8)).save(dst + '/sky.jpg', quality=84)
n = W // 512
e = np.minimum(up, 14).reshape(H // 2 // n, n, 512, n, 3).mean((1, 3))
ground = np.ones_like(e) * np.array([.62, .66, .78], np.float32)
write(dst + '/env.hdr', np.concatenate([e, ground], 0))
