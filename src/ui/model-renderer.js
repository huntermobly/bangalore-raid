// Lightweight glTF 2.0 binary renderer for the supplied unlit, textured, node-animated models.
// No external scripts, CDN, or engine downloads are required.
import { ASSETS } from './assets.js';
const models = new Set(ASSETS.map((x) => x.id));
const cache = new Map();
const I = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const tr = (x, y, z) => {
  const m = I();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
};
function trs(p = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  let [x, y, z, w] = q,
    xx = x * x,
    yy = y * y,
    zz = z * z,
    xy = x * y,
    xz = x * z,
    yz = y * z,
    wx = w * x,
    wy = w * y,
    wz = w * z;
  return new Float32Array([
    (1 - 2 * (yy + zz)) * s[0],
    2 * (xy + wz) * s[0],
    2 * (xz - wy) * s[0],
    0,
    2 * (xy - wz) * s[1],
    (1 - 2 * (xx + zz)) * s[1],
    2 * (yz + wx) * s[1],
    0,
    2 * (xz + wy) * s[2],
    2 * (yz - wx) * s[2],
    (1 - 2 * (xx + yy)) * s[2],
    0,
    p[0],
    p[1],
    p[2],
    1,
  ]);
}
const rotate = (y) => trs(undefined, [0, Math.sin(y / 2), 0, Math.cos(y / 2)]);
const transform = (m, x, y, z) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];
const dims = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ctor = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array };
export function parseGLB(buf) {
  const v = new DataView(buf);
  if (v.getUint32(0, true) !== 0x46546c67 || v.getUint32(4, true) !== 2) throw Error('Unsupported GLB');
  const size = v.getUint32(12, true),
    json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, size))),
    bin = 28 + size;
  return { json, buf, bin };
}
function access(data, index) {
  const a = data.json.accessors[index],
    v = data.json.bufferViews[a.bufferView],
    C = ctor[a.componentType];
  return new C(data.buf, data.bin + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * dims[a.type]);
}
async function load(id) {
  if (!cache.has(id))
    cache.set(
      id,
      fetch('assets/models/' + id + '.glb')
        .then((r) => {
          if (!r.ok) throw Error('Model not available');
          return r.arrayBuffer();
        })
        .then(parseGLB),
    );
  return cache.get(id);
}
function bindShader(gl) {
  const shader = (type, src) => {
    let s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const v = shader(
      gl.VERTEX_SHADER,
      '#version 300 es\nin vec3 position;in vec2 uv;in vec4 tint;uniform mat4 matrix;out vec2 tex;out vec4 vertexTint;void main(){tex=uv;vertexTint=tint;gl_Position=matrix*vec4(position,1.0);}',
    ),
    f = shader(
      gl.FRAGMENT_SHADER,
      '#version 300 es\nprecision mediump float;in vec2 tex;in vec4 vertexTint;uniform sampler2D image;uniform vec4 factor;out vec4 color;void main(){color=texture(image,tex)*factor*vertexTint;if(color.a<0.04)discard;}',
    );
  let p = gl.createProgram();
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.deleteShader(v);
  gl.deleteShader(f);
  return p;
}
async function build(gl, data, animName) {
  const j = data.json,
    program = bindShader(gl),
    pos = gl.getAttribLocation(program, 'position'),
    uv = gl.getAttribLocation(program, 'uv'),
    tint = gl.getAttribLocation(program, 'tint'),
    matrix = gl.getUniformLocation(program, 'matrix'),
    factor = gl.getUniformLocation(program, 'factor');
  gl.useProgram(program);
  gl.vertexAttrib4f(tint, 1, 1, 1, 1);
  gl.uniform1i(gl.getUniformLocation(program, 'image'), 0);
  const textures = await Promise.all(
    (j.images || []).map(async (image) => {
      const b = j.bufferViews[image.bufferView],
        blob = new Blob([new Uint8Array(data.buf, data.bin + (b.byteOffset || 0), b.byteLength)], {
          type: image.mimeType,
        });
      const bmp = await createImageBitmap(blob);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      bmp.close();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }),
  );
  const white = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, white);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([255, 255, 255, 255]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const views = j.meshes.map((m) =>
    m.primitives.map((p) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      let buffers = [];
      const append = (attr, loc, count) => {
        if (attr == null) {
          gl.disableVertexAttribArray(loc);
          return;
        }
        const accessor = j.accessors[attr],
          a = access(data, attr),
          b = gl.createBuffer();
        buffers.push(b);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(
          loc,
          dims[accessor.type] || count,
          accessor.componentType,
          !!accessor.normalized,
          0,
          0,
        );
      };
      append(p.attributes.POSITION, pos, 3);
      append(p.attributes.TEXCOORD_0, uv, 2);
      append(p.attributes.COLOR_0, tint, 4);
      let index = access(data, p.indices),
        ib = gl.createBuffer();
      buffers.push(ib);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      let mat = j.materials[p.material] || {},
        base = mat.pbrMetallicRoughness || {},
        tex = textures[j.textures?.[base.baseColorTexture?.index]?.source] || white;
      return {
        vao,
        buffers,
        count: index.length,
        component: j.accessors[p.indices].componentType,
        texture: tex,
        factor: base.baseColorFactor || [1, 1, 1, 1],
        double: !!mat.doubleSided,
        transparent: mat.alphaMode === 'BLEND',
        box: j.accessors[p.attributes.POSITION],
        mode: p.mode ?? 4,
      };
    }),
  );
  const roots = j.scenes[j.scene || 0].nodes;
  let lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  function tree(nodes, cb, overrides = {}) {
    function visit(index, parent) {
      const n = j.nodes[index],
        o = overrides[index] || {},
        m = mul(
          parent,
          n.matrix || trs(o.translation || n.translation, o.rotation || n.rotation, o.scale || n.scale),
        );
      if (n.mesh != null) cb(n.mesh, m);
      for (const child of n.children || []) visit(child, m);
    }
    for (const r of nodes) visit(r, I());
  }
  tree(roots, (mesh, m) => {
    for (const p of views[mesh]) {
      const { min, max } = p.box;
      for (let x of [min[0], max[0]])
        for (let y of [min[1], max[1]])
          for (let z of [min[2], max[2]]) {
            let pt = transform(m, x, y, z);
            for (let n = 0; n < 3; n++) {
              lo[n] = Math.min(lo[n], pt[n]);
              hi[n] = Math.max(hi[n], pt[n]);
            }
          }
    }
  });
  const center = lo.map((l, i) => (l + hi[i]) / 2),
    width = Math.max(hi[0] - lo[0], hi[2] - lo[2]),
    height = hi[1] - lo[1],
    radius = Math.max(width, height, 0.01);
  const anim =
    j.animations?.find((a) => a.name === animName) ||
    j.animations?.find((a) => a.name === 'Idle') ||
    j.animations?.[0];
  const tracks =
    anim?.channels.map((ch) => {
      const sampler = anim.samplers[ch.sampler];
      return {
        node: ch.target.node,
        path: ch.target.path,
        input: access(data, sampler.input),
        output: access(data, sampler.output),
        size: dims[j.accessors[sampler.output].type],
        interpolation: sampler.interpolation,
      };
    }) || [];
  const duration = Math.max(0, ...tracks.map((t) => t.input[t.input.length - 1] || 0));
  function motion(time) {
    let o = {};
    if (!duration) return o;
    time %= duration;
    for (const t of tracks) {
      let i = 0;
      while (i < t.input.length - 2 && t.input[i + 1] < time) i++;
      let k = Math.min(i + 1, t.input.length - 1),
        ratio =
          t.input[k] === t.input[i]
            ? 0
            : Math.max(0, Math.min(1, (time - t.input[i]) / (t.input[k] - t.input[i])));
      if (t.interpolation === 'STEP') ratio = 0;
      const a = t.output.slice(i * t.size, (i + 1) * t.size),
        b = t.output.slice(k * t.size, (k + 1) * t.size);
      if (t.path === 'rotation' && a.reduce((s, x, i) => s + x * b[i], 0) < 0)
        for (let i = 0; i < b.length; i++) b[i] = -b[i];
      let v = Array.from(a, (x, n) => x + (b[n] - x) * ratio);
      if (t.path === 'rotation') {
        let l = Math.hypot(...v) || 1;
        v = v.map((x) => x / l);
      }
      (o[t.node] ??= {})[t.path] = v;
    }
    return o;
  }
  function frame(angle, w, h, time) {
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);
    let clip = I();
    const scale = 1.66 / Math.max(height, (width * h) / w, 0.01);
    clip[0] = (scale * h) / w;
    clip[5] = scale;
    clip[10] = -1 / (radius * 4);
    const world = mul(clip, mul(rotate(angle), tr(-center[0], -center[1], -center[2])));
    tree(
      roots,
      (mesh, m) => {
        gl.uniformMatrix4fv(matrix, false, mul(world, m));
        for (let p of views[mesh]) {
          if (p.double) gl.disable(gl.CULL_FACE);
          else {
            gl.enable(gl.CULL_FACE);
            gl.cullFace(gl.BACK);
          }
          gl.depthMask(!p.transparent);
          gl.uniform4fv(factor, p.factor);
          gl.bindTexture(gl.TEXTURE_2D, p.texture);
          gl.bindVertexArray(p.vao);
          gl.drawElements(p.mode, p.count, p.component, 0);
        }
      },
      motion(time),
    );
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
  return {
    frame,
    dispose() {
      for (let m of views)
        for (let p of m) {
          gl.deleteVertexArray(p.vao);
          p.buffers.forEach((b) => gl.deleteBuffer(b));
        }
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteTexture(white);
      gl.deleteProgram(program);
    },
  };
}
class RaidModel extends HTMLElement {
  connectedCallback() {
    if (this.running) return;
    this.running = true;
    this.angle = 0.08;
    this.offset = 0;
    this.canvas = this.querySelector('canvas');
    this.observe = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !this.loaded) this.start();
      this.visible = entries.some((e) => e.isIntersecting);
    });
    this.observe.observe(this);
    this.addEventListener('pointerdown', this.down);
    this.addEventListener('pointermove', this.move);
    this.addEventListener('pointerup', this.up);
    this.addEventListener('pointercancel', this.up);
  }
  down = (e) => {
    if (this.closest('button')) return;
    this.drag = e.clientX;
    this.setPointerCapture(e.pointerId);
  };
  move = (e) => {
    if (this.drag == null) return;
    this.offset += (e.clientX - this.drag) * 0.012;
    this.drag = e.clientX;
  };
  up = () => {
    this.drag = null;
  };
  async start() {
    this.loaded = true;
    const id = this.dataset.model;
    if (!models.has(id) || !this.canvas) return;
    // Pages opened from disk may not load model files, so they keep the picture.
    if (location.protocol === 'file:') return;
    try {
      const gl = this.canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
      });
      if (!gl) throw Error('WebGL2 unavailable');
      this.gl = gl;
      this.canvas.addEventListener(
        'webglcontextlost',
        (e) => {
          e.preventDefault();
          this.classList.remove('model-ready');
          cancelAnimationFrame(this.raf);
          this.renderer = null;
        },
        { once: true },
      );
      const data = await load(id);
      if (!this.running) return;
      const render = await build(gl, data, this.dataset.animation || 'Idle');
      if (!this.running) {
        render.dispose();
        return;
      }
      this.renderer = render;
      this.started = performance.now();
      const tick = (now) => {
        if (!this.running) return;
        if (this.visible !== false && !document.hidden && now - (this.lastDraw || 0) > 28) {
          this.lastDraw = now;
          const r = this.getBoundingClientRect(),
            d = Math.min(devicePixelRatio, 1.6),
            w = Math.min(768, Math.max(1, Math.round(r.width * d))),
            h = Math.min(768, Math.max(1, Math.round(r.height * d)));
          if (this.canvas.width !== w || this.canvas.height !== h) {
            this.canvas.width = w;
            this.canvas.height = h;
          }
          let t = (now - this.started) / 1000;
          render.frame(
            this.offset +
              (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.sin(t * 0.7) * 0.26),
            w,
            h,
            t,
          );
          if (!gl.isContextLost()) this.classList.add('model-ready');
        }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    } catch (e) {
      console.warn('Model preview uses artwork:', id, e.message);
      this.classList.remove('model-ready');
    }
  }
  disconnectedCallback() {
    this.running = false;
    this.observe?.disconnect();
    cancelAnimationFrame(this.raf);
    this.renderer?.dispose();
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
    this.removeEventListener('pointerdown', this.down);
    this.removeEventListener('pointermove', this.move);
    this.removeEventListener('pointerup', this.up);
    this.removeEventListener('pointercancel', this.up);
    this.loaded = false;
  }
}
customElements.define('raid-model', RaidModel);
