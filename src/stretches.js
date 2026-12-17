// Exercise selection follows the 3D structure and its anatomical side.
function setupExercises(groups, { nameOf, changeSide, selectMuscle, refresh, areas, currentArea }) {
  const panel = $('stretch-panel'),
    large = $('stretch-large'),
    trigger = $('stretch-open')
  const body = $('stretch-body'),
    list = $('exercise-list'),
    contents = $('exercise-contents')
  const mobile = matchMedia('(max-width: 830px)')
  const types = Object.keys(groups)
  const targets = (row) => [...row.muscles, ...(row.secondary || [])]
  const matches = (row, key) => targets(row).includes(key)
  const search = $('exercise-search')
  const catalog = $('exercise-library')
  const inArea = (kind, area) =>
    area === '全身' ? groups[kind] : groups[kind].filter((row) => row.region === area)
  const related = (kind, key, area) => {
    const rows = inArea(kind, area)
    return rows.find((row) => row.muscles.includes(key)) || rows.find((row) => matches(row, key))
  }
  let current,
    type = 'stretch',
    move,
    navigating = false,
    returnToMove = false,
    area = '全身'
  const filters = areas.map((name) =>
    btn(
      $('exercise-regions'),
      name,
      () => {
        area = name
        renderLibrary()
      },
      '',
      name,
    ),
  )
  const normalized = (value) => value.toLowerCase().replace(/[\s-]/g, '')
  const terms = new Map(
    Object.values(groups)
      .flat()
      .map((row) => [
        row,
        normalized([row.region, row.name, row.id, row.equipment, ...targets(row).map(nameOf)].join(' ')),
      ]),
  )
  search.oninput = renderLibrary
  function filterBy(name) {
    area = areas.includes(name) ? name : '全身'
    search.value = ''
  }
  const modelButton = $('exercise-model')
  function setModelMode(enabled) {
    const compact = enabled && mobile.matches
    if (panel.classList.contains('model-mode') === compact) return
    if (panel.open) panel.close()
    panel.classList.toggle('model-mode', compact)
    mark(modelButton, compact)
    modelButton.textContent = compact ? '看图示' : '看模型'
  }
  modelButton.onclick = () => {
    setModelMode(!panel.classList.contains('model-mode'))
    show()
  }
  function close() {
    if (large.open) large.close()
    if (panel.open) {
      panel.close()
      refresh()
    }
    setModelMode(false)
    catalog.setAttribute('aria-expanded', 'false')
    trigger.setAttribute('aria-expanded', 'false')
  }
  function show() {
    if (!panel.open) {
      const activeTab = $('type-' + type)
      activeTab.setAttribute('autofocus', '')
      if (mobile.matches && !panel.classList.contains('model-mode')) panel.showModal()
      else panel.show()
      activeTab.removeAttribute('autofocus')
    }
    catalog.setAttribute('aria-expanded', 'true')
    trigger.setAttribute('aria-expanded', 'true')
    refresh()
  }
  function update(part) {
    if (navigating) return
    const changed = current !== part
    current = part
    const counts = types.map((key) => groups[key].filter((row) => matches(row, part.k)).length)
    trigger.hidden = !counts.some(Boolean)
    $('stretch-hint').textContent = [counts[0] && '拉伸 ' + counts[0], counts[1] && '力量 ' + counts[1]]
      .filter(Boolean)
      .join(' · ')
    if (!changed) return
    const browsing = panel.open && !list.hidden
    if (trigger.hidden) {
      move = null
      if (!browsing) return close()
    } else if (!move || !matches(move, part.k)) {
      const first = counts[0] ? 'stretch' : 'strength'
      const preferred = panel.open ? type : first
      move =
        related(preferred, part.k, currentArea()) ||
        related(first, part.k, currentArea()) ||
        related(preferred, part.k, '全身') ||
        related(first, part.k, '全身')
      if (!browsing) type = move.type
    }
    if (browsing) filterBy(currentArea())
    if (panel.open) render()
  }
  function poseFor(row, i, mirror = false) {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg'),
      use = document.createElementNS(ns, 'use')
    // Use one crop for the whole sequence so changing posture never changes the scale.
    const [width, height] = row.frames ? [512, 512] : [180, 162]
    const inset = row.insetY ?? 0
    svg.setAttribute('viewBox', [0, inset, width, height - 2 * inset].join(' '))
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    svg.setAttribute('class', row.frames ? 'pose guide-pose' : 'pose')
    svg.setAttribute('aria-hidden', 'true')
    use.setAttribute('href', '#' + row.poseIds[i])
    if (mirror) use.setAttribute('transform', 'translate(' + width + ' 0) scale(-1 1)')
    svg.append(use)
    return svg
  }
  function renderLibrary() {
    const query = normalized(search.value)
    filters.forEach((b, i) => mark(b, areas[i] === area))
    const filtered = (key) => inArea(key, area).filter((row) => terms.get(row).includes(query))
    for (const key of types) $('type-' + key).querySelector('span').textContent = filtered(key).length
    const rows = filtered(type)
    const linked = rows.filter((row) => matches(row, current.k))
    const others = rows.filter((row) => !linked.includes(row))
    const heading = (label) => {
      const h = document.createElement('h3')
      h.textContent = label
      list.append(h)
    }
    function add(row) {
      const item = document.createElement('button')
      item.dataset.exercise = row.id
      item.append(poseFor(row, row.poses.length - 1))
      const info = document.createElement('span'),
        detail = document.createElement('small')
      detail.textContent = row.muscles.map(nameOf).join(' · ')
      info.append(row.name, detail)
      item.append(info)
      if (row === move) item.setAttribute('aria-current', 'true')
      item.onclick = () => choose(row, matches(row, current.k) ? current.k : row.muscles[0])
      list.append(item)
    }
    list.replaceChildren()
    if (!rows.length) {
      heading('当前筛选下没有匹配的动作。')
      for (const key of types) {
        const n = groups[key].filter((row) => terms.get(row).includes(query)).length
        if (!n) continue
        const caption = '查看全身' + (key === 'strength' ? '力量训练' : '拉伸活动') + ' · ' + n
        btn(
          list,
          caption,
          () => {
            type = key
            area = '全身'
            render()
          },
          '',
          caption,
        )
      }
      btn(
        list,
        '重置筛选',
        () => {
          filterBy('全身')
          renderLibrary()
        },
        '',
        '清除筛选，查看全身',
      )
    } else {
      if (linked.length) {
        heading('与' + current.cn + '相关 · ' + linked.length)
        linked.forEach(add)
      } else if (!query && move && area === move.region) {
        heading(
          current.cn +
            '暂无对应的' +
            (type === 'strength' ? '力量训练' : '拉伸活动') +
            '，以下为其他' +
            area +
            '动作。',
        )
      }
      for (const name of areas.slice(1)) {
        const section = others.filter((row) => row.region === name)
        if (!section.length) continue
        if (area === '全身' || linked.length)
          heading((area !== '全身' ? '其他' : '') + name + '动作 · ' + section.length)
        section.forEach(add)
      }
    }
    list.scrollTop = 0
  }
  function render() {
    const browsing = !list.hidden
    body.hidden = browsing
    $('exercise-filters').hidden = !browsing
    for (const key of types) mark($('type-' + key), key === type)
    contents.setAttribute('aria-expanded', String(browsing))
    $('exercise-browse').textContent = browsing
      ? returnToMove && move
        ? '返回动作'
        : '关闭目录'
      : '动作目录'
    modelButton.hidden = browsing
    $('stretch-prev').hidden = $('stretch-next').hidden = browsing
    $('stretch-count').textContent = ''
    if (browsing) return renderLibrary()
    returnToMove = true
    for (const key of types)
      $('type-' + key).querySelector('span').textContent = inArea(key, move.region).length
    const rows = inArea(type, move.region)
    $('stretch-count').textContent = rows.indexOf(move) + 1 + ' / ' + rows.length
    $('exercise-area').textContent = move.region
    const right = current.s === 1,
      training = type === 'strength'
    const side = right ? '右' : '左'
    const cue = (s) => s.replaceAll('{同}', side).replaceAll('{对}', right ? '左' : '右')
    const label = move.bilateral ? '双侧' : side + '侧'
    $('stretch-name').textContent = current.cn
    $('stretch-move').textContent = move.name
    $('stretch-sides').hidden = !!move.bilateral
    $('stretch-both').hidden = !move.bilateral
    $('stretch-both').textContent = move.sideLabel || '双侧同步'
    mark($('stretch-right'), right)
    mark($('stretch-left'), !right)
    $('stretch-view').textContent = move.view + '示意'
    $('stretch-zone').hidden = !!move.frames
    $('stretch-zone').textContent = training ? '发力区域' : '相关区域'
    const figure = $('stretch-figure')
    figure.replaceChildren()
    for (const [i, caption] of move.poses.entries()) {
      const cell = document.createElement('span'),
        title = document.createElement('span')
      title.textContent = cue(caption)
      cell.append(poseFor(move, i, !move.bilateral && !right), title)
      figure.append(cell)
    }
    $('stretch-zoom').setAttribute(
      'aria-label',
      ['放大图示', label + current.cn, move.view, ...move.poses.map(cue)].join('，'),
    )
    const links = $('exercise-targets')
    links.replaceChildren()
    for (const [keys, role] of [
      [move.muscles, '重点'],
      [move.secondary, '协同'],
    ]) {
      if (!keys?.length || targets(move).length === 1) continue
      const row = document.createElement('div'),
        title = document.createElement('span')
      title.textContent = role
      row.append(title)
      for (const key of keys) {
        const button = document.createElement('button')
        button.textContent = nameOf(key)
        button.title = '在模型中查看' + nameOf(key)
        mark(button, current.k === key)
        button.onclick = () => {
          setModelMode(true)
          choose(move, key)
        }
        row.append(button)
      }
      links.append(row)
    }
    $('stretch-steps').replaceChildren(
      ...move.steps.map((step) => {
        const li = document.createElement('li')
        li.textContent = cue(step)
        return li
      }),
    )
    $('stretch-clock').toggleAttribute('hidden', training)
    $('stretch-duration').textContent = training ? move.equipment : move.duration
    $('stretch-pace').textContent = training ? '· 保持呼吸，缓慢还原' : '· 保持呼吸，以舒适为限'
    $('stretch-tip').textContent = move.tip
    $('stretch-source').textContent = move.source + ' ↗'
    $('stretch-source').href = move.url
    $('exercise-credit').hidden = !move.frames
    if (move.frames) {
      $('exercise-original').href =
        'https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/' +
        move.id
      $('exercise-upstream').hidden = !move.upstream
      if (move.upstream) $('exercise-origin-link').href = move.upstream
    }
    body.scrollTop = 0
    $('stretch-large-title').textContent = label + current.cn + ' · ' + move.name
    $('stretch-expanded').replaceChildren(...Array.from(figure.children, (node) => node.cloneNode(true)))
    $('stretch-large-tip').textContent = move.view + '示意 · ' + cue(move.steps[1]) + move.tip
  }
  function choose(row, key = row.muscles[0]) {
    // Layer presets may temporarily select another muscle. Only render the final selection.
    navigating = true
    try {
      current = selectMuscle(key, row)
    } finally {
      navigating = false
    }
    move = row
    type = row.type
    list.hidden = true
    update(current)
    render()
    show()
  }
  function browse() {
    setModelMode(false)
    list.hidden = !list.hidden
    if (list.hidden) {
      if (!returnToMove || !move) return close()
      type = move.type
    } else filterBy(move.region)
    render()
    show()
  }
  for (const key of types) {
    const tab = $('type-' + key)
    tab.onclick = () => {
      if (type === key) return
      type = key
      const row = move && related(type, current.k, move.region)
      if (list.hidden && row) choose(row, current.k)
      else {
        if (list.hidden) filterBy(move.region)
        setModelMode(false)
        list.hidden = false
        render()
        show()
      }
    }
  }
  trigger.onclick = () => {
    if (!move) return
    choose(move, current.k)
  }
  function openLibrary(name) {
    returnToMove = panel.open && list.hidden
    setModelMode(false)
    filterBy(name)
    list.hidden = false
    render()
    show()
  }
  catalog.onclick = () => openLibrary(currentArea())
  contents.onclick = browse
  $('stretch-close').onclick = close
  function step(n) {
    const rows = inArea(type, move.region)
    choose(rows[(rows.indexOf(move) + rows.length + n) % rows.length])
  }
  $('stretch-prev').onclick = () => step(-1)
  $('stretch-next').onclick = () => step(1)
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
    show()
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
    openLibrary,
    launch(key, id) {
      type = key
      setModelMode(false)
      if (large.open) large.close()
      choose(groups[type].find((row) => row.id === id) || groups[type][0])
    },
    movement: () => (panel.open && list.hidden ? move : null),
  }
}
