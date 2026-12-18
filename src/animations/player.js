const animations = require('./index')
const { evaluateExercise, add, mul, dot, rotate } = require('./math')
const studio = require('./rigs')
const views = new Map()
// Project the whole loop once, including equipment. Never chase individual frames.
function fit(s, side) {
  const key = s.id + side
  if (views.has(key)) return views.get(key)
  const camera = evaluateExercise(s, 0, side).camera
  const { yaw, pitch } = camera
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)]
  const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)]
  let l = Infinity,
    r = -Infinity,
    b = Infinity,
    t = -Infinity
  function include(p, radius) {
    const x = dot(p, right),
      y = dot(p, up)
    l = Math.min(l, x - radius)
    r = Math.max(r, x + radius)
    b = Math.min(b, y - radius)
    t = Math.max(t, y + radius)
  }
  for (const time of new Set([
    0,
    0.14,
    0.39,
    0.84,
    ...s.phaseTimes,
    ...s.timeline.keys.map(([t]) => t),
  ])) {
    const { joints, props } = evaluateExercise(s, time, side)
    for (const [k, j] of Object.entries(joints))
      include(j.p, k === 'Head' ? 13 : s.rig === 'body' ? 8 : 1.6)
    for (const { p, q, size, kind } of props) {
      if (kind === 'box') {
        for (const dx of [-0.5, 0.5])
          for (const dy of [-0.5, 0.5])
            for (const dz of [-0.5, 0.5]) {
              include(add(p, rotate(q, [dx * size[0], dy * size[1], dz * size[2]])), 0)
            }
        continue
      }
      if (kind === 'sphere') include(p, Math.max(...size))
      else for (const sign of [-1, 1]) include(add(p, rotate(q, [0, (sign * size[1]) / 2, 0])), size[0])
    }
  }
  const direction = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
  const pivot = evaluateExercise(s, 0, side).joints.Spine?.p || camera.target
  const view = {
    ...camera,
    target: add(
      add(mul(right, (l + r) / 2), mul(up, (b + t) / 2)),
      mul(direction, dot(pivot, direction)),
    ),
    span: (t - b) * 1.095,
    across: (r - l) * 1.095,
    zoom: 1,
  }
  views.set(key, view)
  return view
}
function create(T) {
  const $ = (id) => document.getElementById(id),
    host = $('stretch-figure'),
    wrap = $('exercise-player')
  const play = $('anim-play'),
    scrub = $('anim-scrub'),
    speed = $('anim-speed'),
    phases = $('anim-phases')
  const pointers = new Map(),
    cache = new Map()
  let renderer,
    main,
    preview,
    failed = false,
    s,
    side = 1,
    t = 0,
    userPlaying = true,
    rate = 1,
    visible = false,
    view,
    phase = 0
  let raf = 0,
    lastTime = 0,
    frames = 0,
    queueVersion = 0,
    queueFrame = 0
  const getState = () => ({
    moveId: s?.id,
    side,
    t,
    phase,
    playing: userPlaying,
    speed: rate,
    host: wrap.parentElement.id,
    contextCount: renderer ? 1 : 0,
    frames,
    visible,
    running: !!raf,
    yaw: view?.yaw,
    zoom: view?.zoom,
    queueVersion,
  })
  Object.defineProperty(window, 'exercisePlayer', { value: Object.freeze({ getState }) })
  function init() {
    if (failed) return false
    if (renderer) return true
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      main = studio(T)
      preview = studio(T)
      const c = renderer.domElement
      c.setAttribute('aria-label', '3D 动作动画，可拖动旋转、滚轮或双指缩放')
      host.append(c)
      const gap = () => {
        const [a, b] = pointers.values()
        return Math.hypot(a.x - b.x, a.y - b.y)
      }
      const zoom = (k) => {
        view.zoom = Math.max(0.55, Math.min(3, view.zoom * k))
        paint()
      }
      c.onpointerdown = (e) => {
        if (e.button !== 0) return
        c.setPointerCapture(e.pointerId)
        pointers.set(e.pointerId, e)
      }
      c.onpointermove = (e) => {
        const prev = pointers.get(e.pointerId)
        if (!prev) return
        const before = pointers.size === 2 ? gap() : 0
        pointers.set(e.pointerId, e)
        if (before) return zoom(gap() / before)
        view.yaw -= (e.x - prev.x) * 0.012
        view.pitch = Math.max(-0.4, Math.min(1.54, view.pitch + (e.y - prev.y) * 0.01))
        paint()
      }
      c.onpointerup = c.onpointercancel = c.onlostpointercapture = (e) => pointers.delete(e.pointerId)
      c.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault()
          zoom(Math.exp(-e.deltaY * 0.0017))
        },
        { passive: false },
      )
      c.ondblclick = reset
      return true
    } catch {
      failed = true
      host.textContent = '此设备无法显示 3D 动画，请参照下方动作步骤。'
      return false
    }
  }
  function size(w, h) {
    const c = renderer.domElement
    if (c.width !== w || c.height !== h) renderer.setSize(w, h, false)
  }
  function ready() {
    return (
      visible &&
      s &&
      !failed &&
      document.visibilityState === 'visible' &&
      host.clientWidth &&
      host.clientHeight
    )
  }
  function paint() {
    if (!ready() || !init()) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const w = Math.round(host.clientWidth * dpr),
      h = Math.round(host.clientHeight * dpr)
    size(w, h)
    const f = evaluateExercise(s, t, side)
    main(renderer, f, view, w / h)
    const phaseChanged = phase !== f.phase || !phases.querySelector('[aria-pressed=true]')
    phase = f.phase
    frames++
    scrub.value = Math.round(t * 1000)
    const label = userPlaying ? '暂停' : '播放'
    if (play.textContent !== label) play.textContent = label
    if (phaseChanged)
      for (const [i, btn] of [...phases.children].entries())
        btn.setAttribute('aria-pressed', String(i === phase))
  }
  function tick(now) {
    raf = 0
    if (!ready() || !userPlaying) {
      lastTime = 0
      return
    }
    if (lastTime) t = (t + ((now - lastTime) * rate) / (1000 * s.duration)) % 1
    lastTime = now
    paint()
    raf = requestAnimationFrame(tick)
  }
  function schedule() {
    cancelAnimationFrame(raf)
    raf = 0
    lastTime = 0
    paint()
    if (ready() && userPlaying) raf = requestAnimationFrame(tick)
  }
  function reset() {
    view = { ...fit(s, side) }
    paint()
  }
  function seek(value) {
    t = value
    userPlaying = false
    schedule()
  }
  play.onclick = () => {
    userPlaying = !userPlaying
    schedule()
  }
  speed.onclick = () => {
    rate = rate === 1 ? 1.5 : rate === 1.5 ? 0.5 : 1
    speed.textContent = rate + '×'
    schedule()
  }
  scrub.oninput = () => seek(Number(scrub.value) / 1000)
  $('anim-reset').onclick = reset
  new ResizeObserver(schedule).observe(host)
  document.addEventListener('visibilitychange', schedule)
  function cancel() {
    queueVersion++
    cancelAnimationFrame(queueFrame)
  }
  function sync(move, nextSide, show, captions) {
    cancel()
    pointers.clear()
    visible = show
    if (move && show) {
      const changed = s?.id !== move.id
      if (changed || nextSide !== side) {
        s = animations[move.id]
        side = nextSide
        if (changed) {
          t = 0
          view = { ...fit(s, side) }
        } else view = { ...fit(s, side), yaw: -view.yaw, pitch: view.pitch, zoom: view.zoom }
        phases.replaceChildren(
          ...captions.map((caption, i) => {
            const btn = document.createElement('button')
            btn.textContent = caption
            btn.onclick = () => seek(s.phaseTimes[i])
            return btn
          }),
        )
      }
    }
    schedule()
  }
  function thumbnails(list, side) {
    cancel()
    const version = queueVersion,
      w = 116,
      h = 108
    const pending = Array.from(list.querySelectorAll('canvas'))
    function batch() {
      if (version !== queueVersion || !list.clientWidth || !init()) return
      const { top, bottom } = list.getBoundingClientRect()
      const priority = (c) => {
        const r = c.getBoundingClientRect()
        return r.bottom >= top && r.top < bottom ? 0 : 1
      }
      pending.sort((a, b) => priority(a) - priority(b))
      for (const canvas of pending.splice(0, 4)) {
        const id = canvas.parentNode.dataset.exercise
        const previewSide = canvas.dataset.bilateral ? 1 : side
        const key = id + ':' + previewSide + ':' + w + 'x' + h
        canvas.width = w
        canvas.height = h
        let thumb = cache.get(key)
        if (!thumb) {
          thumb = document.createElement('canvas')
          thumb.width = w
          thumb.height = h
          const ctx = thumb.getContext('2d')
          const spec = animations[id],
            frame = evaluateExercise(spec, spec.previewT, previewSide)
          size(w, h)
          preview(renderer, frame, fit(spec, previewSide), w / h)
          ctx.drawImage(renderer.domElement, 0, 0)
          cache.set(key, thumb)
        }
        canvas.getContext('2d').drawImage(thumb, 0, 0)
        canvas.dataset.preview = key
      }
      if (pending.length) queueFrame = requestAnimationFrame(batch)
    }
    if (pending.length) queueFrame = requestAnimationFrame(batch)
  }
  return { sync, thumbnails }
}
module.exports = { create }
