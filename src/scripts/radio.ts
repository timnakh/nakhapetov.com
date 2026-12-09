import { createLichPlayer } from './yt';

export {};

/* ------------------------------------------------------------------ visualizer */
// MilkDrop-style feedback visualizer. The YouTube iframe does not expose its audio,
// so "audio" here is a synthetic beat that breathes with play / pause.

const canvas = document.getElementById('viz') as HTMLCanvasElement;
const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: false, alpha: false }) as WebGLRenderingContext | null;

const QUAD_VS = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

const WARP_FS = `precision mediump float;varying vec2 uv;uniform sampler2D prev;
uniform float t,zoom,rot,warpA,warpF,decay,kal,mir,hue,bass,aspect;
vec3 hs(vec3 c,float a){const mat3 toY=mat3(.299,.596,.211,.587,-.274,-.523,.114,-.322,.312);
const mat3 toR=mat3(1.,1.,1.,.956,-.272,-1.106,.621,-.647,1.703);vec3 y=toY*c;float h=atan(y.z,y.y)+a;float ch=length(y.yz);
return toR*vec3(y.x,ch*cos(h),ch*sin(h));}
void main(){vec2 q=uv-.5;q.x*=aspect;
if(kal>.5){float a=atan(q.y,q.x),r=length(q),k=6.28318/kal;a=mod(a,k);a=abs(a-k*.5);q=vec2(cos(a),sin(a))*r;}
float z=zoom+bass*.025;float c=cos(rot),s=sin(rot);q=mat2(c,-s,s,c)*q/z;
q+=warpA*vec2(sin(q.y*warpF+t*1.3),cos(q.x*warpF*1.1-t*.9))*(.6+bass*.8);
q.x/=aspect;vec2 u=q+.5;
if(mir>.5)u=1.-abs(1.-mod(u,2.));
vec3 col=texture2D(prev,u).rgb*decay;col=hs(col,hue);col=max(col-.0025,0.);
gl_FragColor=vec4(col,1.);}`;

const WAVE_VS = `attribute float i;uniform float t,bass,mid,mode,N,aspect,spin,ps;varying float b;
void main(){float f=i/N;float a=f*6.28318;vec2 p;
if(mode<.5){float r=.22+.07*sin(a*5.+t*2.)*(.4+mid)+.09*bass*sin(a*3.-t);p=vec2(cos(a),sin(a))*r;}
else if(mode<1.5){p=.36*vec2(sin(3.*a+t*.7),sin(4.*a+t*.53))*(.55+bass*.5);}
else if(mode<2.5){float x=f*2.-1.;p=vec2(x*.9,.22*sin(x*6.+t*3.)*(.3+mid)+.12*sin(x*17.-t*5.)*bass);}
else{float r=f*.55;float an=f*22.+t*.8;p=vec2(cos(an),sin(an))*r*(1.+.35*bass);}
float c=cos(spin),s=sin(spin);p=mat2(c,-s,s,c)*p;p.x/=aspect;
b=.55+.45*sin(a*2.+t*3.);gl_PointSize=ps;gl_Position=vec4(p*2.,0.,1.);}`;

const WAVE_FS = `precision mediump float;uniform vec3 col;varying float b;void main(){gl_FragColor=vec4(col*b,1.);}`;

const OUT_FS = `precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform vec2 px;uniform float t,scan;
void main(){vec3 c=texture2D(tex,uv).rgb;
vec3 g=(texture2D(tex,uv+vec2(px.x*3.,0.)).rgb+texture2D(tex,uv-vec2(px.x*3.,0.)).rgb+texture2D(tex,uv+vec2(0.,px.y*3.)).rgb+texture2D(tex,uv-vec2(0.,px.y*3.)).rgb)*.25;
c+=g*.45;vec2 d=uv-.5;c*=1.-dot(d,d)*1.1;
c*=1.-scan*(.5+.5*sin(gl_FragCoord.y*3.14159))*.22;
c=pow(c,vec3(.9));gl_FragColor=vec4(c,1.);}`;

