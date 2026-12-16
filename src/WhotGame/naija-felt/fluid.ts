/* ============================================================
   NAIJA FELT — Stable-Fluids Liquid Reveal Engine (Vanilla WebGL)
   Sim 160^2, Dye 480^2, 18 Jacobi iters, diss 0.985, thresh 0.28+/-0.17
   Silver specular edge, refraction uv -= grad * 0.042 * (1 - m), slow sheen.
   ============================================================ */

interface ProgramBundle {
  p: WebGLProgram
  u: Record<string, WebGLUniformLocation | null>
}

interface FBO {
  tex: WebGLTexture
  fbo: WebGLFramebuffer
  w: number
  h: number
}

interface DoubleFBO {
  read: FBO
  write: FBO
  swap: () => void
}

const VERT = `
  precision highp float;
  attribute vec2 aPos;
  varying vec2 vUv; varying vec2 vL; varying vec2 vR; varying vec2 vT; varying vec2 vB;
  uniform vec2 texelSize;
  void main(){
    vUv = aPos * 0.5 + 0.5;
    vL = vUv - vec2(texelSize.x, 0.0); vR = vUv + vec2(texelSize.x, 0.0);
    vT = vUv + vec2(0.0, texelSize.y); vB = vUv - vec2(0.0, texelSize.y);
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`

const FS_ADVECT = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uVelocity; uniform sampler2D uSource;
  uniform vec2 texelSize; uniform float dt; uniform float dissipation;
  void main(){
    vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
    gl_FragColor = dissipation * texture2D(uSource, coord);
  }`

const FS_DIVERGENCE = `
  precision highp float;
  varying vec2 vL; varying vec2 vR; varying vec2 vT; varying vec2 vB;
  uniform sampler2D uVelocity;
  void main(){
    float L = texture2D(uVelocity, vL).x, R = texture2D(uVelocity, vR).x;
    float T = texture2D(uVelocity, vT).y, B = texture2D(uVelocity, vB).y;
    gl_FragColor = vec4(0.5*(R-L+T-B), 0.0, 0.0, 1.0);
  }`

const FS_PRESSURE = `
  precision highp float;
  varying vec2 vUv; varying vec2 vL; varying vec2 vR; varying vec2 vT; varying vec2 vB;
  uniform sampler2D uPressure; uniform sampler2D uDivergence;
  void main(){
    float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
    float divergence = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((L+R+B+T - divergence)*0.25, 0.0, 0.0, 1.0);
  }`

const FS_GRADSUB = `
  precision highp float;
  varying vec2 vUv; varying vec2 vL; varying vec2 vR; varying vec2 vT; varying vec2 vB;
  uniform sampler2D uPressure; uniform sampler2D uVelocity;
  void main(){
    float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
    vec2 velocity = texture2D(uVelocity, vUv).xy;
    velocity -= vec2(R-L, T-B);
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }`

const FS_SPLAT = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTarget;
  uniform float aspectRatio; uniform vec3 color; uniform vec2 point; uniform float radius;
  void main(){
    vec2 p = vUv - point; p.x *= aspectRatio;
    vec3 splat = exp(-dot(p,p)/radius) * color;
    gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + splat, 1.0);
  }`

