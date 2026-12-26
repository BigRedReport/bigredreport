// Fondo del menú: humo rojo que se retuerce despacio, brasas que suben y luces desenfocadas. Se calcula al momento, así que no se repite nunca (antes era un vídeo).
"use strict";
(function () {
  const BRR = window.BRR = window.BRR || {};
  const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
  const FS = `#version 300 es
precision highp float; in vec2 v; uniform float t; uniform float asp; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
const mat2 M=mat2(.80,.60,-.60,.80);
float f(vec2 p){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=M*p*2.03+17.7; a*=.5; } return s; }
void main(){ vec2 q=vec2(v.x*asp,v.y);
  /* el humo se empuja a sí mismo: dos vueltas de ruido que cambian con el tiempo */
  vec2 b=q*1.35+vec2(-t*.018,-t*.034), w=vec2(f(b+vec2(0.,t*.021)),f(b+vec2(5.2,1.3-t*.017))), w2=vec2(f(b+2.4*w+vec2(1.7,9.2+t*.026)),f(b+2.4*w+vec2(8.3,2.8-t*.023)));
  float s=f(b+2.6*w2), hi=pow(max(0.,1.-abs(2.*f(b*1.9+3.2*w2+t*.012)-1.)),3.);
  /* más encendido abajo a la izquierda y arriba a la derecha; el centro, oscuro, para que se lean los menús. Los focos respiran */
  float l1=length((q-vec2(.10+.05*sin(t*.11),.02))*vec2(.80,1.15)), l2=length((q-vec2(asp-.08+.05*cos(t*.09),1.02))*vec2(.85,1.05));
  float luz=(.95+.10*sin(t*.23)+.06*sin(t*.61))*exp(-l1*l1*2.1)+(.85+.10*sin(t*.19+2.))*exp(-l2*l2*2.4)+.13;
  float d=smoothstep(.30,.86,s), e=d*luz;
  vec3 c=vec3(.020,.004,.005)+vec3(.62,.035,.030)*e*1.25+vec3(1.,.16,.05)*pow(e,2.4)*1.1+vec3(1.,.30,.10)*hi*luz*luz*d*.55;
  c*=1.-.42*smoothstep(.35,.95,length((v-.5)*vec2(1.1,1.)))*(1.-luz*.6);
  c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)/200.;   /* grano: sin escalones de color */
  o=vec4(c,1.); }`;
  BRR.fondoMenu = function (box) {
    const cv = document.createElement('canvas'), ch = document.createElement('canvas'); for (const c of [cv, ch]) { c.setAttribute('aria-hidden', 'true'); box.appendChild(c); }
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }), g = ch.getContext('2d'); let U = null;
    const monta = () => { try { const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); }
        gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        U = { t: gl.getUniformLocation(pr, 't'), a: gl.getUniformLocation(pr, 'asp') }; } catch (e) { U = null; } };
    if (gl) { monta(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); U = null; }); cv.addEventListener('webglcontextrestored', monta); }
    // una brasa redonda y una luz desenfocada, pintadas una vez
    const punto = (n, paradas) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [k, q] of paradas) r.addColorStop(k, q); x.fillStyle = r; x.fillRect(0, 0, n, n); return c; };
    const BRASA = punto(32, [[0, 'rgba(255,236,190,1)'], [.18, 'rgba(255,176,80,1)'], [.42, 'rgba(255,90,24,.38)'], [1, 'rgba(255,40,10,0)']]), BOKEH = punto(128, [[0, 'rgba(255,120,40,.55)'], [.62, 'rgba(255,92,28,.50)'], [.84, 'rgba(255,70,20,.26)'], [1, 'rgba(255,50,10,0)']]);
    const R = Math.random, B = [], nace = (q, ya) => { const lejos = R(); Object.assign(q, { x: R() < .62 ? R() * .55 - .05 : R() * 1.05, y: ya ? R() * 1.1 : 1.02 + R() * .08, z: .35 + lejos * lejos * 1.4, v: .035 + R() * .075, f: R() * 6.28, w: .5 + R() * 1.6, l: 5 + R() * 9, e: ya ? R() * 8 : 0, p: 3 + R() * 9 }); return q; };
    for (let i = 0; i < 110; i++) B.push(nace({}, 1)); const L = Array.from({ length: 7 }, () => ({ x: R(), y: R(), r: .015 + R() * .05, vx: (R() - .3) * .012, vy: -.006 - R() * .014, f: R() * 6.28, k: .10 + R() * .30 }));
    let W = 0, H = 0, T = R() * 900, u = 0, raf = 0, activo = false;
    const mide = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const k = Math.min(1.5, window.devicePixelRatio || 1), A = Math.round(w * k), C = Math.round(h * k); if (A === W && C === H) return; W = ch.width = A; H = ch.height = C; const s = Math.min(1, 560 / w); cv.width = Math.max(2, Math.round(w * s)); cv.height = Math.max(2, Math.round(h * s)); };
    const paso = ms => { raf = activo ? requestAnimationFrame(paso) : 0; const dt = Math.min(.1, (ms - u) / 1000); if (dt < .030) return; u = ms; T += dt; mide(); if (!W) return;   // unas 30 imágenes por segundo: es ambiente, no hace falta más
      if (U) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform1f(U.t, T % 20000); gl.uniform1f(U.a, W / H); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (const q of L) { q.x += q.vx * dt; q.y += q.vy * dt; if (q.y < -.12 || q.x < -.12 || q.x > 1.12) { q.x = R(); q.y = 1.1; } const r = q.r * H * 2; g.globalAlpha = q.k * (.55 + .45 * Math.sin(T * .5 + q.f)); g.drawImage(BOKEH, q.x * W - r / 2, q.y * H - r / 2, r, r); }
      for (const q of B) { q.e += dt; q.y -= q.v * dt * (.7 + q.z * .5); q.x += (Math.sin(T * q.w + q.f) * .012 + .010 + Math.sin(T * .23 + q.y * 4) * .014) * dt * q.z * 1.6; if (q.y < -.03 || q.e > q.l) nace(q);
        const a = Math.min(1, q.e * 1.2, (q.l - q.e) * .7) * (.62 + .38 * Math.sin(T * q.p + q.f)); if (a <= .02) continue; const r = q.z * H * .011; g.globalAlpha = a; g.drawImage(BRASA, q.x * W - r / 2, q.y * H - r / 2, r, r); } g.globalAlpha = 1; };
    const F = { on(v) { if (v === activo) return; activo = v; if (v && !raf) { u = performance.now() - 40; raf = requestAnimationFrame(paso); } }, un: s => { T += s; u = performance.now() - 40; paso(performance.now()); } }; return F; };
})();