type Preset = { name: string; zoom: number; rot: number; warpA: number; warpF: number; decay: number; kal: number; mir: number; hue: number; mode: number; spin: number; c1: [number, number, number]; c2: [number, number, number]; pts: number };

const PRESETS: Preset[] = [
  { name: 'Crypt Tunnel', zoom: 1.035, rot: 0.006, warpA: 0.006, warpF: 9, decay: 0.975, kal: 0, mir: 0, hue: 0.004, mode: 0, spin: 0.2, c1: [0.6, 0.4, 1], c2: [0.2, 0.9, 0.8], pts: 0 },
  { name: 'Lich Mandala', zoom: 1.012, rot: -0.01, warpA: 0.01, warpF: 7, decay: 0.965, kal: 6, mir: 0, hue: 0.006, mode: 1, spin: 0.35, c1: [1, 0.55, 0.2], c2: [0.8, 0.3, 1], pts: 0 },
  { name: 'Phosphor Sea', zoom: 0.99, rot: 0.002, warpA: 0.018, warpF: 5, decay: 0.982, kal: 0, mir: 1, hue: -0.003, mode: 2, spin: 0, c1: [0.2, 1, 0.5], c2: [0.1, 0.5, 1], pts: 0 },
  { name: 'Ember Spiral', zoom: 1.02, rot: 0.02, warpA: 0.004, warpF: 12, decay: 0.97, kal: 0, mir: 0, hue: 0.002, mode: 3, spin: 0.6, c1: [1, 0.4, 0.1], c2: [1, 0.85, 0.4], pts: 3 },
  { name: 'Frost Glass', zoom: 1.006, rot: -0.004, warpA: 0.012, warpF: 14, decay: 0.978, kal: 8, mir: 0, hue: -0.005, mode: 0, spin: -0.3, c1: [0.5, 0.8, 1], c2: [0.9, 0.95, 1], pts: 2 },
  { name: 'Bone Garden', zoom: 0.985, rot: 0.012, warpA: 0.009, warpF: 6, decay: 0.972, kal: 4, mir: 1, hue: 0.008, mode: 1, spin: -0.5, c1: [0.7, 0.5, 1], c2: [0.4, 1, 0.9], pts: 0 },
  { name: 'Witch Light', zoom: 1.045, rot: -0.018, warpA: 0.007, warpF: 10, decay: 0.962, kal: 0, mir: 0, hue: 0.012, mode: 2, spin: 0.9, c1: [0.3, 1, 0.3], c2: [1, 0.3, 0.8], pts: 0 },
  { name: 'Deep Hearth', zoom: 1.015, rot: 0.004, warpA: 0.015, warpF: 4, decay: 0.98, kal: 0, mir: 0, hue: 0.003, mode: 3, spin: 0.15, c1: [1, 0.5, 0.15], c2: [0.6, 0.2, 0.9], pts: 2 },
];

let playing = false;
let presetIdx = Math.floor(Math.random() * PRESETS.length);
let from = { ...PRESETS[presetIdx] };
let to = PRESETS[presetIdx];
let blendStart = -999;
let lastSwitch = 0;
const BLEND = 5;
const toast = document.getElementById('toast')!;

export function nextPreset(dir = 1) {
  const now = performance.now() / 1000;
  from = current(now);
  presetIdx = (presetIdx + dir + PRESETS.length) % PRESETS.length;
  to = PRESETS[presetIdx];
  blendStart = now;
  lastSwitch = now;
  toast.textContent = `VIS · ${to.name}`;
  toast.classList.remove('show');
  void toast.offsetWidth;
  toast.classList.add('show');
}

