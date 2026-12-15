"""Camera matching: encontra a pose do violino 3D que reproduz o violino da fotografia.
Entrada: marcos do modelo (tools/violin-meta.json) e marcos clicados na foto (pixels da imagem hero).
Saída: rotação (quaternion), translação e FOV vertical da 'câmera da foto' -> src/config/match.json"""
import json, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
W, H = 1628, 2220
photo = {  # pixels na imagem assets/images/gabriel-hero.jpg
 'scrollTop': (973, 493, 0.7), 'nut': (962, 677, 1), 'fbEnd': (828, 1248, 1), 'bodyTop': (900, 967, 1),
 'upperL': (703, 1090, 0.8), 'upperR': (1057, 1090, 0.8), 'lowerL': (595, 1523, 0.8), 'lowerR': (1050, 1532, 0.8),
 'bridge': (820, 1378, 1), 'tailTop': (803, 1482, 0.8), 'bodyBottom': (808, 1707, 0.4),
}
meta = json.load(open('tools/violin-meta.json'))
L = meta['landmarks']
names = list(photo)
P = np.array([L[n] for n in names]); obs = np.array([photo[n][:2] for n in names]); w = np.array([photo[n][2] for n in names])
def proj(x, fov):
    R = Rot.from_rotvec(x[:3]); t = x[3:6]
    Q = R.apply(P) + t
    f = (H / 2) / np.tan(np.radians(fov) / 2)
    u = W / 2 + f * Q[:, 0] / (-Q[:, 2]); v = H / 2 - f * Q[:, 1] / (-Q[:, 2])
    return np.stack([u, v], 1)
best = None
for fov in [14, 18, 22, 26, 30, 36]:
    f = (H / 2) / np.tan(np.radians(fov) / 2)
    z0 = -f * 0.1 * 1  # escala aproximada: ~2.1 px/mm => 1 unidade(10cm) ~ 210 px
    dist = f / 210.0
    for yaw0 in [0, 0.3, -0.3]:
        x0 = np.array([0.35, yaw0, -0.17, 0, -0.5, -dist])
        r = least_squares(lambda x: ((proj(x, fov) - obs) * w[:, None]).ravel(), x0)
        err = np.sqrt(np.mean(np.sum(((proj(r.x, fov) - obs)) ** 2, 1)))
        if best is None or err < best[0]: best = (err, fov, r.x)
    print('fov', fov, 'rms px', round(err, 2))
err, fov, x = best
R = Rot.from_rotvec(x[:3])
print('BEST fov', fov, 'rms', err, 'euler xyz deg', R.as_euler('xyz', degrees=True), 't', x[3:])
pr = proj(x, fov)
for n, a, b in zip(names, obs, pr): print(f'{n:11s} obs {a} fit {np.round(b,1)}')
q = R.as_quat()  # x y z w
json.dump({'image': {'width': W, 'height': H}, 'fovY': fov, 'quaternion': q.tolist(), 'position': x[3:].tolist(), 'rmsPx': err}, open('src/config/match.json', 'w'), indent=1)
