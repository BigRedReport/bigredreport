# Simplificación de mallas por colapso de aristas con cuádricas (Garland-Heckbert), sin dependencias raras.
# simplify(V, F, objetivo) -> V2, F2. Respeta los bordes abiertos (para no comerse el contorno de cada pieza).
import heapq, numpy as np
def simplify(V, F, target, border_w=1000.0):
    V = np.asarray(V, float).copy(); F = [list(f) for f in F]; nv = len(V)
    vf = [set() for _ in range(nv)]
    for i, f in enumerate(F):
        for v in f: vf[v].add(i)
    alive = [True] * len(F); Q = np.zeros((nv, 4, 4))
    def plane(f):
        a, b, c = V[f[0]], V[f[1]], V[f[2]]; n = np.cross(b - a, c - a); l = np.linalg.norm(n)
        if l < 1e-12: return None, 0
        n /= l; return np.r_[n, -n @ a], l
    for f in F:
        p, area = plane(f)
        if p is None: continue
        K = np.outer(p, p) * area
        for v in f: Q[v] += K
    # bordes: aristas con una sola cara -> plano perpendicular con mucho peso
    ec = {}
    for i, f in enumerate(F):
        for k in range(3):
            e = tuple(sorted((f[k], f[(k + 1) % 3]))); ec.setdefault(e, []).append(i)
    for e, fs in ec.items():
        if len(fs) == 1:
            f = F[fs[0]]; p, _ = plane(f)
            if p is None: continue
            d = V[e[1]] - V[e[0]]; n = np.cross(d, p[:3]); l = np.linalg.norm(n)
            if l < 1e-12: continue
            n /= l; pp = np.r_[n, -n @ V[e[0]]]; K = np.outer(pp, pp) * border_w * (d @ d)
            Q[e[0]] += K; Q[e[1]] += K
    ver = [0] * nv
    def cost(a, b):
        Qs = Q[a] + Q[b]; best = None
        for x in (V[a], V[b], (V[a] + V[b]) / 2):
            h = np.r_[x, 1]; c = h @ Qs @ h
            if best is None or c < best[0]: best = (c, x)
        return best
    H = []
    for (a, b) in ec:
        c, x = cost(a, b); heapq.heappush(H, (c, a, b, ver[a], ver[b]))
    nf = sum(alive); remap = list(range(nv))
    def find(v):
        while remap[v] != v: remap[v] = remap[remap[v]]; v = remap[v]
        return v
    while nf > target and H:
        c, a, b, va, vb = heapq.heappop(H)
        if find(a) != a or find(b) != b or ver[a] != va or ver[b] != vb: continue
        _, x = cost(a, b)
        # no voltear caras
        ok = True
        for v, o in ((a, b), (b, a)):
            for fi in vf[v]:
                if not alive[fi] or o in F[fi]: continue
                f = F[fi]; P0 = [V[u] for u in f]; P1 = [x if u == v else V[u] for u in f]
                n0 = np.cross(P0[1] - P0[0], P0[2] - P0[0]); n1 = np.cross(P1[1] - P1[0], P1[2] - P1[0])
                if n0 @ n1 <= 0.2 * np.linalg.norm(n0) * np.linalg.norm(n1): ok = False; break
            if not ok: break
        if not ok: continue
        V[a] = x; Q[a] += Q[b]; remap[b] = a; ver[a] += 1
        for fi in list(vf[b]):
            if not alive[fi]: continue
            f = F[fi]
            if a in f: alive[fi] = False; nf -= 1; [vf[u].discard(fi) for u in f if u != b]; continue
            F[fi] = [a if u == b else u for u in f]; vf[a].add(fi)
        vf[b] = set()
        nb = set()
        for fi in vf[a]:
            if alive[fi]: nb.update(F[fi])
        nb.discard(a)
        for u in nb:
            c2, _ = cost(a, u); heapq.heappush(H, (c2, min(a, u), max(a, u), ver[min(a, u)], ver[max(a, u)]))
    keepF = [F[i] for i in range(len(F)) if alive[i]]
    used = sorted({v for f in keepF for v in f}); m = {v: i for i, v in enumerate(used)}
    return V[used], [[m[v] for v in f] for f in keepF]
