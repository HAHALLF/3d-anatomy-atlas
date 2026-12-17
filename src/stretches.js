// The active 3D structure is the source of truth for both the target and the side.
function setupStretches(exercises, { changeSide, selectMuscle, refresh }) {
  const panel = $('stretch-panel'),
    large = $('stretch-large'),
    trigger = $('stretch-open')
  const mobile = matchMedia('(max-width: 830px)')
  let current,
    index = -1,
    navigating = false
  function close() {
    if (large.open) large.close()
    if (panel.open) {
      panel.close()
      refresh()
    }
    trigger.setAttribute('aria-expanded', 'false')
  }
  function open() {
    if (index < 0) return
    render()
    if (!panel.open) {
      if (mobile.matches) panel.showModal()
      else panel.show()
    }
    trigger.setAttribute('aria-expanded', 'true')
    refresh()
  }
  function update(part) {
    if (navigating) return
    const changed = current !== part
    current = part
    index = exercises.findIndex((row) => row.muscles.includes(part.k))
    trigger.hidden = index < 0
    if (index < 0) {
      close()
      return
    }
    $('stretch-hint').textContent = exercises[index].name
    if (changed && panel.open) render()
  }
  function render() {
    const exercise = exercises[index]
    const right = current.s === 1
    const side = right ? '右' : '左'
    const mirrored = !exercise.bilateral && !right
    const cue = (s) => s.replaceAll('{同}', side).replaceAll('{对}', right ? '左' : '右')
    const label = exercise.bilateral ? '双侧' : side + '侧'
    $('stretch-name').textContent = current.cn
    $('stretch-move').textContent = exercise.name
    $('stretch-sides').hidden = !!exercise.bilateral
    $('stretch-both').hidden = !exercise.bilateral
    mark($('stretch-right'), right)
    mark($('stretch-left'), !right)
    $('stretch-view').textContent = exercise.view + '示意'
    const figure = $('stretch-figure')
    figure.replaceChildren()
    for (const [i, pose] of ['start', 'end'].entries()) {
      const cell = document.createElement('span')
      const caption = cue(exercise.poses[i])
      const ns = 'http://www.w3.org/2000/svg'
      const svg = document.createElementNS(ns, 'svg'),
        use = document.createElementNS(ns, 'use')
      svg.setAttribute('viewBox', '0 0 180 162')
      svg.setAttribute('class', 'pose')
      svg.setAttribute('aria-hidden', 'true')
      use.setAttribute('href', '#pose-' + exercise.id + '-' + pose)
      if (mirrored) use.setAttribute('transform', 'translate(180 0) scale(-1 1)')
      svg.append(use)
      const title = document.createElement('span')
      title.textContent = caption
      cell.append(svg, title)
      figure.append(cell)
    }
    $('stretch-zoom').setAttribute(
      'aria-label',
      ['放大图示', label + current.cn, exercise.view, ...exercise.poses.map(cue)].join('，'),
    )
    $('stretch-steps').replaceChildren(
      ...exercise.steps.map((step) => {
        const li = document.createElement('li')
        li.textContent = cue(step)
        return li
      }),
    )
    $('stretch-duration').textContent = '参考时长 ' + exercise.duration
    $('stretch-tip').textContent = exercise.tip
    $('stretch-count').textContent = index + 1 + ' / ' + exercises.length
    $('stretch-source').textContent = exercise.source + ' ↗'
    $('stretch-source').href = exercise.url
    $('stretch-body').scrollTop = 0
    $('stretch-large-title').textContent = label + current.cn + ' · ' + exercise.name
    $('stretch-expanded').replaceChildren(...Array.from(figure.children, (node) => node.cloneNode(true)))
    $('stretch-large-tip').textContent =
      exercise.view + '示意 · ' + cue(exercise.steps[1]) + exercise.tip
  }
  function choose(i) {
    // A preset first selects a layer default, then the intended muscle.
    navigating = true
    try {
      current = selectMuscle(exercises[i].muscles[0])
    } finally {
      navigating = false
    }
    update(current)
    open()
  }
  trigger.onclick = open
  $('stretch-close').onclick = close
  $('stretch-prev').onclick = () => choose((index + exercises.length - 1) % exercises.length)
  $('stretch-next').onclick = () => choose((index + 1) % exercises.length)
  $('stretch-right').onclick = () => changeSide(1)
  $('stretch-left').onclick = () => changeSide(-1)
  $('stretch-zoom').onclick = () => large.showModal()
  $('stretch-shrink').onclick = () => large.close()
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  for (const dialog of [large, panel]) {
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        if (dialog === large) large.close()
        else close()
      }
    })
  }
  mobile.addEventListener('change', () => {
    if (!panel.open) return
    const zoomed = large.open
    close()
    open()
    if (zoomed) large.showModal()
  })
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) close()
  })
  function handleKey(e) {
    if (!panel.open) return false
    if (large.open) return true
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return true
    }
    return mobile.matches
  }
  return {
    update,
    close,
    handleKey,
    launch: () => choose(0),
    bilateral: () => panel.open && exercises[index]?.bilateral,
  }
}