function current(now: number): Preset {
  const k = Math.min(1, Math.max(0, (now - blendStart) / BLEND));
  const e = k * k * (3 - 2 * k);
  const L = (a: number, b: number) => a + (b - a) * e;
  const LC = (a: number[], b: number[]) => a.map((v, i) => L(v, b[i])) as [number, number, number];
  return {
    name: to.name, zoom: L(from.zoom, to.zoom), rot: L(from.rot, to.rot), warpA: L(from.warpA, to.warpA), warpF: L(from.warpF, to.warpF),
    decay: L(from.decay, to.decay), hue: L(from.hue, to.hue), spin: L(from.spin, to.spin), pts: e < 0.5 ? from.pts : to.pts,
    kal: e < 0.5 ? from.kal : to.kal, mir: e < 0.5 ? from.mir : to.mir, mode: e < 0.5 ? from.mode : to.mode,
    c1: LC(from.c1, to.c1), c2: LC(from.c2, to.c2),
  };
}

function noise(x: number) {
  return Math.sin(x * 1.7) * 0.5 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 7.3 + 2.1) * 0.2;
}

// synthetic audio: a soft 74 bpm pulse with accents, louder while the music plays
let energy = 0.2;
export const audio = { bass: 0, mid: 0, treble: 0, bars: new Array(16).fill(0) as number[] };
function updateAudio(t: number, dt: number) {
  energy += ((playing ? 1 : 0.18) - energy) * Math.min(1, dt * 0.8);
  const beat = (t * 74) / 60;
  const ph = beat % 1;
  const accent = Math.floor(beat) % 4 === 0 ? 1 : 0.6;
  const kick = Math.exp(-ph * 5.5) * accent;
  audio.bass += (kick * energy - audio.bass) * Math.min(1, dt * 18);
  audio.mid = (0.5 + 0.5 * noise(t * 0.6)) * energy;
  audio.treble = (0.5 + 0.5 * noise(t * 2.3 + 5)) * energy;
  for (let i = 0; i < audio.bars.length; i++) {
    const f = i / audio.bars.length;
    const wob = 0.5 + 0.5 * noise(t * (1.8 + f * 5) + i * 1.7);
    const target = energy * Math.min(1, Math.max(0.08, (1 - f * 0.8) * 0.75 * kick + 0.75 * wob * wob * (1 - f * 0.35) + 0.12));
    audio.bars[i] += (target - audio.bars[i]) * Math.min(1, dt * (target > audio.bars[i] ? 20 : 5));
  }
}

function compile(type: number, src: string) {
  const s = gl!.createShader(type)!;
  gl!.shaderSource(s, src);
  gl!.compileShader(s);
  if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) console.error(gl!.getShaderInfoLog(s));
  return s;
}
function program(vs: string, fs: string) {
  const p = gl!.createProgram()!;
  gl!.attachShader(p, compile(gl!.VERTEX_SHADER, vs));
  gl!.attachShader(p, compile(gl!.FRAGMENT_SHADER, fs));
  gl!.linkProgram(p);
  return p;
}

