const $ = (id) => document.getElementById(id),
  T = THREE
const paths = {
  reset: 'M3 4v6h6 M3 10a9 9 0 1 1 1.2 7',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12Z M15 12a3 3 0 1 1 -6 0a3 3 0 1 1 6 0',
  closed: 'M3 3l18 18M9 5.5Q17 3 22 12l-3 4M5 8l-3 4Q7 21 15 18M10 10a3 3 0 0 0 4 4',
  solo: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  focus: 'M3 8V4h5M16 4h5v4M21 16v4h-5M8 20H3v-4M16 12a4 4 0 1 1 -8 0 4 4 0 1 1 8 0',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  label: 'M3 3h9l10 10-9 9L3 12Z M9 8a1 1 0 1 1 -2 0 1 1 0 1 1 2 0',
  full: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  info: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 11v6M12 7v.4',
}
const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[n] + '"/></svg>'
function btn(parent, title, onClick, sym = '', txt = '', cls = '') {
  const b = document.createElement('button')
  b.className = cls
  b.title = title
  b.setAttribute('aria-label', title)
  b.innerHTML = (sym ? icon(sym) : '') + txt
  b.onclick = onClick
  parent.append(b)
  return b
}
function mark(b, v) {
  b.classList.toggle('on', !!v)
  b.setAttribute('aria-pressed', String(!!v))
}
$('about').onclick = () => $('help').showModal()
$('about').insertAdjacentHTML('afterbegin', icon('info'))
const colors = [
  ['#b76658', '#ce7767', '#b85a4a', '#c96952', '#b96252', '#b97263', '#cc7763', '#b96253', '#c7705c'],
  [
    '#c87c61',
    '#db9566',
    '#bc5847',
    '#d2886d',
    '#bc5e4f',
    '#d5886a',
    '#ae554a',
    '#c3735a',
    '#bc6558',
    '#b16a60',
    '#cd846c',
    '#b66f5e',
    '#ba6653',
    '#bd7667',
  ],
  ['#bf725a', '#bf7861', '#ad6355', '#b87260', '#c98a6c'],
  ['#f1dfc1', '#eddabd', '#edddc2', '#eddbbc', '#efddc2', '#f0dfca', '#efdfc9', '#b2c6c9', '#e5d8bd'],
]

const vShader = `
attribute float occ;
attribute float kind;
varying float ao;
varying float tissue;
varying vec3 P,N;
void main(){
 P=position; N=normalMatrix*normal; ao=occ; tissue=kind;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fShader = `