const FS_CLEAR = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTexture; uniform float value;
  void main(){ gl_FragColor = value * texture2D(uTexture, vUv); }`

const FS_DISPLAY = `
  precision highp float;
  varying vec2 vUv; varying vec2 vL; varying vec2 vR; varying vec2 vT; varying vec2 vB;
  uniform sampler2D uWorld; uniform sampler2D uMask;
  uniform float uThresh; uniform float uSoft; uniform float uImgAspect; uniform float uScrAspect;
  uniform float uTime;
  vec2 coverUv(vec2 uv){
    if (uScrAspect > uImgAspect){
      float s = uImgAspect / uScrAspect;
      return vec2(uv.x, (uv.y - 0.5) * s + 0.5);
    } else {
      float s = uScrAspect / uImgAspect;
      return vec2((uv.x - 0.5) * s + 0.5, uv.y);
    }
  }
  void main(){
    float d  = texture2D(uMask, vUv).x;
    float dL = texture2D(uMask, vL).x, dR = texture2D(uMask, vR).x;
    float dT = texture2D(uMask, vT).x, dB = texture2D(uMask, vB).x;
    vec2 grad = vec2(dR - dL, dT - dB);
    float glen = length(grad);

    float m = smoothstep(uThresh - uSoft, uThresh + uSoft*0.55, d);

    vec2 uvW = coverUv(vUv - grad * 0.042 * (1.0 - m));
    vec3 col = texture2D(uWorld, uvW).rgb;

    col = mix(col, col * vec3(0.94, 1.0, 1.03), 0.16 * m);

    float spec = smoothstep(0.018, 0.14, glen);
    col += spec * vec3(0.82, 0.90, 1.0) * 0.38;

    col *= 1.0 - 0.10 * spec * (1.0 - m);

    float sweep = pow(max(0.0, sin((vUv.x * 1.35 + vUv.y * 0.95) * 3.14159 - uTime * 0.42)), 16.0);
    col += sweep * vec3(0.9, 0.95, 1.0) * 0.075;

    float alpha = clamp(m + spec * 0.30, 0.0, 1.0);
    gl_FragColor = vec4(col * alpha, alpha);
  }`

export function mountFluidReveal(canvas: HTMLCanvasElement, worldImageSrc: string): () => void {
  const ctxOpts: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
  }
  const gl2 = canvas.getContext('webgl2', ctxOpts)
  const isGL2 = Boolean(gl2)
  const gl: WebGLRenderingContext | null = gl2 || (canvas.getContext('webgl', ctxOpts) as WebGLRenderingContext | null)
  if (!gl) {
    canvas.style.display = 'none'
    return () => {}
  }

  let halfType: number
  let internalRG: number
  let internalR: number
  let ok = true

  if (isGL2 && gl2) {
    const floatExt = gl2.getExtension('EXT_color_buffer_float')
    const halfExt = gl2.getExtension('EXT_color_buffer_half_float')
    ok = Boolean(halfExt || floatExt)
    halfType = gl2.HALF_FLOAT
    internalRG = gl2.RG16F
    internalR = gl2.R16F
  } else {
    const hf = gl.getExtension('OES_texture_half_float')
    const lin = gl.getExtension('OES_texture_half_float_linear')
    ok = Boolean(hf && lin)
    halfType = hf ? hf.HALF_FLOAT_OES : gl.UNSIGNED_BYTE
    internalRG = gl.RGBA
    internalR = gl.RGBA
  }

  if (!ok) {
    canvas.style.display = 'none'
    return () => {}
  }

  const compile = (type: number, src: string): WebGLShader => {
    const s = gl.createShader(type)
    if (!s) throw new Error('Shader creation failed')
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) || 'Shader compile error'
      gl.deleteShader(s)
      throw new Error(log)
    }
    return s
  }

  const makeProgram = (vs: string, fs: string): ProgramBundle => {
    const p = gl.createProgram()
    if (!p) throw new Error('Program creation failed')
    const vsObj = compile(gl.VERTEX_SHADER, vs)
    const fsObj = compile(gl.FRAGMENT_SHADER, fs)
    gl.attachShader(p, vsObj)
    gl.attachShader(p, fsObj)
    gl.linkProgram(p)
    gl.deleteShader(vsObj)
    gl.deleteShader(fsObj)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p) || 'Program link error'
      gl.deleteProgram(p)
      throw new Error(log)
    }
    const u: Record<string, WebGLUniformLocation | null> = {}
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i)
      if (info) u[info.name] = gl.getUniformLocation(p, info.name)
    }
    return { p, u }
  }

  let disposed = false
  let rafId = 0
  let quadBuffer: WebGLBuffer | null = null
  let simW = 160
  let simH = 90
  let dyeW = 480
  let dyeH = 270
  let velocity: DoubleFBO
  let dye: DoubleFBO
  let pressure: DoubleFBO
  let divergence: FBO
  let texWorld: WebGLTexture | null = null
  let worldAspect = 1.5
  const progs: Record<string, ProgramBundle> = {}
  const fbosToCleanup: FBO[] = []

  const createFBO = (w: number, h: number, internal: number, format: number, type: number, filter: number): FBO => {
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const out = { tex, fbo, w, h }
    fbosToCleanup.push(out)
    return out
  }

  const createDoubleFBO = (w: number, h: number, internal: number, format: number, type: number, filter: number): DoubleFBO => {
    let a = createFBO(w, h, internal, format, type, filter)
    let b = createFBO(w, h, internal, format, type, filter)
    return {
      get read() { return a },
      get write() { return b },
      swap() { const t = a; a = b; b = t },
    }
  }

  const cleanupFBOs = () => {
    while (fbosToCleanup.length) {
      const f = fbosToCleanup.pop()!
      gl.deleteFramebuffer(f.fbo)
      gl.deleteTexture(f.tex)
    }
  }

  const blit = (target: FBO | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null)
    gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  const bindQuad = (prog: ProgramBundle) => {
    gl.useProgram(prog.p)
    const loc = gl.getAttribLocation(prog.p, 'aPos')
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  }

  const resize = () => {
    if (disposed) return
    cleanupFBOs()
    const isCoarse = window.matchMedia('(pointer: coarse)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1 : 2)
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr))
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr))
    const aspect = canvas.width / canvas.height
    const baseResolution = isCoarse ? 96 : 160
    simW = aspect >= 1 ? baseResolution : Math.max(16, Math.round(baseResolution * aspect))
    simH = aspect >= 1 ? Math.max(16, Math.round(baseResolution / aspect)) : baseResolution
    dyeW = simW * (isCoarse ? 2 : 3)
    dyeH = simH * (isCoarse ? 2 : 3)
    const fmt = isGL2 && gl2 ? gl2.RG : gl.RGBA
    const fmtR = isGL2 && gl2 ? gl2.RED : gl.RGBA
    velocity = createDoubleFBO(simW, simH, internalRG, fmt, halfType, gl.LINEAR)
    dye = createDoubleFBO(dyeW, dyeH, internalR, fmtR, halfType, gl.LINEAR)
    pressure = createDoubleFBO(simW, simH, internalR, fmtR, halfType, gl.NEAREST)
    divergence = createFBO(simW, simH, internalR, fmtR, halfType, gl.NEAREST)
  }

  const initGL = () => {
    quadBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
    progs.advect = makeProgram(VERT, FS_ADVECT)
    progs.div = makeProgram(VERT, FS_DIVERGENCE)
    progs.press = makeProgram(VERT, FS_PRESSURE)
    progs.grad = makeProgram(VERT, FS_GRADSUB)
    progs.splat = makeProgram(VERT, FS_SPLAT)
    progs.clear = makeProgram(VERT, FS_CLEAR)
    progs.display = makeProgram(VERT, FS_DISPLAY)
    resize()
  }

  const splat = (x: number, y: number, dx: number, dy: number, dyeAmt: number, radius: number) => {
    bindQuad(progs.splat)
    gl.uniform2f(progs.splat.u.texelSize, 1 / simW, 1 / simH)
    gl.uniform1i(progs.splat.u.uTarget, 0)
    gl.uniform1f(progs.splat.u.aspectRatio, canvas.width / canvas.height)
    gl.uniform2f(progs.splat.u.point, x, y)
    gl.uniform1f(progs.splat.u.radius, radius)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, velocity.read.tex)
    gl.uniform3f(progs.splat.u.color, dx, dy, 0)
    blit(velocity.write)
    velocity.swap()
    gl.bindTexture(gl.TEXTURE_2D, dye.read.tex)
    gl.uniform3f(progs.splat.u.color, dyeAmt, dyeAmt, dyeAmt)
    blit(dye.write)
    dye.swap()
  }

  const pointer = { x: 0.5, y: 0.5, dx: 0, dy: 0, moved: false, down: false }
  const onPointerMove = (e: PointerEvent) => {
    const nx = e.clientX / Math.max(1, window.innerWidth)
    const ny = 1 - e.clientY / Math.max(1, window.innerHeight)
    pointer.dx = (nx - pointer.x) * 5200
    pointer.dy = (ny - pointer.y) * 5200
    pointer.x = nx
    pointer.y = ny
    pointer.moved = true
  }
  const onPointerDown = (e: PointerEvent) => {
    pointer.x = e.clientX / Math.max(1, window.innerWidth)
    pointer.y = 1 - e.clientY / Math.max(1, window.innerHeight)
    pointer.down = true
  }
  const onResize = () => {
    if (texWorld && !disposed) resize()
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('resize', onResize)
  const onContextLost = (event: Event) => {
    event.preventDefault()
    canvas.style.display = 'none'
  }
  canvas.addEventListener('webglcontextlost', onContextLost)

  let lastT = performance.now()
  const step = (now: number) => {
    if (disposed || !texWorld) return
    const dt = Math.min((now - lastT) / 1000, 1 / 30)
    lastT = now
    gl.disable(gl.BLEND)

    if (pointer.moved) {
      const speed = Math.min(Math.hypot(pointer.dx, pointer.dy) / 5200, 1)
      splat(pointer.x, pointer.y, pointer.dx, pointer.dy, 0.14 + speed * 0.3, 0.0021)
      pointer.moved = false
    }
    if (pointer.down) {
      splat(pointer.x, pointer.y, 0, 0, 1.1, 0.0045)
      pointer.down = false
    }

    bindQuad(progs.advect)
    gl.uniform2f(progs.advect.u.texelSize, 1 / simW, 1 / simH)
    gl.uniform1i(progs.advect.u.uVelocity, 0)
    gl.uniform1i(progs.advect.u.uSource, 0)
    gl.uniform1f(progs.advect.u.dt, dt * 60 * 0.016)
    gl.uniform1f(progs.advect.u.dissipation, 0.994)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, velocity.read.tex)
    blit(velocity.write)
    velocity.swap()

    gl.uniform2f(progs.advect.u.texelSize, 1 / simW, 1 / simH)
    gl.uniform1i(progs.advect.u.uVelocity, 0)
    gl.uniform1i(progs.advect.u.uSource, 1)
    gl.uniform1f(progs.advect.u.dissipation, 0.985)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, velocity.read.tex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, dye.read.tex)
    blit(dye.write)
    dye.swap()

    bindQuad(progs.div)
    gl.uniform2f(progs.div.u.texelSize, 1 / simW, 1 / simH)
    gl.uniform1i(progs.div.u.uVelocity, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, velocity.read.tex)
    blit(divergence)

    bindQuad(progs.clear)
    gl.uniform1i(progs.clear.u.uTexture, 0)
    gl.uniform1f(progs.clear.u.value, 0.8)
    gl.bindTexture(gl.TEXTURE_2D, pressure.read.tex)
    blit(pressure.write)
    pressure.swap()

    bindQuad(progs.press)
    gl.uniform2f(progs.press.u.texelSize, 1 / simW, 1 / simH)
    gl.uniform1i(progs.press.u.uPressure, 0)
    gl.uniform1i(progs.press.u.uDivergence, 1)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, divergence.tex)
    const pressureIterations = window.matchMedia('(pointer: coarse)').matches ? 10 : 18
    for (let i = 0; i < pressureIterations; i++) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, pressure.read.tex)
      blit(pressure.write)
      pressure.swap()
    }

    bindQuad(progs.grad)
    gl.uniform2f(progs.grad.u.texelSize, 1 / simW, 1 / simH)
    gl.uniform1i(progs.grad.u.uPressure, 0)
    gl.uniform1i(progs.grad.u.uVelocity, 1)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, pressure.read.tex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, velocity.read.tex)
    blit(velocity.write)
    velocity.swap()

    bindQuad(progs.display)
    gl.uniform2f(progs.display.u.texelSize, 1 / dyeW, 1 / dyeH)
    gl.uniform1i(progs.display.u.uWorld, 0)
    gl.uniform1i(progs.display.u.uMask, 1)
    gl.uniform1f(progs.display.u.uThresh, 0.28)
    gl.uniform1f(progs.display.u.uSoft, 0.17)
    gl.uniform1f(progs.display.u.uImgAspect, worldAspect)
    gl.uniform1f(progs.display.u.uScrAspect, canvas.width / Math.max(1, canvas.height))
    gl.uniform1f(progs.display.u.uTime, now / 1000)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texWorld)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, dye.read.tex)
    blit(null)

    rafId = window.requestAnimationFrame(step)
  }

  const img = new Image()
  img.onload = () => {
    if (disposed) return
    worldAspect = img.naturalWidth / Math.max(1, img.naturalHeight)
    try {
      initGL()
      texWorld = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texWorld)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      rafId = window.requestAnimationFrame(step)
    } catch {
      canvas.style.display = 'none'
    }
  }
  img.onerror = () => {
    canvas.style.display = 'none'
  }
  img.src = worldImageSrc

  return () => {
    disposed = true
    if (rafId) window.cancelAnimationFrame(rafId)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('resize', onResize)
    canvas.removeEventListener('webglcontextlost', onContextLost)
    cleanupFBOs()
    if (texWorld) gl.deleteTexture(texWorld)
    if (quadBuffer) gl.deleteBuffer(quadBuffer)
    Object.values(progs).forEach((bundle) => gl.deleteProgram(bundle.p))
  }
}