function startViz() {
  if (!gl) {
    document.body.classList.add('no-gl');
    return;
  }
  const warpP = program(QUAD_VS, WARP_FS);
  const waveP = program(WAVE_VS, WAVE_FS);
  const outP = program(QUAD_VS, OUT_FS);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const N = 512;
  const idx = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, idx);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: N + 1 }, (_, i) => i)), gl.STATIC_DRAW);

  let W = 0, H = 0, SW = 0, SH = 0;
  let tex: WebGLTexture[] = [], fb: WebGLFramebuffer[] = [];
  function alloc() {
    W = canvas.width = Math.floor(innerWidth * Math.min(devicePixelRatio, 1.5));
    H = canvas.height = Math.floor(innerHeight * Math.min(devicePixelRatio, 1.5));
    const sc = Math.min(1, 900 / Math.max(innerWidth, innerHeight));
    SW = Math.max(160, Math.floor(innerWidth * sc));
    SH = Math.max(120, Math.floor(innerHeight * sc));
    tex.forEach((t) => gl!.deleteTexture(t));
    fb.forEach((f) => gl!.deleteFramebuffer(f));
    tex = []; fb = [];
    for (let i = 0; i < 2; i++) {
      const t = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, t);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, SW, SH, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      const f = gl!.createFramebuffer()!;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, f);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, t, 0);
      gl!.clearColor(0, 0, 0, 1);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      tex.push(t); fb.push(f);
    }
  }
  alloc();
  addEventListener('resize', alloc);

  const U = (p: WebGLProgram, n: string) => gl!.getUniformLocation(p, n);
  let cur = 0;
  let last = performance.now() / 1000;
  const t0 = last;
  function quadDraw(p: WebGLProgram) {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, quad);
    const a = gl!.getAttribLocation(p, 'p');
    gl!.enableVertexAttribArray(a);
    gl!.vertexAttribPointer(a, 2, gl!.FLOAT, false, 0, 0);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
  }
  function frame() {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, now - last);
    last = now;
    const t = now - t0;
    updateAudio(t, dt);
    if (now - lastSwitch > 45 && playing) nextPreset(1);
    const P = current(now);
    const aspect = SW / SH;
    // warp previous frame into the other buffer
    const nxt = 1 - cur;
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fb[nxt]);
    gl!.viewport(0, 0, SW, SH);
    gl!.useProgram(warpP);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, tex[cur]);
    gl!.uniform1i(U(warpP, 'prev'), 0);
    gl!.uniform1f(U(warpP, 't'), t);
    gl!.uniform1f(U(warpP, 'zoom'), P.zoom);
    gl!.uniform1f(U(warpP, 'rot'), P.rot * (1 + audio.mid * 0.6));
    gl!.uniform1f(U(warpP, 'warpA'), P.warpA);
    gl!.uniform1f(U(warpP, 'warpF'), P.warpF);
    gl!.uniform1f(U(warpP, 'decay'), P.decay);
    gl!.uniform1f(U(warpP, 'kal'), P.kal);
    gl!.uniform1f(U(warpP, 'mir'), P.mir);
    gl!.uniform1f(U(warpP, 'hue'), P.hue);
    gl!.uniform1f(U(warpP, 'bass'), audio.bass);
    gl!.uniform1f(U(warpP, 'aspect'), aspect);
    quadDraw(warpP);
    // draw the wave on top
    gl!.useProgram(waveP);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, idx);
    const ai = gl!.getAttribLocation(waveP, 'i');
    gl!.enableVertexAttribArray(ai);
    gl!.vertexAttribPointer(ai, 1, gl!.FLOAT, false, 0, 0);
    gl!.uniform1f(U(waveP, 't'), t);
    gl!.uniform1f(U(waveP, 'bass'), audio.bass);
    gl!.uniform1f(U(waveP, 'mid'), audio.mid);
    gl!.uniform1f(U(waveP, 'mode'), P.mode);
    gl!.uniform1f(U(waveP, 'N'), N);
    gl!.uniform1f(U(waveP, 'aspect'), aspect);
    gl!.uniform1f(U(waveP, 'ps'), P.pts || 1.5);
    const k = 0.35 + 0.65 * Math.max(0.25, audio.treble);
    for (let r = 0; r < 2; r++) {
      const c = r === 0 ? P.c1 : P.c2;
      gl!.uniform1f(U(waveP, 'spin'), t * P.spin + r * Math.PI);
      gl!.uniform3f(U(waveP, 'col'), c[0] * k, c[1] * k, c[2] * k);
      gl!.drawArrays(P.pts ? gl!.POINTS : gl!.LINE_STRIP, 0, N + 1);
    }
    gl!.disable(gl!.BLEND);
    cur = nxt;
    // to screen
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, W, H);
    gl!.useProgram(outP);
    gl!.bindTexture(gl!.TEXTURE_2D, tex[cur]);
    gl!.uniform1i(U(outP, 'tex'), 0);
    gl!.uniform2f(U(outP, 'px'), 1 / SW, 1 / SH);
    gl!.uniform1f(U(outP, 't'), t);
    gl!.uniform1f(U(outP, 'scan'), 1);
    quadDraw(outP);
    drawBars();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ mini spectrum in the LCD */