varying float ao,tissue;
varying vec3 P,N;
uniform vec3 base;
uniform vec3 code;
uniform float state;
uniform float angle;
uniform bool isBone;
uniform bool picking;
uniform bool fastMode;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 u){
 vec2 i=floor(u),f=fract(u);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){

 if(picking){gl_FragColor=vec4(code,1.);return;}
 vec3 n=normalize(N);if(!gl_FrontFacing)n*=-1.;
 float diff=max(0.,dot(n,normalize(vec3(-0.55,0.85,0.76))));
 float fill=max(0.,dot(n,normalize(vec3(0.9,0.32,0.25))));
 float rim=pow(1.-max(0.,min(1.,abs(n.z))),3.);
 float spec=pow(max(0.,dot(n,normalize(vec3(-0.28,.49,1.)))),20.);
 float l=.68+.39*diff+.15*fill;
 vec3 col=base;float fiber=0.;
 if(!isBone){
  if(!fastMode){
  float u=P.x*cos(angle)+P.y*sin(angle);
  float v=-P.x*sin(angle)+P.y*cos(angle)+.19*P.z;
  v+=.8*sin(u*.033+v*.022)+.6*noise(vec2(u*.035,v*.12));
  float f=(noise(vec2(u*.026,v*1.34))-.5)*.19+(noise(vec2(u*.019,v*.34))-.5)*.12;
  fiber=f*(1.-smoothstep(.6,2.,fwidth(v)));
  }
  col=mix(base,vec3(.974,.837,.742),smoothstep(.1,.98,tissue)*.84);
 }else col=mix(base,vec3(.76,.82,.82),smoothstep(.1,1.95,tissue));
 if(state>2.5)col=mix(vec3(.22,.48,.80),vec3(.62,.78,.95),.62*min(1.,tissue));
 else if(state>1.5)col=mix(vec3(.04,.62,.555),vec3(.55,.86,.75),.62*min(1.,tissue));
 else if(state>.5)col=mix(col,vec3(.98,.91,.72),.32);
 vec3 c=col*(l+fiber)*(.13+.87*ao)+vec3(spec*.085+rim*.135)*ao;
 if(state>1.5)c+=vec3(.005,.05,.046);
 c+=.012*(hash(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(c,1.);
}`
async function boot() {
  const { meta, text, boxes, chunks, inline, exercises } = JSON.parse($('contents').textContent)
  $('contents').remove()
  if (location.protocol === 'file:' && !inline) {
    $('status').innerHTML =
      '请访问<a href="https://hahallf.github.io/3d-anatomy-atlas/">在线图谱（GitHub Pages）</a>，或运行 npm run preview 预览。离线使用请运行 npm run build:offline，再打开 dist/3d-anatomy-atlas-offline.html。'
    $('status').classList.add('instructions')
    return
  }
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 5800)
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const canvas = renderer.domElement,
    field = $('field')
  field.prepend(canvas)
  const parts = [],
    center = new T.Vector3(),
    idTarget = new T.WebGLRenderTarget(1, 1, { depthBuffer: true })
  const mobile = matchMedia('(max-width: 830px), (pointer: coarse)')
  let pw,
    ph,
    dpr,
    pixels,
    starting = true,
    zoom = 1,
    yaw = Math.PI,
    pitch = 0,
    w,
    h,
    scale,
    side = 1,
    level = 0,
    compare = false,
    solo = false,
    showLabels = true,
    active,
    hover = null,
    hidden = new Set(),
    cache = null,
    frame = 0,
    timer,
    animation = 0
  const LIG = 5,
    COMPARE = 6
  const titleLayers = [
    '浅层肌肉',
    '中层肌肉',
    '深层肌肉',
    '骨骼与相关结构',
    '肌腱、滑囊与筋膜等',
    '韧带与关节结构',
  ]
  const names = ['浅层', '中层', '深层', '骨骼', '附属', '韧带']
  const regions = {
    全身: [0, 855, 0, 1820, 180, 'm251', 'm227', 'm49', 'b35', 'm103'],
    头颈: [0, 1560, 0, 356, 156, 'm284', 'm16', 'm86', 'b67', 'm116'],
    肩背: [0, 1310, 0, 595, 0, 'm330', 'm215', 'm148', 'b107', 'm257'],
    胸腹: [0, 1160, -12, 605, 180, 'm211', 'm118', 'm331', 'b4', 'm142'],
    腰盆: [0, 977, 0, 420, 0, 'm88', 'm89', 'm208', 'b48', 'm117'],
    上臂: [196, 1250, 30, 446, 154, 'm143', 'm23', 'm157', 'b49', 'm123'],
    前臂: [247, 977, 0, 364, 171, 'm24', 'm94', 'm202', 'b105', 'm21'],
    手部: [277, 788, -42, 247, 173, 'm7', 'm152', 'm185', 'b40', 'm84'],
    大腿: [98, 684, 25, 633, 180, 'm212', 'm339', 'm12', 'b35', 'm103'],
    膝部: [84, 435, 14, 183, 132, 'm340', 'm339', 'm197', 'b87', 'm131'],
    小腿: [81, 263, 26, 460, 0, 'm156', 'm232', 'm324', 'b122', 'm27'],
    足部: [96, 55, -22, 300, 112, 'm59', 'm151', 'm52', 'b5', 'm104'],
  }
  let region = '全身'
  let pairedLimbs = false
  let footExercise = false
  const supports = ['m131', 'm159']
  const kneeBones = ['b87', 'b35', 'b122', 'b36']
  const kneeOrder = [
    ...supports,
    ...kneeBones,
    'j2',
    'j3',
    'j0',
    'j1',
    'j4',
    'j5',
    'j6',
    'j7',
    'm103',
    'm340',
    'm341',
    'm212',
    'm339',
    'm197',
  ]
  let kneeMode = ''
  const isKnee = (p) =>
    p.r === '膝部' ||
    kneeBones.includes(p.k) ||
    (['大腿', '小腿'].includes(p.r) && p.box.min.y <= -355 && p.box.max.y >= -490)
  const insideKnee = ['j0', 'j1', 'j2', 'j3', 'j7', 'l6', 'l7', 'l201', 'l202']
  const kneeDetail = (p) =>
    supports.includes(p.k) ? 'supports' : insideKnee.includes(p.k) ? 'joint' : ''
  // Camera positions in anatomical coordinates. Angles are mirrored when switching sides.
  // Each view names a landmark, yaw, pitch, target, vertical span and optional width.
  const outer = ['外踝', 'l11', 91, -7, 91, 65, 40, 118, 148]
  const inner = ['内踝', 'l217', -98, 0, 64, 64, 29, 120, 158]
  const shoulderFront = ['肩前', 'l43', 144, 22, 150, 1395, 24, 155, 186]
  const shoulderBack = ['肩后', 'l213', 23, 25, 135, 1395, 38, 152, 180]
  const elbowOut = ['肘外侧', 'l2', 103, 0, 237, 1085, 32, 132, 128]
  const elbowIn = ['肘内侧', 'l231', -83, 0, 224, 1098, 23, 130, 136]
  const hipFront = ['髋前', 'l222', 145, 0, 94, 849, -1, 190, 200]
  const hipBack = ['髋后', 'l113', 47, -6, 93, 849, 11, 180, 195]
  const kneeOut = ['膝外侧', 'j4', 98, 0, 86, 432, 29, 175, 180]
  const kneeIn = ['膝内侧', 'j5', -97, 0, 70, 432, 29, 175, 180]
  const wristBack = ['腕背', 'l64', -16, 4, 262, 852, -18, 103, 114]
  const wristPalm = ['腕掌侧', 'l193', 159, 0, 262, 852, -22, 104, 114]
  const jointViews = {
    足部: [
      outer,
      inner,
      ['足背', 'l66', 94, 78, 96, 46, -28, 190, 275],
      ['足底', 'l121', 90, -85, 96, 38, -28, 184, 275],
      ['足底深层', 'l168', 90, -85, 96, 38, -28, 184, 275],
      ['全足', 'l11', 106, 19, 95, 56, -25, 210, 288],
    ],
    手部: [
      wristBack,
      wristPalm,
      ['手背', 'l55', -16, 0, 274, 786, -42, 243, 175],
      ['手掌', 'm285', 164, 0, 274, 786, -42, 243, 175],
      ['掌深层', 'l51', 164, 0, 274, 786, -42, 243, 175],
    ],
    膝部: [kneeOut, kneeIn, ['膝后', 'l155', 7, 0, 81, 435, 38, 170, 180]],
    肩背: [
      shoulderFront,
      shoulderBack,
      ['胸锁', 'l9', 161, 19, 8, 1399, -43, 146, 177],
      ['脊柱', 'l214', 30, 3, 0, 1285, 48, 417, 270],
    ],
    腰盆: [
      hipFront,
      hipBack,
      ['骶髂', 'l180', 19, 8, 23, 925, 55, 256],
      ['骨盆', 'l8', 172, 10, 0, 922, 10, 335],
    ],
    上臂: [shoulderFront, shoulderBack, elbowOut, elbowIn],
    前臂: [elbowOut, elbowIn, wristBack, wristPalm],
    大腿: [hipFront, hipBack, kneeOut, kneeIn],
    小腿: [outer, inner, kneeOut, kneeIn],
    头颈: [
      ['颞下颌', 'l117', 92, 0, 55, 1568, -11, 125],
      ['颈后', 'l130', 73, -5, 0, 1508, 49, 242],
      ['喉部', 'l125', 171, 1, 0, 1484, -36, 122],
    ],
    胸腹: [
      ['肋椎', 'l46', 32, 1, 23, 1295, 44, 410],
      ['脊柱', 'l5', 142, 1, 0, 1210, 20, 555],
    ],
  }
  const jointRegions = {
    上臂: ['肩背', '前臂'],
    前臂: ['前臂', '手部'],
    大腿: ['腰盆', '膝部'],
    小腿: ['足部', '膝部'],
    肩背: ['肩背', '胸腹'],
  }
  const jointOrder = {
    足部: [
      'l11',
      'l35',
      'l183',
      'l12',
      'l184',
      'l223',
      'l217',
      'l218',
      'l203',
      'l199',
      'l121',
      'l168',
      'l216',
      'l66',
      'l175',
      'l49',
      'l215',
      'l116',
      'l124',
    ],
    手部: ['l64', 'l59', 'l65', 'l55', 'l193', 'l207', 'l190', 'l230', 'l51'],
    肩背: ['l43', 'l44', 'l1', 'l42', 'l225', 'l213', 'l75', 'l211', 'l129', 'l73', 'l71'],
  }
  let preset = null
  const currentViews = () => level === LIG && !kneeMode && jointViews[region]
  const soleDeep = () => preset?.[0] === '足底深层'
  const footSurface = () => ['足背', '足底', '足底深层'].includes(preset?.[0])
  const lowerLeg = ['b122', 'b36', 'l11', 'l35', 'l183', 'l12', 'l184', 'l223', 'l203', 'l217', 'l218']
  const cover = (p) => p.l === 4 && (p.k.startsWith('l') || /筋膜|腱膜/.test(p.cn))
  const jointPart = (p) => (jointRegions[region] || [region]).includes(p.r)
  const trio = ['m139', 'm216', 'm215']
  const limbs = {
    上臂: ['上臂', '前臂', '手部'],
    前臂: ['上臂', '前臂', '手部'],
    手部: ['手部', '前臂'],
    大腿: ['大腿', '小腿', '足部'],
    小腿: ['大腿', '小腿', '足部'],
    足部: ['小腿', '足部'],
  }
  const upperJoint = ['b107', 'b7', 'm9', 'm29', 'm241', 'm320', 'm319', 'm113', 'm298', 'm269']
  const hipJoint = ['b48', 'm88', 'm89', 'm90', 'm203', 'm96']
  const customAngles = {
    m330: 0,
    m20: -35,
    m48: 43,
    m251: 14,
    m28: -7,
    m134: 53,
    m139: -54,
    m216: -21,
    m215: -27,
    m298: 10,
    m113: 22,
    m319: 38,
    m320: 48,
    m227: -15,
    m68: -42,
    m118: 40,
    m211: 90,
    m70: 36,
    m88: -30,
    m89: 68,
  }
  const customColors = {
    m139: '#c87c61',
    m216: '#db9566',
    m215: '#bc5847',
    m298: '#d2886d',
    m113: '#bc5e4f',
    m319: '#ae554a',
    m320: '#d5886a',
  }
  function colorOf(p) {
    if (supports.includes(p.k)) return '#ce8b5a'
    if (p.l === LIG)
      return /半月板|盘|盂唇|臼唇|联合/.test(p.cn)
        ? '#86aebd'
        : ['#c77c47', '#d59257', '#c46b48', '#d89b5f'][Number(p.k.slice(1)) % 4]
    if (p.l === 4) return /滑囊|腱鞘/.test(p.cn) ? '#87b3bd' : '#e4cab3'
    if (p.l === 3) return /软骨/.test(p.cn) ? '#b6cbd0' : '#efdfc8'
    const palette = colors[p.l]
    return customColors[p.k] || palette[Number(p.k.slice(1)) % palette.length]
  }
  const label = (p, eng = false) => (eng ? p.en : p.cn)
  const sideOf = (p) => (p.s == 1 ? '右侧' : p.s == -1 ? '左侧' : '中线')
  const fullname = (p) => (p.s ? sideOf(p) + ' · ' : '') + label(p)
  function included(p) {
    if (compare)
      return (p.l === 3 && ['肩背', '头颈', '胸腹', '上臂'].includes(p.r)) || trio.includes(p.k)
    if (footSurface() && (lowerLeg.includes(p.k) || (soleDeep() && ['l121', 'm286'].includes(p.k))))
      return false
    if (preset?.[0] === '掌深层' && p.k === 'm285') return false
    if (footExercise && region === '足部' && p.r === '小腿' && !['m79', 'm81'].includes(p.k))
      return false
    if (region === '膝部') {
      if (p.s !== side || !isKnee(p)) return false
      if (kneeMode === 'supports') return kneeBones.includes(p.k) || supports.includes(p.k)
      if (kneeMode === 'joint') return insideKnee.includes(p.k) || ['b122', 'b36'].includes(p.k)
    } else if (limbs[region] && !(pairedLimbs && (region === '上臂' || region === '大腿'))) {
      if (p.s !== side && !pairedLimbs) return false
      const joint = region === '上臂' ? upperJoint : region === '大腿' ? hipJoint : []
      const nearKnee = p.r === '膝部' && ['大腿', '小腿'].includes(region)
      const nearby = level === LIG && (p.l === LIG ? jointPart(p) : region === '小腿' && p.k === 'b87')
      if (!nearby && !nearKnee && !limbs[region].includes(p.r) && !joint.includes(p.k)) return false
    }
    if (level === LIG) return p.l === 3 || p.l === LIG
    return level === 4 ? (p.l === 4 && !cover(p)) || p.l === 3 : p.l >= level && p.l <= 3
  }
  const picking = { value: false },
    fastMode = { value: false }
  const aliases = {
    m20: 'Upper trapezius',
    m330: 'Middle trapezius',
    m48: 'Lower trapezius',
    m25: 'Buccinator',
  }
  // Stable IDs, search and camera framing must never depend on download order.
  const owners = []
  const loads = {}
  for (const [name, chunk] of Object.entries(chunks)) {
    loads[name] = { status: 'idle', promise: null }
    for (const [index] of chunk.rows) owners[index] = name
  }
  const byRow = meta.map(([k, en, side0, , , pair], index) => {
    const [cn, r, l, location, action] = text[k]
    const [x, y, z, X, Y, Z] = boxes[index]
    return (pair ? [1, -1] : [side0]).map((s) => {
      const flip = pair && s === -1 ? -1 : 1
      const box = new T.Box3(
        new T.Vector3(flip === 1 ? x : -X, y, z).multiplyScalar(1 / 32),
        new T.Vector3(flip === 1 ? X : -x, Y, Z).multiplyScalar(1 / 32),
      )
      const p = {
        k,
        l,
        s,
        r,
        cn,
        location,
        action,
        en: aliases[k] || en.replace(/^[(]|[)]$/g, ''),
        id: parts.length + 1,
        flip,
        box,
        mid: box.getCenter(new T.Vector3()),
        length: box.getSize(new T.Vector3()).length(),
        chunk: owners[index],
        ready: false,
        state: 0,
        visible: false,
        mesh: null,
        u: null,
      }
      parts.push(p)
      return p
    })
  })
  const find = (k, s = side) =>
    parts.find((p) => p.k === k && p.s === s) || parts.find((p) => p.k === k && !p.s)
  active = find('m251')
  // Silhouette through occluding anatomy, without affecting hit tests.
  const ghost = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      color: 0x08af97,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      depthFunc: T.GreaterDepth,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  )
  ghost.visible = false
  ghost.renderOrder = 10
  scene.add(ghost)
  function setState(p, state) {
    p.state = state
    if (p.ready) p.u.state.value = state
  }
  function syncGhost() {
    ghost.visible = active.ready && !solo
    if (ghost.visible) {
      ghost.geometry = active.mesh.geometry
      ghost.scale.x = active.flip
    }
  }
  function createMesh(p, g) {
    const uniforms = {
      state: { value: p.state },
      base: { value: new T.Color().setStyle(colorOf(p)).convertLinearToSRGB() },
      angle: { value: ((customAngles[p.k] ?? 85) * (p.s * p.flip || 1) * Math.PI) / 180 },
      isBone: { value: p.l >= 3 },
      picking,
      fastMode,
      code: { value: new T.Vector3((p.id & 255) / 255, (p.id >> 8) / 255, 0) },
    }
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: vShader,
        fragmentShader: fShader,
        side: T.DoubleSide,
      }),
    )
    mesh.scale.x = p.flip
    mesh.updateMatrix()
    mesh.matrixAutoUpdate = false
    return mesh
  }

  async function unpack(name, priority) {
    const chunk = chunks[name]
    let binary
    if (inline && Uint8Array.fromBase64) binary = Uint8Array.fromBase64(inline[name])
    else {
      const url = inline ? 'data:application/octet-stream;base64,' + inline[name] : chunk.file
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000)
      try {
        const response = await fetch(url, { signal: controller.signal, priority })
        if (!response.ok || !response.body) throw Error('HTTP ' + response.status)
        binary = new Uint8Array(await response.arrayBuffer())
      } finally {
        clearTimeout(timeout)
      }
    }
    // Some proxies transparently expand gzip despite the binary extension.
    if (binary[0] === 31 && binary[1] === 139) {
      if (binary.length !== chunk.compressedBytes) throw Error('压缩数据长度不匹配')
      if (!window.DecompressionStream) throw Error('请升级浏览器以支持 gzip 解压')
      const stream = new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))
      binary = new Uint8Array(await new Response(stream).arrayBuffer())
    }
    if (binary.length !== chunk.rawBytes) throw Error('模型长度不匹配')
    if (crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', binary)
      if (
        Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('') !==
        chunk.rawSha256
      )
        throw Error('模型校验失败')
    }
    return binary
  }

  // All concurrent chunks share one frame budget. Yield between complete geometries.
  const queue = []
  function decodeFrame() {
    const end = performance.now() + 5
    do {
      const job = queue[0]
      try {
        const result = job.rows.next()
        if (result.done) {
          queue.shift()
          job.resolve(result.value)
        }
      } catch (error) {
        queue.shift()
        job.reject(error)
      }
    } while (queue.length && performance.now() < end)
    if (queue.length) requestAnimationFrame(decodeFrame)
  }
  function* decode(name, data) {
    let ofs = 0
    function delta() {
      let n = 0
      for (let s = 0; s <= 28; s += 7) {
        const v = data[ofs++]
        if (v === undefined || (s === 28 && v > 15)) throw Error('无效的模型编码')
        n |= (v & 127) << s
        if (v < 128) return (n >>> 1) ^ -(n & 1)
      }
    }
    const pending = []
    for (const [index, n, m] of chunks[name].rows) {
      const pos = new Float32Array(n * 3)
      for (let c = 0; c < 3; c++) {
        let t = 0
        for (let j = c; j < n * 3; j += 3) pos[j] = (t += delta()) / 32
      }
      const occ = data.slice(ofs, ofs + n),
        kind = data.slice(ofs + n, ofs + 2 * n)
      ofs += 2 * n
      for (let i = 0; i < n; i++) if (kind[i] > 2) throw Error('无效组织类型')
      const ix = new Uint16Array(m)
      let prev = 0
      for (let i = 0; i < m; i++) {
        prev += delta()
        if (prev < 0 || prev >= n) throw Error('模型索引越界')
        ix[i] = prev
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(pos, 3))
      g.setAttribute('occ', new T.BufferAttribute(occ, 1, true))
      g.setAttribute('kind', new T.BufferAttribute(kind, 1))
      g.setIndex(new T.BufferAttribute(ix, 1))
      g.computeVertexNormals()
      g.boundingBox = byRow[index][0].box
      g.computeBoundingSphere()
      for (const p of byRow[index]) pending.push([p, createMesh(p, g)])
      yield
    }
    if (ofs !== data.length) throw Error('模型长度不匹配')
    return pending
  }
  function load(name, priority) {
    const slot = loads[name]
    if (slot.promise) return slot.promise
    if (slot.status === 'ready') return
    slot.status = 'loading'
    slot.promise = unpack(name, priority)
      .then(
        (data) =>
          new Promise((resolve, reject) => {
            queue.push({ rows: decode(name, data), resolve, reject })
            if (queue.length === 1) requestAnimationFrame(decodeFrame)
          }),
      )
      .then((pending) => {
        // Commit atomically using the latest selection and visibility, never a saved camera.
        for (const [p, mesh] of pending) {
          p.mesh = mesh
          p.u = mesh.material.uniforms
          p.u.state.value = p.state
          mesh.visible = p.visible
          p.ready = true
          scene.add(mesh)
        }
        if (inline) delete inline[name]
        slot.status = 'ready'
        syncGhost()
        if (pending.some(([p]) => p.visible)) invalidate()
      })
      .catch((error) => {
        slot.status = 'error'
        console.warn('模型加载失败', name, error)
      })
      .finally(() => {
        slot.promise = null
        updateLoads()
      })
    return slot.promise
  }
  let shellDrawn = false,
    loadScheduled = false,
    catalogOnly = false
  function requiredChunks() {
    const required = new Map()
    if (catalogOnly && stretchPanel.browsing()) return required
    const move = stretchPanel.movement()
    for (const p of parts) {
      if (p.ready) continue
      const target = move && (move.muscles.includes(p.k) || move.secondary?.includes(p.k))
      // p.visible reflects included(), solo and explicit visibility overrides.
      if (!p.visible && p !== active && !shown.has(p) && !target) continue
      const background =
        region === '全身' &&
        level === 0 &&
        !move &&
        p.chunk === 'inner' &&
        active.chunk !== 'inner' &&
        !shown.has(p)
      if (background && !shellDrawn) continue
      if (!required.has(p.chunk) || !background) required.set(p.chunk, background ? 'low' : 'high')
    }
    return required
  }
  function scheduleLoads() {
    if (loadScheduled) return
    loadScheduled = true
    queueMicrotask(() => {
      loadScheduled = false
      updateLoads()
    })
  }
  function updateLoads() {
    const status = $('status'),
      required = requiredChunks()
    status.hidden = !required.size
    if (!required.size) return
    const labels = { shell: '核心骨架与浅层肌肉', inner: '中深层肌肉', extra: '韧带与附属结构' }
    const failed = []
    for (const [name, priority] of required) {
      if (loads[name].status === 'idle') load(name, priority)
      else if (loads[name].status === 'error') failed.push(name)
    }
    status.classList.toggle(
      'compact',
      parts.some((p) => p.ready && p.visible),
    )
    if (!failed.length && [...required.values()].every((priority) => priority === 'low')) {
      status.hidden = true
      return
    }
    if (failed.length) {
      status.textContent =
        failed.map((n) => labels[n]).join('、') +
        '加载失败。' +
        (window.DecompressionStream ? '请检查网络。' : '请升级浏览器以支持解压。')
      btn(
        status,
        '重试',
        () => {
          for (const n of failed) loads[n].status = 'idle'
          updateLoads()
        },
        '',
        '重试',
      )
    } else
      status.textContent = '正在载入' + Array.from(required.keys(), (n) => labels[n]).join('、') + '…'
  }

  function updateCam() {
    scale = baseScale() * zoom
    cam.left = -(cam.right = w / (2 * scale))
    cam.bottom = -(cam.top = h / (2 * scale))
    cam.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(2900)
      .add(center)
    cam.lookAt(center)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    $('zoomval').textContent = Math.round(zoom * 100) + '%'
    viewBtns.forEach(([b, a]) => mark(b, Math.cos(a - yaw) > 0.998 && Math.abs(pitch) < 0.04))
    for (const [b, v] of presetBtns)
      mark(
        b,
        preset === v &&
          Math.cos((v[2] * side * Math.PI) / 180 - yaw) > 0.998 &&
          Math.abs((v[3] * Math.PI) / 180 - pitch) < 0.04,
      )
  }
  function draw() {
    frame = 0
    updateCam()
    // Preserve normal selection and hover colours when a movement or a layer changes.
    const move = stretchPanel.movement()
    for (const p of exerciseParts) {
      let state = p === active ? 2 : p === hover ? 1 : 0
      if (move && (move.bilateral || p.s === active.s)) {
        if (move.muscles.includes(p.k)) state = 2
        else if (move.secondary?.includes(p.k)) state = 3
      }
      setState(p, state)
    }
    ghost.material.color.setHex(active.state === 3 ? 0x478cdb : 0x08af97)
    if (!parts.some((p) => p.ready && p.visible)) return
    renderer.render(scene, cam)
    if (!shellDrawn && loads.shell.status === 'ready') {
      shellDrawn = true
      // Present and label the shell before a fast local inner download can replace it.
      const initialTimer = timer
      requestAnimationFrame(() => {
        scheduleLoads()
        if (
          timer === initialTimer &&
          showLabels &&
          !cache &&
          !fastMode.value &&
          !destination &&
          region === '全身' &&
          level === 0
        ) {
          clearTimeout(timer)
          mapScreen()
        }
      })
    }
  }
  function invalidate() {
    cache = null
    $('tip').style.display = 'none'
    $('labels').replaceChildren()
    $('leaders').replaceChildren()
    if (hover) {
      setState(hover, hover === active ? 2 : 0)
      hover = null
    }
    if (!frame) frame = requestAnimationFrame(draw)
    clearTimeout(timer)
    if (showLabels) timer = setTimeout(mapScreen, 105)
  }
  function resize() {
    const width = field.clientWidth,
      height = field.clientHeight
    const ratio = Math.min(devicePixelRatio, mobile.matches ? 1.5 : 1.75)
    if (width === w && height === h && ratio === dpr) return
    w = width
    h = height
    dpr = ratio
    renderer.setDrawingBufferSize(w, h, dpr)
    invalidate()
  }
  function mapScreen() {
    if (!w || !h || !parts.some((p) => p.visible && p.ready)) return
    if (frame) {
      cancelAnimationFrame(frame)
      draw()
    }
    const ratio = zoom >= 5 || level === LIG || region === '膝部' ? 1 : 0.5
    pw = Math.max(1, Math.round(w * ratio))
    ph = Math.max(1, Math.round(h * ratio))
    if (idTarget.width !== pw || idTarget.height !== ph || !pixels) {
      idTarget.setSize(pw, ph)
      pixels = new Uint8Array(pw * ph * 4)
    }
    const wasVisible = ghost.visible
    try {
      picking.value = true
      ghost.visible = false
      renderer.setRenderTarget(idTarget)
      renderer.render(scene, cam)
      renderer.readRenderTargetPixels(idTarget, 0, 0, pw, ph, pixels)
      cache = pixels
    } finally {
      picking.value = false
      ghost.visible = wasVisible
      renderer.setRenderTarget(null)
    }
    if (showLabels) placeLabels()
  }
  function pick(x, y) {
    if (!cache) {
      clearTimeout(timer)
      mapScreen()
    }
    if (!cache) return
    const px = Math.max(0, Math.min(pw - 1, Math.floor((x * pw) / w)))
    const py = Math.max(0, Math.min(ph - 1, Math.floor((y * ph) / h)))
    return parts[readId(px, py) - 1]
  }
  function readId(x, y) {
    const offset = 4 * ((ph - 1 - y) * pw + x)
    return cache[offset] + 256 * cache[offset + 1]
  }
  const tagText = (p) => (p.l === LIG ? p.cn.replace(/（.*）/, '') : label(p))
  function connect(svg, on, x, y, ex, ey, t) {
    const color = on ? '#007c6e' : '#667a7c',
      path = 'M' + x + ' ' + y + 'L' + ex + ' ' + ey + 'L' + t.ax + ' ' + t.ay
    svg.insertAdjacentHTML(
      'beforeend',
      '<path d="' +
        path +
        '" stroke="white" stroke-opacity=".7" stroke-width="3" fill="none"/><path d="' +
        path +
        '" stroke="' +
        color +
        '" stroke-width="' +
        (on ? 1.7 : 1) +
        '" fill="none"/><circle cx="' +
        t.ax +
        '" cy="' +
        t.ay +
        '" r="' +
        (on ? 5 : 3.7) +
        '" stroke="white" stroke-width="2" fill="' +
        color +
        '"/>',
    )
  }
  // Use the free space above and below the foot to keep the small joints unobstructed.
  function surfaceLabels(scored, nodes, svg) {
    const slots = Array(6).fill(null)
    for (const t of scored) {
      if (t.p !== active && t.p.l !== LIG) continue
      const col = Math.min(2, Math.floor((3 * t.ax) / w)),
        row = Number(t.ay > h / 2)
      const slot = 3 * row + col,
        other = 3 * (1 - row) + col
      if (!slots[slot]) slots[slot] = t
      else if (
        !slots[other] &&
        Math.abs(t.ay - h / 2) < h * 0.12 &&
        Math.abs(t.ax - slots[slot].ax) > w * 0.078
      )
        slots[other] = t
    }
    slots.forEach((t, i) => {
      if (!t) return
      const p = t.p,
        on = p === active,
        el = btn(nodes, fullname(p), () => select(p), '', tagText(p), 'tag' + (on ? ' on' : ''))
      el.style.maxWidth = Math.floor(w / 3 - 8) + 'px'
      const x = (w * ((i % 3) + 0.5)) / 3,
        dir = i < 3 ? -1 : 1,
        y = h / 2 + dir * Math.min(h / 2 - el.offsetHeight / 2 - 6, Math.max(h * 0.34, scale * 70))
      el.style.left = x - el.offsetWidth / 2 + 'px'
      el.style.top = y + 'px'
      const start = y - (dir * el.offsetHeight) / 2
      connect(svg, on, x, start, x, start + (t.ay - start) * 0.32, t)
    })
  }
  function placeLabels() {
    const nodes = $('labels'),
      svg = $('leaders')
    nodes.replaceChildren()
    svg.replaceChildren()
    const marks = parts.map((p) => ({ p, x: 0, y: 0, n: 0, d: Infinity }))
    for (let y = 0; y < ph; y++)
      for (let x = 0; x < pw; x++) {
        let t = marks[readId(x, y) - 1]
        if (t) {
          t.x += x
          t.y += y
          t.n++
        }
      }
    for (let t of marks)
      if (t.n) {
        t.x /= t.n
        t.y /= t.n
      }
    for (let y = 0; y < ph; y++)
      for (let x = 0; x < pw; x++) {
        let t = marks[readId(x, y) - 1]
        if (!t) continue
        const d = (t.x - x) ** 2 + (t.y - y) ** 2
        if (d < t.d) {
          t.d = d
          t.ax = ((x + 0.5) * w) / pw
          t.ay = ((y + 0.5) * h) / ph
        }
      }
    // Normalize area to the previous one sample per four CSS pixels.
    for (const t of marks) t.n *= (w * h) / (4 * pw * ph)
    const wide = zoom < 1.6
    const surfaceRank =
      pitch > 0
        ? ['l66', 'l216', 'l58', 'l54', 'l62', 'l41', 'l38', 'l10', 'l56', 'l60', 'l36', 'l57']
        : [
            'l121',
            'l168',
            'l199',
            'l174',
            'l175',
            'l170',
            'l52',
            'l172',
            'l169',
            'l200',
            'l171',
            'l173',
            'm286',
          ]
    const rank = footSurface()
      ? surfaceRank
      : level === LIG && !kneeMode
        ? jointOrder[region] || []
        : region === '膝部'
          ? kneeOrder
          : compare || region === '肩背'
            ? [
                'm139',
                'm216',
                'm215',
                'm298',
                'm113',
                'm319',
                'm20',
                'm330',
                'm48',
                'm241',
                'm134',
                'b107',
                'b7',
                'b49',
                'b136',
                'b151',
              ]
            : [
                'm251',
                'm211',
                'm9',
                'm212',
                'm323',
                'm284',
                'm75',
                'm88',
                'm330',
                'm134',
                'm156',
                'm144',
                'm129',
                'b46',
                'b35',
                'b48',
                'b49',
                'b122',
                'b105',
                'b107',
                'b116',
                'b4',
              ]
    const chosen = new Set(),
      small = w < 600,
      cols = [[], []]
    const scored = marks.filter(
      (t) => t.n > (active === t.p ? 1 : Math.max(12, w * h * (level === LIG ? 0.0001 : 0.00022))),
    )
    for (let t of scored) {
      let p = t.p,
        i = rank.indexOf(p.k)
      t.score =
        (active === p ? 500 : 0) +
        (p.state >= 2 ? 130 : 0) +
        (p.l === level ? 80 : 0) +
        (i < 0 ? 0 : 32 - i) +
        Math.log(t.n) * 1.3 +
        (p.s === side ? 1 : 0) +
        (region === p.r ? 50 : 0)
      if (preset === outer && ['l11', 'l35', 'l12', 'l183'].includes(p.k)) t.score += 70
      if (preset === outer && ['l116', 'l10', 'l215', 'l54'].includes(p.k)) t.score += 34
      if (preset === inner && ['l124', 'l217', 'l218', 'l199', 'l203'].includes(p.k)) t.score += 70
    }
    scored.sort((a, b) => b.score - a.score)
    if (
      footSurface() &&
      !solo &&
      Math.abs(pitch) > 1.14 &&
      Math.abs(Math.cos(yaw)) < 0.4 &&
      scale * 256 < w * 1.06 &&
      scale * 110 < h * 0.76
    ) {
      surfaceLabels(
        scored.filter((t) => t.p === active || rank.includes(t.p.k)),
        nodes,
        svg,
      )
      return
    }
    for (const t of scored) {
      const right = t.ax > w / 2,
        c = cols[+right]
      if (compare && t.p !== active && !trio.includes(t.p.k) && !['b107', 'b3', 'b146'].includes(t.p.k))
        continue
      if (
        chosen.has(t.p.k) ||
        c.length >= (small ? 3 : wide ? 4 : 3) ||
        (small && zoom > 4 && !kneeMode && level !== LIG && t.p !== active)
      )
        continue
      if (
        active !== t.p &&
        (Math.min(t.ax, w - t.ax) < (small ? 76 : 122) || t.ay < h * 0.05 || t.ay > h * 0.91)
      )
        continue
      if (wide && c.some((u) => Math.abs(t.ay - u.ay) < h * 0.115)) continue
      chosen.add(t.p.k)
      c.push(t)
    }
    for (const [dir, c] of cols.entries()) {
      c.sort((a, b) => a.ay - b.ay)
      let prev = 0
      for (let [i, t] of c.entries()) {
        const p = t.p,
          on = p === active,
          btnEl = btn(nodes, fullname(p), () => select(p), '', tagText(p), 'tag' + (on ? ' on' : ''))
        const pad = small
          ? 5
          : Math.max(14, (w - Math.min(w * 0.69, h * (wide ? 0.52 : 0.82)) - 230) * (wide ? 0.46 : 0.34))
        const gap = small ? 56 : Math.min(88, h * 0.13),
          x = dir ? w - pad - btnEl.offsetWidth : pad
        let y = Math.min(
          h - 24 - (c.length - 1 - i) * gap,
          Math.max(i ? prev + gap : 24, t.ay + (i - (c.length - 1) / 2) * gap * (wide ? 0.18 : 0.55)),
        )
        if ((dir && t.ax > x - 12) || (!dir && t.ax < x + btnEl.offsetWidth + 12)) {
          if (on) y = Math.min(h - 22, Math.max(22, t.ay + (t.ay < h / 2 ? -54 : 54)))
          else {
            btnEl.remove()
            continue
          }
        }
        prev = y
        btnEl.style.left = x + 'px'
        btnEl.style.top = y + 'px'
        const start = x + (dir ? 0 : btnEl.offsetWidth),
          elbow = start + (t.ax - start) * 0.37
        connect(svg, on, start, y, elbow, y, t)
      }
    }
  }
  let destination
  function moveTo(angle = yaw, tilt = pitch, at = center.clone(), size = zoom) {
    cancelAnimationFrame(animation)
    if (starting) {
      yaw = angle
      pitch = tilt
      center.copy(at)
      zoom = size
      return
    }
    destination = { angle, tilt, at, size }
    const y0 = yaw,
      p0 = pitch,
      c0 = center.clone(),
      s0 = zoom,
      beg = performance.now(),
      delta = Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw))
    function animate(now) {
      const t = Math.min(1, (now - beg) / 300),
        ease = t * t * (3 - 2 * t)
      yaw = y0 + delta * ease
      pitch = p0 + (tilt - p0) * ease
      center.lerpVectors(c0, at, ease)
      zoom = s0 + (size - s0) * ease
      invalidate()
      if (t < 1) animation = requestAnimationFrame(animate)
      else destination = null
    }
    animation = requestAnimationFrame(animate)
  }
  function baseScale() {
    return Math.min(w / 820, h / 1820)
  }
  function frameZoom(span, across = span) {
    return Math.min(h / span, w / across) / baseScale()
  }
  function showPreset(view) {
    const [, , angle, tilt, x, y, z, span, across] = view
    preset = view
    moveTo(
      (side * angle * Math.PI) / 180,
      (tilt * Math.PI) / 180,
      new T.Vector3(x * side, y - 855, z),
      frameZoom(span, across),
    )
  }
  function home(orient = true) {
    if (currentViews()) {
      showPreset(currentViews().includes(preset) ? preset : currentViews()[0])
      return
    }
    if (kneeMode === 'joint') {
      moveTo(side * 2.85, 1.08, new T.Vector3(78 * side, -423, 34), frameZoom(150))
      return
    }
    if (kneeMode === 'supports') {
      moveTo(
        (active.k === 'm159' ? -1 : 1) * side * 2.27,
        0,
        new T.Vector3(82 * side, -416, 13),
        frameZoom(156, 183),
      )
      return
    }
    const [x, y, z, length, deg] = regions[region]
    const a = region === '全身' ? Math.PI : ((deg * Math.PI) / 180) * side
    const zoom0 =
      region === '全身'
        ? 1
        : frameZoom(length, region === '肩背' ? 580 : region === '胸腹' ? 480 : length)
    moveTo(
      orient ? a : yaw,
      orient ? (region === '足部' ? 0.62 : 0) : pitch,
      new T.Vector3(x * side, y - 855, z),
      zoom0,
    )
  }
  function focus(suggest = false) {
    const p = active
    let a = yaw,
      tilt = pitch
    if (suggest) {
      const back = ['肩背', '腰盆'].includes(p.r)
      a = back ? 0 : Math.PI
      tilt = 0
      if (p.r === '足部') {
        a = side * 1.9
        tilt = 0.76
      }
      if (
        /肱三头|腓肠|比目鱼|半膜|半腱|股二头|伸腕|指伸肌|腕伸肌|手背|跟骨|跟腱|椎|枕骨|背阔|臀|棘肌|头夹肌|菱形肌|骶骨|腘肌/.test(
          p.cn,
        )
      )
        a = 0
      if (supports.includes(p.k)) a = (p.k === 'm159' ? -1 : 1) * side * 2.27
      if (insideKnee.includes(p.k)) {
        a = 2.85 * side
        tilt = 1.08
      }
      if (/锁骨|胸大肌|腹肌|三角肌锁骨|耻骨|腰大肌|髂肌|肱二头肌/.test(p.cn)) a = Math.PI
      if (/跖|足底|足蚓/.test(p.cn)) tilt = -1.25
      if (/前锯肌|肋骨|肋间|颞肌|咬肌|腓骨/.test(p.cn)) a = p.s * 1.57
      if (p.k === 'm269') a = p.s * 2.26
      if (p.l === LIG) {
        const n = Number(p.k.slice(1))
        if (p.r === '足部') {
          const sole =
            [52, 86, 121, 168, 169, 170, 171, 172, 173, 174, 175, 199, 200].includes(n) || p.k === 'm286'
          a = (side * Math.PI) / 2
          tilt = sole ? -1.45 : 1.3
          if ([10, 11, 12, 35, 116].includes(n)) {
            a = side * (n === 35 ? 1.2 : 1.87)
            tilt = 0.04
          }
          if ([182, 183, 184, 223].includes(n)) {
            a = side * 0.35
            tilt = -0.16
          }
          if ([124, 199, 203, 217, 218].includes(n)) {
            a = side * -1.52
            tilt = n === 199 ? -0.58 : 0
          }
        } else if (p.r === '手部') a = (/背侧/.test(p.cn) ? -0.25 : 2.86) * side
        else if (p.r === '前臂') a = (n === 231 ? -1.48 : 1.84) * side
        else if (p.r === '肩背') a = (/后|横韧带/.test(p.cn) && n !== 220 ? 0.41 : 2.65) * side
        else if (p.r === '腰盆') a = (/后|坐骨/.test(p.cn) ? 0.52 : 2.5) * side
        else if (p.r === '膝部' && !insideKnee.includes(p.k))
          a =
            (p.k === 'j4'
              ? 1.55
              : ['j5', 'j6'].includes(p.k)
                ? -1.54
                : /后|腘/.test(p.cn)
                  ? 0.31
                  : 2.74) * side
        else if (p.r === '头颈' || p.r === '胸腹') a = (/前纵|肋头/.test(p.cn) ? 2.5 : 1.22) * side
      }
    }
    const span = Math.max(11, p.length * (solo ? 1.28 : 1.65), solo ? 0 : p.l === LIG ? 58 : 65)
    moveTo(a, tilt, p.mid.clone(), Math.min(180, frameZoom(span)))
  }
  function select(p, fromList = false) {
    if (!p) return
    const sideChanged = p.s && p.s !== side
    if (p.s) side = p.s
    hidden.delete(p)
    active = p
    if (fromList) {
      preset = null
      const keepKnee = region === '膝部' && isKnee(p) && !$('query').value.trim()
      const detail = kneeDetail(p)
      if (detail || p.k === 'b87' || keepKnee) {
        const stay = keepKnee && kneeMode && included(p) && !detail
        region = '膝部'
        compare = false
        if (!stay) {
          kneeMode = detail
          level = p.l
          hidden.clear()
          shown.clear()
        }
        if (!included(p) && !cover(p)) shown.add(p)
        if (solo) focus(true)
        else if (kneeMode || p.length > 170) home()
        else focus(true)
      } else {
        kneeMode = ''
        if (compare && !included(p)) compare = false
        if (level !== p.l || region !== p.r) shown.clear()
        if (!compare) level = p.l
        if (!compare) region = p.r
        if (p.k === 'l51') preset = jointViews.手部[4]
        if (level === LIG && region === '足部') {
          const views = jointViews.足部
          if (['l168', 'l169', 'l170', 'l171', 'l173', 'l175', 'l200', 'l52'].includes(p.k))
            preset = views[4]
          else if (/足底|跖浅横|籽骨/.test(p.cn)) preset = views[3]
          else if (/背侧|楔|距舟/.test(p.cn)) preset = views[2]
          else if (['l217', 'l218', 'l203', 'l124'].includes(p.k)) preset = inner
          else preset = outer
        }
        if (!included(p) && !cover(p)) shown.add(p)
        focus(true)
      }
      if (window.innerWidth <= 830) $('stage').scrollIntoView({ block: 'start' })
    } else if (
      region !== '全身' &&
      region !== '膝部' &&
      region !== p.r &&
      !compare &&
      !limbs[region] &&
      level !== LIG
    ) {
      region = p.r
    }
    sync(!fromList || !!sideChanged)
  }
  const shown = new Set()
  function allowed(p) {
    return (included(p) || shown.has(p) || (p === active && cover(p))) && !hidden.has(p)
  }
  function defaultPart(orient = false) {
    if (kneeMode === 'joint' && allowed(find('j2'))) return find('j2')
    if (level === LIG) {
      const key = currentViews() ? (preset || currentViews()[0])[1] : 'l9'
      const landmark = find(key)
      if (landmark && allowed(landmark)) return landmark
    }
    const useBack = region === '全身' && !orient && Math.cos(yaw) > 0.3
    const ideal = find(
      useBack ? ['m330', 'm215', 'm148', 'b107', 'm117'][level] : regions[region][5 + level],
    )
    return ideal && allowed(ideal)
      ? ideal
      : parts.find((q) => q.r === region && q.l === level && (!q.s || q.s === side) && allowed(q)) ||
          parts.find((q) => allowed(q) && (!q.s || q.s === side))
  }
  function applyLayer(l, orient = false, detail = '', view = null) {
    kneeMode = detail
    preset = view
    compare = l === COMPARE
    level = compare ? 1 : l
    solo = false
    hidden.clear()
    shown.clear()
    if (compare) region = '肩背'
    active = defaultPart(orient)
    $('query').value = ''
    home(orient || compare || region === '膝部' || level === LIG)
    sync(true)
  }
  function soloMode() {
    solo = !solo
    if (solo) focus()
    else home()
    sync()
  }
  function toggleHide(p) {
    if (!p.visible) {
      hidden.delete(p)
      shown.add(p)
      if (solo) home()
      solo = false
    } else {
      if (solo) {
        solo = false
        home()
      }
      shown.delete(p)
      hidden.add(p)
    }
    if (!allowed(active)) {
      let other =
        parts.find((q) => allowed(q) && q.r === p.r && q.l === p.l && q.s === side) ||
        defaultPart() ||
        parts.find(allowed)
      if (other) {
        active = other
        if (other.s) side = other.s
      } else hidden.delete(active)
    }
    sync()
  }
  const nav = Object.keys(regions).map((r) =>
    btn(
      $('regions'),
      r,
      () => {
        region = r
        if (r === '膝部') applyLayer(4, true, 'supports')
        else
          applyLayer(
            level === 3 ? 3 : level === LIG || r === '足部' || r === '手部' ? LIG : r === '肩背' ? 1 : 0,
            true,
          )
      },
      '',
      r,
    ),
  )
  const supportButton = btn(
    $('layers'),
    '髌内外侧支持带与髌骨',
    () => applyLayer(4, true, 'supports'),
    '',
    '支持带',
  )
  const jointButton = btn(
    $('layers'),
    '移去股骨与髌骨，俯看半月板和交叉韧带',
    () => applyLayer(LIG, true, 'joint'),
    '',
    '关节内',
  )
  jointButton.id = 'joint'
  const layerBtns = names.map((x, i) => btn($('layers'), x, () => applyLayer(i), '', x))
  $('layers').insertBefore(layerBtns[LIG], layerBtns[4])
  const special = btn(
    $('layers'),
    '对照肩胛提肌、小菱形肌和大菱形肌',
    () => applyLayer(COMPARE),
    '',
    '内缘对照',
    'special',
  )
  const viewBtns = [
    ['背面', 0],
    ['右侧', Math.PI / 2],
    ['正面', Math.PI],
    ['左侧', -Math.PI / 2],
  ].map(([val, a]) => [btn($('views'), val, () => moveTo(a, 0), '', val), a])
  let displayedViews,
    presetBtns = []
  function syncViews() {
    const views = currentViews()
    if (views === displayedViews) return
    displayedViews = views
    for (const [b] of viewBtns) b.hidden = !!views
    for (const [b] of presetBtns) b.remove()
    presetBtns = (views || []).map((v) => [
      btn($('views'), v[0], () => applyLayer(LIG, true, '', v), '', v[0]),
      v,
    ])
  }
  const tagsBtn = btn(
    $('switches'),
    '显示或关闭标注',
    () => {
      showLabels = !showLabels
      mark(tagsBtn, showLabels)
      invalidate()
    },
    'label',
  )
  mark(tagsBtn, true)
  btn(
    $('switches'),
    '重置视角和图层',
    () => {
      side = 1
      showLabels = true
      mark(tagsBtn, true)
      region = '全身'
      applyLayer(0, true)
    },
    'reset',
  )
  if (document.fullscreenEnabled)
    btn(
      $('switches'),
      '切换全屏',
      () => (document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen()),
      'full',
    )
  btn($('tools'), '缩小', () => adjust(0.82), 'minus')
  $('tools').insertAdjacentHTML('beforeend', '<span id="zoomval">100%</span>')
  btn($('tools'), '放大', () => adjust(1.22), 'plus')
  const single = btn($('ops'), '单独查看选中结构', soloMode, 'solo', '单独查看')
  single.id = 'solo'
  btn($('ops'), '放大至选中结构', () => focus(), 'focus', '聚焦')
  btn($('ops'), '隐藏选中结构', () => toggleHide(active), 'closed', '隐藏')
  const sBtns = [-1, 1].map((s) =>
    btn(
      $('sides'),
      s == 1 ? '右侧' : '左侧',
      () => {
        if (s !== side && region !== '全身') {
          for (const set of [hidden, shown]) {
            const moved = Array.from(set, (p) => find(p.k, s)).filter(Boolean)
            set.clear()
            moved.forEach((p) => set.add(p))
          }
        }
        side = s
        if (active.s) {
          let p = find(active.k, s)
          if (p) {
            if (!allowed(p)) shown.add(p)
            if (active.s !== s) {
              // Mirror the intended destination even if the previous camera transition is still running.
              const goal = destination || { angle: yaw, tilt: pitch, at: center, size: zoom }
              const at = goal.at.clone()
              at.x *= -1
              moveTo(-goal.angle, goal.tilt, at, goal.size)
            }
            select(p)
          }
        }
        sync(true)
      },
      '',
      s == 1 ? '右侧' : '左侧',
    ),
  )
  const exerciseKeys = new Set(
    Object.values(exercises)
      .flat()
      .flatMap((row) => [...row.muscles, ...(row.secondary || [])]),
  )
  const exerciseParts = parts.filter((p) => exerciseKeys.has(p.k))
  // The exercise region may describe a joint, while the selected muscle spans another region.
  function exerciseView(p, move) {
    const r = p.r
    const k = p.k
    if (r === '肩背') {
      if (k === 'm9') moveTo(side * 1.25, 0, new T.Vector3(60 * side, 490, 0), frameZoom(480, 500))
      return
    }
    const both = move.bilateral && !!limbs[r]
    let [x, y, z, span, angle] = regions[r]
    let tilt = 0,
      across = span
    if (r === '头颈') {
      angle = k === 'm250' ? 122 : ['m149', 'm150'].includes(k) ? 180 : 12
      y = 1498
      span = 295
    }
    if (r === '胸腹') {
      if (['m68', 'm118', 'm331'].includes(k)) angle = 132
      y = /胸大肌/.test(p.cn) ? 1320 : 1130
      span = 500
    }
    if (r === '腰盆') {
      angle = ['m96', 'm203'].includes(k) ? 168 : ['m88', 'm89', 'm90'].includes(k) ? 41 : 0
      y = ['m99', 'm167', 'm208'].includes(k) ? 1050 : 962
      span = 510
    }
    if (r === '上臂' || r === '前臂') {
      angle = /肱三头|肘肌|腕.*伸肌|指伸肌/.test(p.cn) ? 28 : 158
      if (both) {
        x = 0
        angle = angle < 90 ? 0 : 180
        across = 655
      }
    }
    if (r === '手部') {
      angle = k === 'm53' ? 4 : 176
      span = 245
    }
    if (r === '大腿' || r === '小腿') {
      angle = /半腱|半膜|股二头|腓肠|比目鱼|趾长屈肌/.test(p.cn)
        ? 6
        : /收肌|股薄肌/.test(p.cn)
          ? 228
          : 163
      if (r === '大腿') {
        y = 662
        span = 650
      }
      if (both) {
        x = 0
        angle = angle < 90 ? 0 : 180
      }
    }
    if (r === '足部') {
      angle = 90
      tilt = k === 'm52' ? 1.34 : -1.34
      span = 198
      across = 308
    }
    moveTo(
      (side * angle * Math.PI) / 180,
      tilt,
      new T.Vector3(x * side, y - 855, z),
      frameZoom(span, across),
    )
  }
  const stretchPanel = setupExercises(exercises, {
    areas: Object.keys(regions),
    currentArea: () => region,
    nameOf: (id) => text[id][0],
    refresh: () => {
      scheduleLoads()
      const both = !!(stretchPanel.movement()?.bilateral && limbs[region])
      const sole = !!(stretchPanel.movement() && region === '足部')
      if (pairedLimbs === both && footExercise === sole) return invalidate()
      footExercise = sole
      pairedLimbs = both
      sync()
    },
    changeSide: (s) => sBtns[s === 1 ? 1 : 0].click(),
    selectMuscle: (id, move) => {
      const muscle = find(id)
      region = move.region === '膝部' && isKnee(muscle) ? '膝部' : muscle.r
      applyLayer(trio.includes(id) ? COMPARE : muscle.l, true)
      select(muscle)
      exerciseView(muscle, move)
      return muscle
    },
  })
  $('unhide').onclick = () => {
    hidden.clear()
    shown.clear()
    solo = false
    if (!allowed(active)) active = defaultPart()
    sync()
  }
  $('query').oninput = () => directory(true)

  const quick = [
    'm139',
    'm216',
    'm215',
    'm298',
    'm113',
    'm319',
    'm320',
    'm227',
    'm269',
    'm20',
    'm330',
    'm48',
    'm9',
    'm134',
    'b107',
    'b7',
    'b49',
    'm251',
    'm211',
    'm68',
    'm212',
    'm88',
    'm323',
  ]
  const order = (p) => (quick.includes(p.k) ? quick.indexOf(p.k) : 50 + p.id)
  const normalize = (s) => s.toLowerCase().replace(/[ ·（）()\-]/g, '')
  const allRows = parts.slice().sort((a, b) => order(a) - order(b))
  const kneeAliases = {
    m131: '髌骨外侧支持带外侧髌支持带髌支持带',
    m159: '髌骨内侧支持带内侧髌支持带髌支持带',
    j0: 'ACL前十字韧带',
    j1: 'PCL后十字韧带',
    j4: 'LCL',
    j5: 'MCL',
    j6: 'MCL',
  }
  const ligamentAliases = {
    l11: 'ATFL 距腓前束',
    l35: 'CFL 腓跟韧带',
    l183: 'PTFL',
    l12: 'AITFL 下胫腓前韧带 胫腓前韧带',
    l184: 'PITFL 下胫腓后韧带 胫腓后韧带',
    l223: '下胫腓横韧带',
    l199: 'spring ligament 弹簧韧带 跟舟跖侧韧带',
    l121: '跖长韧带',
    l168: '跖短韧带',
    l34: '分叉韧带',
    l36: '分叉韧带',
    l49: 'Lisfranc',
    l66: '跗跖背侧韧带',
    l175: '跗跖足底韧带',
    l42: '喙锁韧带',
    l225: '喙锁韧带',
    l207: '舟月韧带',
    l2: '环状韧带',
    l231: '肘内侧副韧带',
    l191: '肘外侧副韧带',
    m192: '足底筋膜 跖筋膜',
  }
  const ankleSide = (k) =>
    ['l11', 'l35', 'l183'].includes(k)
      ? '外踝 踝关节外侧韧带'
      : ['l217', 'l218', 'l203'].includes(k)
        ? '内踝 踝关节内侧韧带 deltoid ligament'
        : ''
  for (const p of parts) {
    const near =
      p.r === '足部'
        ? '足踝 脚' + (p.box.max.y > -810 ? '脚踝 踝关节 ankle ' : '') + ankleSide(p.k)
        : p.r === '手部' && p.box.max.y > -26
          ? '腕关节 手腕'
          : p.r === '前臂' && p.box.max.y > 190
            ? '肘关节 手肘'
            : p.r === '腰盆' && p.box.min.y < 19
              ? '髋关节'
              : ''
    p.search = normalize(
      [
        p.cn,
        p.en,
        p.r,
        near,
        isKnee(p) ? '膝盖膝部膝关节knee' : '',
        kneeAliases[p.k] || ligamentAliases[p.k] || '',
        { m20: '上斜方肌', m330: '中斜方肌', m241: '三角肌后束 后三角肌' }[p.k] || '',
      ].join('|'),
    )
  }
  const list = $('list')
  list.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const p = parts[Number(b.parentElement.dataset.id) - 1]
    if (b.classList.contains('eye')) toggleHide(p)
    else select(p, true)
  }
  let directoryKey,
    directoryRows = []
  function directory(top) {
    const q = normalize($('query').value)
    const qs = q.startsWith('左') ? -1 : q.startsWith('右') ? 1 : side
    const key = JSON.stringify([q, qs, region, level])
    if (key === directoryKey) {
      for (const item of directoryRows) {
        const { p, node } = item
        if (item.selected !== (p === active)) {
          item.selected = p === active
          node.classList.toggle('on', item.selected)
          node.querySelector('.dot').style.background = item.selected ? '#008779' : colorOf(p)
        }
        if (item.visible !== p.visible) {
          item.visible = p.visible
          node.classList.toggle('off', !p.visible)
          const eye = node.querySelector('.eye')
          eye.title = (p.visible ? '隐藏' : '显示') + p.cn
          eye.setAttribute('aria-label', eye.title)
          eye.innerHTML = icon(p.visible ? 'eye' : 'closed')
        }
      }
      if (top) scrollDirectory(q)
      return
    }
    directoryKey = key
    const sy = top ? 0 : list.scrollTop
    const needle = q.replace(/^[左右]侧?/, '')
    const includedParts = allRows.filter(
      (p) =>
        (!p.s || p.s === qs) &&
        (q
          ? p.search.includes(needle)
          : region === '膝部'
            ? isKnee(p)
            : region === '全身' || p.r === region || (level === LIG && p.l === LIG && jointPart(p))),
    )
    const rank = region === '膝部' ? kneeOrder : jointOrder[region]
    if (rank) {
      const priority = (p) => (rank.includes(p.k) ? rank.indexOf(p.k) : 100)
      includedParts.sort((a, b) => priority(a) - priority(b))
    }
    const groups = [level, ...[0, 1, 2, 3, LIG, 4].filter((i) => i !== level)]
    const blocks = []
    for (const l of groups) {
      const rows = includedParts.filter((p) => p.l === l)
      if (!rows.length) continue
      blocks.push('<h4>' + titleLayers[l] + '  ·  ' + rows.length + '</h4>')
      for (const p of rows) {
        const visible = p.visible
        blocks.push(
          '<div data-id="' +
            p.id +
            '" class="row' +
            (active === p ? ' on' : '') +
            (!visible ? ' off' : '') +
            '"><button class="pick" title="' +
            fullname(p) +
            '"><i class="dot" style="background:' +
            (p === active ? '#008779' : colorOf(p)) +
            '"></i>' +
            p.cn +
            '</button><button class="eye" aria-label="' +
            (visible ? '隐藏' : '显示') +
            p.cn +
            '" title="' +
            (visible ? '隐藏' : '显示') +
            p.cn +
            '">' +
            icon(visible ? 'eye' : 'closed') +
            '</button></div>',
        )
      }
    }
    list.innerHTML = blocks.join('') || '<div id="empty">没有匹配的结构，试试「肩」或「肋骨」。</div>'
    directoryRows = Array.from(list.querySelectorAll('.row'), (node) => {
      const p = parts[Number(node.dataset.id) - 1]
      return { node, p, visible: p.visible, selected: p === active }
    })
    if (top) scrollDirectory(q)
    else list.scrollTop = sy
  }
  function scrollDirectory(q) {
    list.scrollTop = 0
    if (!q) {
      const current = list.querySelector('.on')
      if (current && current.offsetTop > list.clientHeight - 25) list.scrollTop = current.offsetTop - 45
    }
  }
  function sync(top = false) {
    catalogOnly = false
    const a = active
    for (const p of parts) {
      p.visible = solo ? p === a : allowed(p)
      if (p.ready) p.mesh.visible = p.visible
      setState(p, p === a ? 2 : 0)
    }
    syncGhost()
    scheduleLoads()
    const knee = region === '膝部'
    syncViews()
    $('cat').textContent = [
      knee ? '膝部' : a.r,
      sideOf(a),
      kneeMode === 'supports' ? '髌骨与支持带' : kneeMode === 'joint' ? '关节内' : titleLayers[a.l],
    ].join('  /  ')
    $('title').textContent = a.cn
    $('eng').textContent = a.en
    const extra = {
      m139: '上端连到颈椎，下端紧邻小菱形肌。',
      m216: '夹在肩胛提肌和大菱形肌之间的一条窄肌带。',
      m215: '沿肩胛骨内侧缘向下延伸，上方是小菱形肌。',
      b107: '背面凸起的骨脊是肩胛冈，分隔冈上肌和冈下肌。',
      m113: '属于肩袖，位于肩胛冈下方。',
      m298: '属于肩袖，从肩峰下方穿过。',
      m330: '切到肩胛层，可看到下方的大小菱形肌。',
    }
    extra.m131 = '从髌骨往小腿细骨（腓骨）这一侧看。'
    extra.m159 = '在髌骨朝向另一条腿的一侧。'
    if (region === '足部' && level === LIG) {
      extra.l11 = '外踝前方的青绿色短带。切到「内踝」可对照三角韧带。'
      extra.l121 = '切到「足底深层」，可看到它下面的跟骰足底韧带。'
      if (soleDeep()) extra.l168 = '这里已移开足底长韧带和跖浅横韧带。'
    }
    $('facts').innerHTML = [a.location, a.action, extra[a.k]]
      .filter(Boolean)
      .map((v, i) => '<b>' + ['位置', '作用', '辨认'][i] + '</b><span>' + v + '</span>')
      .join('')
    nav.forEach((b) => mark(b, b.textContent === region))
    layerBtns[1].textContent = region === '肩背' ? '肩胛层' : '中层'
    special.hidden = region !== '肩背' && region !== '全身'
    supportButton.hidden = jointButton.hidden = !knee
    mark(supportButton, kneeMode === 'supports')
    mark(jointButton, kneeMode === 'joint')
    mark(single, solo)
    single.innerHTML = icon('solo') + (solo ? '退出单独查看' : '单独查看')
    $('unhide').hidden = hidden.size === 0 && shown.size === 0
    mark(special, compare)
    layerBtns.forEach((b, i) => mark(b, !compare && !kneeMode && i === level))
    sBtns.forEach((b, i) => mark(b, i === (side === 1 ? 1 : 0)))
    directory(top)
    stretchPanel.update(a)
    invalidate()
  }

  const pointers = new Map()
  let press = null,
    moved = false
  function adjust(r, x = w / 2, y = h / 2) {
    cancelAnimationFrame(animation)
    destination = null
    let old = zoom
    zoom = Math.min(180, Math.max(0.55, zoom * r))
    pan((x - w / 2) * (old / zoom - 1), (y - h / 2) * (old / zoom - 1))
  }
  function pan(dx, dy) {
    center.add(new T.Vector3(-dx / scale, dy / scale, 0).applyQuaternion(cam.quaternion))
    invalidate()
  }
  function point(e) {
    let rect = canvas.getBoundingClientRect()
    return new T.Vector2(e.clientX - rect.left, e.clientY - rect.top)
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  let wheelTimer
  function endGesture() {
    if (!pointers.size && fastMode.value) {
      fastMode.value = false
      invalidate()
    }
  }
  canvas.onwheel = (e) => {
    fastMode.value = true
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(endGesture, 85)
    e.preventDefault()
    let p = point(e)
    adjust(
      Math.exp(-Math.max(-150, Math.min(150, e.deltaY * (e.deltaMode ? 15 : 1))) * 0.0019),
      p.x,
      p.y,
    )
  }
  canvas.onpointerdown = (e) => {
    cancelAnimationFrame(animation)
    destination = null
    press = point(e)
    pointers.set(e.pointerId, press)
    moved = pointers.size > 1
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
    $('tip').style.display = 'none'
  }
  canvas.onpointermove = (e) => {
    let q = point(e),
      prev = pointers.get(e.pointerId)
    if (!prev) {
      if (
        pointers.size ||
        e.pointerType === 'touch' ||
        (!cache && (showLabels || destination || fastMode.value || mobile.matches))
      )
        return
      const p = pick(q.x, q.y)
      if (p !== hover) {
        if (hover && hover !== active) setState(hover, 0)
        if (p && p !== active) setState(p, 1)
        hover = p
        canvas.style.cursor = p ? 'pointer' : 'grab'
        if (!frame) frame = requestAnimationFrame(draw)
      }
      const tip = $('tip')
      tip.style.display = p ? 'block' : 'none'
      if (p) {
        tip.textContent = fullname(p)
        tip.style.left = Math.min(q.x + 15, w - tip.offsetWidth - 4) + 'px'
        tip.style.top = Math.max(0, q.y - 38) + 'px'
      }
      return
    }
    if (!moved && q.distanceTo(press) < 4) return
    moved = true
    fastMode.value = true
    const dx = q.x - prev.x,
      dy = q.y - prev.y
    if (pointers.size === 2) {
      const p = Array.from(pointers.values()).find((p) => p !== prev)
      if (p && p.distanceTo(prev) > 1) {
        adjust(q.distanceTo(p) / p.distanceTo(prev))
        pan(dx / 2, dy / 2)
      }
    } else if (e.buttons === 2 || e.shiftKey || e.buttons === 4) pan(dx, dy)
    else {
      yaw -= dx * 0.009
      pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.009))
      invalidate()
    }
    pointers.set(e.pointerId, q)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    endGesture()
    canvas.style.cursor = 'grab'
    if (!moved && e.button === 0) {
      let q = point(e)
      select(pick(q.x, q.y))
    }
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    endGesture()
    moved = true
  }
  canvas.onpointerleave = () => {
    $('tip').style.display = 'none'
    if (hover && hover !== active) {
      setState(hover, 0)
      hover = null
      if (!frame) frame = requestAnimationFrame(draw)
    }
  }
  canvas.ondblclick = (e) => {
    const p = point(e)
    if (pick(p.x, p.y)) focus()
    else home()
  }
  document.addEventListener('keydown', (e) => {
    if ($('help').open || stretchPanel.handleKey(e) || e.target.tagName === 'INPUT') return
    if (e.key === 'Escape' && solo) soloMode()
    if (e.key === '+' || e.key === '=') adjust(1.22)
    if (e.key === '-') adjust(0.82)
  })
  resize()
  function fromHash() {
    if (location.hash === '#exercises') {
      if (starting) sync(true)
      stretchPanel.openLibrary('全身')
      catalogOnly = true
      return
    }
    const movement = location.hash.match(/^#(stretch|strength)(?:\/([a-z-]+))?$/)
    if (movement) {
      side = 1
      stretchPanel.launch(movement[1], movement[2])
      return
    }
    stretchPanel.close()
    if (location.hash === '#foot' || location.hash === '#ankle') {
      region = '足部'
      applyLayer(LIG, true)
    }
    if (location.hash === '#hand') {
      region = '手部'
      applyLayer(LIG, true)
    }
    if (location.hash === '#ligaments') {
      region = '全身'
      applyLayer(LIG, true)
    }
    if (location.hash === '#knee') {
      region = '膝部'
      applyLayer(4, true, 'supports')
    }
    if (location.hash === '#shoulder') {
      region = '肩背'
      applyLayer(1, true)
    }
    if (location.hash === '#bones') {
      region = '全身'
      applyLayer(3, true)
    }
    if (location.hash === '#compare') applyLayer(COMPARE, true)
    if (starting && !directoryKey) sync(true)
    else if (!location.hash && !starting) {
      region = '全身'
      applyLayer(0, true)
    }
  }
  fromHash()
  starting = false
  new ResizeObserver(resize).observe(field)
  mobile.addEventListener('change', resize)
  window.addEventListener('resize', resize)
  window.addEventListener('hashchange', fromHash)
}
boot().catch((err) => {
  console.error(err)
  const s = $('status') || document.createElement('div')
  s.id = 'status'
  s.textContent = '未能载入模型，请用支持 WebGL 2 的新版 Chrome 或 Safari 打开，并启用硬件加速。'
  $('field').append(s)
})
