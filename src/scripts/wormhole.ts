// Renders the wormhole sketch into a canvas with WebGL1.
//
// - Pauses off-screen and in background tabs.
// - Draws one still frame and stops under prefers-reduced-motion.
// - Without WebGL it returns early and the CSS fallback image stays visible.
// - Sets data-ready on the canvas once the first frame is drawn (CSS fades it in).
// - Calls onLayout with the mouth's centre and radius (CSS px, from the canvas's
//   top-left) whenever they change, so the page can align things to the sketch.
import { FRAG } from './wormhole.frag';

const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';

/** Breakpoint where the mouth moves from the top-right corner to beside the copy. */
const WIDE = 860;

/** Mouth position on narrow screens, in CSS px from the canvas's top-right corner. Matches the CSS fallback. */
export const NARROW_MOUTH = { right: 52, top: 54, radius: 36 };

/** Mouth centre and radius in CSS px, measured from the canvas's top-left corner. */
export type MouthLayout = { x: number; y: number; radius: number };

export function startWormhole(canvas: HTMLCanvasElement, onLayout?: (mouth: MouthLayout) => void): void {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  // Full-screen triangle.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = {
    res: gl.getUniformLocation(prog, 'uRes'),
    center: gl.getUniformLocation(prog, 'uCenter'),
    radius: gl.getUniformLocation(prog, 'uRadius'),
    time: gl.getUniformLocation(prog, 'uTime'),
    tilt: gl.getUniformLocation(prog, 'uTilt'),
  };

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  let running = false;
  let visible = true;
  let raf = 0;
  const t0 = performance.now();

  function resize() {
    // Cap the backing resolution: the effect is soft, so full DPR is wasted fill-rate.
    const dpr = Math.min(devicePixelRatio || 1, 1.25);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl!.viewport(0, 0, w, h);
    gl!.uniform2f(u.res, w, h);
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const mouth: MouthLayout =
      cw >= WIDE
        ? // Right of the copy, vertically centred.
          { x: cw * 0.74, y: ch * 0.5, radius: Math.min(cw, ch) * 0.2 }
        : { x: cw - NARROW_MOUTH.right, y: NARROW_MOUTH.top, radius: NARROW_MOUTH.radius };
    // GL y is bottom-up and in device pixels (w/cw and h/ch are the actual scale).
    gl!.uniform2f(u.center, mouth.x * (w / cw), h - mouth.y * (h / ch));
    gl!.uniform1f(u.radius, mouth.radius * (h / ch));
    onLayout?.(mouth);
  }

  function frame(now: number) {
    tilt.x += (tilt.tx - tilt.x) * 0.05;
    tilt.y += (tilt.ty - tilt.y) * 0.05;
    gl!.uniform1f(u.time, 12 + (now - t0) / 1000); // start mid-animation so the still frame looks settled
    gl!.uniform2f(u.tilt, tilt.x, tilt.y);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduceMotion || !visible || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  resize();
  frame(t0); // one still frame immediately (also the reduced-motion frame)
  canvas.setAttribute('data-ready', '');
  start();

  new ResizeObserver(() => {
    resize();
    if (!running) frame(performance.now());
  }).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start();
    else stop();
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (!reduceMotion) {
    addEventListener(
      'pointermove',
      (e) => {
        tilt.tx = (e.clientX / innerWidth) * 2 - 1;
        tilt.ty = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
    canvas.removeAttribute('data-ready');
  });
}
