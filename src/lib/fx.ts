// One WebGL2 pass chain for every filter in the app: photo layers, video preview and export.
import { isNeutral } from './store.ts'
import type { Fx } from './types.ts'

const VERT = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

// Gaussian along one axis. Textures are premultiplied, so transparent edges blur cleanly.
const BLUR = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex; uniform vec2 dir; uniform float sigma;
void main() {
  float stride = max(1.0, sigma * 3.0 / 32.0);
  vec4 sum = vec4(0.0); float total = 0.0;
  for (int i = -32; i <= 32; i++) {
    float d = float(i) * stride;
    float w = exp(-0.5 * d * d / (sigma * sigma));
    sum += texture(tex, uv + dir * d) * w; total += w;
  }
  o = sum / total;
}`

const COLOR = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex; uniform vec2 px;
uniform float exposure, brightness, contrast, saturation, hue, sharpen, vignette;
void main() {
  vec4 c = texture(tex, uv);
  if (sharpen > 0.0) {
    vec4 n = texture(tex, uv + vec2(px.x, 0)) + texture(tex, uv - vec2(px.x, 0))
           + texture(tex, uv + vec2(0, px.y)) + texture(tex, uv - vec2(0, px.y));
    c.rgb += (c.rgb * 4.0 - n.rgb) * sharpen;
  }
  if (c.a <= 0.0) { o = vec4(0.0); return; }
  vec3 r = c.rgb / c.a;
  r *= exp2(exposure);
  r += brightness * 0.5;
  r = (r - 0.5) * tan((min(contrast, 0.98) + 1.0) * 0.7853981634) + 0.5;
  vec3 k = vec3(0.57735026919);
  float ch = cos(hue), sh = sin(hue);
  r = r * ch + cross(k, r) * sh + k * dot(k, r) * (1.0 - ch);
  r = mix(vec3(dot(r, vec3(0.2126, 0.7152, 0.0722))), r, 1.0 + saturation);
  r *= 1.0 - vignette * smoothstep(0.35, 1.0, distance(uv, vec2(0.5)) * 1.41421356);
  o = vec4(clamp(r, 0.0, 1.0) * c.a, c.a);
}`

type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }
type Ctx = {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  blur: Prog
  color: Prog
  src: WebGLTexture
  ping: { tex: WebGLTexture; fb: WebGLFramebuffer }[]
}
let ctx: Ctx | null = null

function init(): Ctx {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
  if (!gl) throw new Error('This browser has no WebGL2, so filters are unavailable.')
  const program = (frag: string): Prog => {
    const p = gl.createProgram()
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, code)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Shader failed')
    const cache = new Map<string, WebGLUniformLocation | null>()
    return { p, u: (n) => (cache.has(n) ? cache.get(n)! : (cache.set(n, gl.getUniformLocation(p, n)), cache.get(n)!)) }
  }
  const texture = () => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR)
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE)
    return t
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  gl.bindVertexArray(gl.createVertexArray())
  const ping = [0, 1].map(() => ({ tex: texture(), fb: gl.createFramebuffer() }))
  return { canvas, gl, blur: program(BLUR), color: program(COLOR), src: texture(), ping }
}

/** Returns `source` untouched when there is nothing to do. The returned canvas is only valid until the next call. */
export function applyFx(source: TexImageSource & CanvasImageSource, w: number, h: number, fx: Fx): CanvasImageSource {
  if (isNeutral(fx) || w < 1 || h < 1) return source
  if (!ctx || ctx.gl.isContextLost()) ctx = init()
  const { gl, canvas, blur, color, src, ping } = ctx
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
    for (const { tex, fb } of ping) {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    }
  }
  gl.viewport(0, 0, w, h)
  gl.bindTexture(gl.TEXTURE_2D, src)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  if (fx.blur > 0) {
    gl.useProgram(blur.p)
    gl.uniform1f(blur.u('sigma'), fx.blur)
    for (const [i, dir] of [[0, [1 / w, 0]], [1, [0, 1 / h]]] as const) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ping[i].fb)
      gl.uniform2f(blur.u('dir'), dir[0], dir[1])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindTexture(gl.TEXTURE_2D, ping[i].tex)
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.useProgram(color.p)
  gl.uniform2f(color.u('px'), 1 / w, 1 / h)
  gl.uniform1f(color.u('exposure'), fx.exposure)
  gl.uniform1f(color.u('hue'), (fx.hue * Math.PI) / 180)
  for (const k of ['brightness', 'contrast', 'saturation', 'sharpen', 'vignette'] as const)
    gl.uniform1f(color.u(k), fx[k] / 100)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  return canvas
}
