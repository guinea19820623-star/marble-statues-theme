# Venus maps: casts orthographic rays at the scan and writes, per pixel, the
# mask, depth, camera-space normal (smooth) and ambient occlusion, as float32
# .bin files plus a json, and a shaded preview PNG.
import bpy, numpy as np, sys, math, json, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
stl, out, H, yaw = a[0], a[1], int(a[2]), float(a[3])
ao_rays = int(a[4]) if len(a) > 4 else 0
pitch = float(a[5]) if len(a) > 5 else 0.0
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.stl_import(filepath=stl)
ob = bpy.context.selected_objects[0]
me = ob.data
nv = len(me.vertices)
co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(np.float64)
me.calc_loop_triangles() if hasattr(me, 'calc_loop_triangles') else None
nt = len(me.polygons)
tri = np.empty(nt * 3, np.int32); me.polygons.foreach_get('vertices', tri); tri = tri.reshape(-1, 3)
# smooth vertex normals (area weighted)
fn = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
vn = np.zeros_like(co)
for k in range(3): np.add.at(vn, tri[:, k], fn)
vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
bvh = BVHTree.FromPolygons([Vector(v) for v in co], tri.tolist())
lo, hi = co.min(0), co.max(0); c = (lo + hi) / 2
y = math.radians(yaw); p = math.radians(pitch)
fwd = np.array([math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), -math.sin(p)])  # view direction (into the scene)
right = np.array([math.cos(y), -math.sin(y), 0.0])
up = np.cross(right, fwd)
R = np.linalg.norm(hi - lo) / 2
height = (hi - lo)[2] * 1.02
scale = height / H  # world units per pixel
# width: project bbox corners on right
corners = np.array([[x, yy, z] for x in (lo[0], hi[0]) for yy in (lo[1], hi[1]) for z in (lo[2], hi[2])])
pr = (corners - c) @ right; pu = (corners - c) @ up
Wd = int(math.ceil((pr.max() - pr.min()) * 1.04 / scale)); Hd = int(math.ceil((pu.max() - pu.min()) * 1.02 / scale))
x0 = (pr.max() + pr.min()) / 2 - Wd * scale / 2; u0 = (pu.max() + pu.min()) / 2 + Hd * scale / 2
mask = np.zeros((Hd, Wd), np.float32); depth = np.zeros((Hd, Wd), np.float32)
nrm = np.zeros((Hd, Wd, 3), np.float32); hitp = np.zeros((Hd, Wd, 3), np.float64); fidx = -np.ones((Hd, Wd), np.int64)
F = Vector(fwd)
for j in range(Hd):
    for i in range(Wd):
        o = c + right * (x0 + (i + 0.5) * scale) + up * (u0 - (j + 0.5) * scale) - fwd * (R * 2)
        loc, n, idx, d = bvh.ray_cast(Vector(o), F)
        if loc is not None:
            mask[j, i] = 1; depth[j, i] = d - R * 2; fidx[j, i] = idx; hitp[j, i] = loc
m = mask > 0
# barycentric smooth normals
P = hitp[m]; T = tri[fidx[m]]
A, B, C = co[T[:, 0]], co[T[:, 1]], co[T[:, 2]]
v0, v1, v2 = B - A, C - A, P - A
d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
den = d00 * d11 - d01 * d01 + 1e-18
bv = (d11 * d20 - d01 * d21) / den; bw = (d00 * d21 - d01 * d20) / den; bu = 1 - bv - bw
N = vn[T[:, 0]] * bu[:, None] + vn[T[:, 1]] * bv[:, None] + vn[T[:, 2]] * bw[:, None]
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
flip = (N @ fwd) > 0  # facing away: flip (scan winding)
N[flip] *= -1
cam = np.stack([N @ right, N @ up, -(N @ fwd)], 1)
nrm[m] = cam
ao = np.ones((Hd, Wd), np.float32)
if ao_rays > 0:
    rng = np.random.default_rng(1)
    Nw = N; Pw = P
    acc = np.zeros(len(Pw))
    reach = height * 0.12
    for k in range(ao_rays):
        u1, u2 = rng.random(len(Pw)), rng.random(len(Pw))
        r = np.sqrt(u1); th = 2 * math.pi * u2
        t1 = np.cross(Nw, np.where(np.abs(Nw[:, :1]) < 0.9, [[1, 0, 0]], [[0, 1, 0]]))
        t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(Nw, t1)
        dirs = t1 * (r * np.cos(th))[:, None] + t2 * (r * np.sin(th))[:, None] + Nw * np.sqrt(1 - u1)[:, None]
        org = Pw + Nw * scale * 0.5
        hit = np.zeros(len(Pw))
        for q in range(len(Pw)):
            loc = bvh.ray_cast(Vector(org[q]), Vector(dirs[q]), reach)[0]
            if loc is not None: hit[q] = 1
        acc += hit
    ao[m] = 1 - acc / ao_rays
for name, arr in [('mask', mask), ('depth', depth), ('ao', ao)]:
    arr.astype('<f4').tofile(os.path.join(out, name + '.bin'))
nrm.astype('<f4').tofile(os.path.join(out, 'normal.bin'))
json.dump({'w': Wd, 'h': Hd, 'scale': scale, 'yaw': yaw, 'pitch': pitch, 'aoRays': ao_rays}, open(os.path.join(out, 'meta.json'), 'w'))
# preview: key light from upper left front
L = np.array([-0.5, 0.6, 0.62]); L /= np.linalg.norm(L)
sh = np.clip((nrm @ L), 0, 1) * 0.85 + 0.15
sh = sh * (0.4 + 0.6 * ao)
sh[~m] = 0.08
img = bpy.data.images.new('pv', Wd, Hd)
px = np.zeros((Hd, Wd, 4), np.float32); px[..., :3] = sh[..., None]; px[..., 3] = 1
img.pixels.foreach_set(px[::-1].ravel())
img.filepath_raw = os.path.join(out, 'preview.png'); img.file_format = 'PNG'; img.save()
print('done', Wd, Hd, 'hits', int(m.sum()))