const bars = document.getElementById('bars') as HTMLCanvasElement;
const bctx = bars.getContext('2d')!;
function drawBars() {
  const w = bars.width, h = bars.height;
  bctx.clearRect(0, 0, w, h);
  const n = audio.bars.length, bw = w / n;
  for (let i = 0; i < n; i++) {
    const v = Math.min(1, audio.bars[i]);
    const segs = Math.round(v * 8);
    for (let s = 0; s < segs; s++) {
      bctx.fillStyle = s > 6 ? '#ef4444' : s > 4 ? '#eab308' : '#22c55e';
      bctx.fillRect(i * bw + 1, h - (s + 1) * (h / 8) + 1, bw - 2, h / 8 - 2);
    }
  }
}

/* ------------------------------------------------------------------ player UI */
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const titleEl = $('#lcd-title');
const timeEl = $('#lcd-time');
const seek = $('#seek') as HTMLInputElement;
const vol = $('#vol') as HTMLInputElement;
let player: any = null;
let seeking = false;

function fmt(s: number) {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0');
}

function setTitle(t: string) {
  const text = `${t || 'LoFi Lich'}   ***   LOFI LICH RADIO   ***   `;
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  titleEl.innerHTML = `<span>${safe}</span><span>${safe}</span>`;
}

async function boot() {
  $('#boot').classList.add('gone');
  document.body.classList.add('live');
  setTitle('tuning in…');
  player = await createLichPlayer($('#yt'), {
    onState: (s) => {
      playing = s === 1;
      document.body.classList.toggle('is-playing', playing);
    },
    onTrack: (title) => setTitle(title),
  });
  try { player.playVideo(); } catch {}
  vol.value = String(player.getVolume?.() ?? 80);
  setInterval(() => {
    if (!player?.getCurrentTime) return;
    const c = player.getCurrentTime(), d = player.getDuration();
    timeEl.textContent = fmt(c);
    if (!seeking && d) seek.value = String((c / d) * 1000);
  }, 400);
}

$('#start').addEventListener('click', boot);
const act: Record<string, () => void> = {
  prev: () => player?.previousVideo(),
  play: () => player?.playVideo(),
  pause: () => (playing ? player?.pauseVideo() : player?.playVideo()),
  stop: () => player?.stopVideo(),
  next: () => player?.nextVideo(),
  shuffle: () => {
    const on = !$('[data-act="shuffle"]').classList.contains('on');
    $('[data-act="shuffle"]').classList.toggle('on', on);
    player?.setShuffle(on);
  },
  vis: () => nextPreset(1),
  full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()),
  hide: () => document.body.classList.toggle('ui-min'),
};
document.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => b.addEventListener('click', () => act[b.dataset.act!]?.()));
seek.addEventListener('input', () => (seeking = true));
seek.addEventListener('change', () => {
  seeking = false;
  const d = player?.getDuration?.();
  if (d) player.seekTo((Number(seek.value) / 1000) * d, true);
});
vol.addEventListener('input', () => player?.setVolume(Number(vol.value)));
canvas.addEventListener('dblclick', () => act.full());
canvas.addEventListener('click', () => nextPreset(1));

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); if (player) act.pause(); else boot(); }
  else if (k === 'n') act.next();
  else if (k === 'p') act.prev();
  else if (k === 'v') nextPreset(1);
  else if (k === 'f') act.full();
  else if (k === 'h') act.hide();
});

// windows: drag by title bar
document.querySelectorAll<HTMLElement>('.win').forEach((w) => {
  const bar = w.querySelector<HTMLElement>('.win-bar')!;
  bar.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const r = w.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    bar.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      w.style.left = Math.min(innerWidth - 60, Math.max(0, ev.clientX - dx)) + 'px';
      w.style.top = Math.min(innerHeight - 30, Math.max(0, ev.clientY - dy)) + 'px';
      w.style.right = 'auto';
      w.style.bottom = 'auto';
    };
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
});

// idle: hide cursor and back link
let idle: number | undefined;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = window.setTimeout(() => document.body.classList.add('idle'), 3500);
}
addEventListener('pointermove', wake);
wake();

startViz();
