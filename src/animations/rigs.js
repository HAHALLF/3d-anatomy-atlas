const { I, add, sub, mul, mix, rotate, along, unit, dot } = require('./math')
const porcelain = 0xdce6e7,
  cool = 0xc7d6d8,
  joint = 0x9ab3b6
// One pool per scene. Only transforms and shared material references change while playing.
function studio(T) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 1800)
  const geometry = {
    sphere: new T.SphereGeometry(1, 20, 14),
    cylinder: new T.CylinderGeometry(1, 1, 1, 14),
    cone: new T.ConeGeometry(1, 1, 14),
    box: new T.BoxGeometry(),
  }
  const pool = [],
    materials = new Map()
  const active = new T.MeshLambertMaterial({ color: 0x0c9587 })
  const key = new T.DirectionalLight(0xfffafa, 2.05),
    rim = new T.DirectionalLight(0xe3ffff, 1.04)
  key.position.set(-4, 8, 5)
  rim.position.set(5, 3, -4)
  scene.add(new T.HemisphereLight(0xf6ffff, 0xb4cdce, 1.75), key, rim)
  function material(name, color) {
    if (color === 'active') return active
    const alpha = name === 'wall' ? 0.23 : name === 'shade' ? 0.115 : 1
    const id = color + '-' + alpha
    if (!materials.has(id))
      materials.set(
        id,
        new T.MeshLambertMaterial({
          color,
          transparent: alpha < 1,
          opacity: alpha,
          depthWrite: alpha === 1,
        }),
      )
    return materials.get(id)
  }
  let count
  function draw(kind, p, size, color, q = I, name = '') {
    let mesh = pool[count]
    const mat = material(name, color)
    if (!mesh) {
      mesh = new T.Mesh(geometry[kind], mat)
      pool.push(mesh)
      scene.add(mesh)
    }
    count++
    mesh.visible = true
    mesh.material = mat
    mesh.geometry = geometry[kind]
    mesh.position.fromArray(p)
    mesh.quaternion.fromArray(q)
    mesh.scale.fromArray(size)
  }
  function render(renderer, f, view, aspect) {
    count = 0
    active.color.setHex(0x0c9587).multiplyScalar(0.55 + 0.56 * f.intensity)
    if (f.joints.Pelvis) mannequin(f, draw)
    for (const { name, kind, p, size, color, q } of f.props) draw(kind, p, size, color, q, name)
    for (let i = count; i < pool.length; i++) pool[i].visible = false
    const { target, yaw, pitch, distance, span, across } = view
    const h = Math.max(span, across / aspect) / view.zoom / 2
    camera.top = h
    camera.bottom = -h
    camera.right = h * aspect
    camera.left = -camera.right
    camera.position.fromArray(
      add(
        target,
        mul(
          [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)],
          distance,
        ),
      ),
    )
    camera.lookAt(...target)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  return render
}
function mannequin(f, draw) {
  // Offset fusiform muscle patches in the plane normal to the bone.
  function muscle(a, b, normal, width) {
    const dir = unit(sub(b, a))
    const radial = unit(sub(normal, mul(dir, dot(dir, normal))))
    const offset = mul(radial, width * 0.54)
    limb(add(mix(a, b, 0.14), offset), add(mix(a, b, 0.84), offset), width * 0.62, 'active')
  }
  const P = (k) => f.joints[k].p,
    Q = (k) => f.joints[k].q
  const oval = (p, size, c = porcelain, q) => draw('sphere', p, size, c, q)
  const ball = (p, r, c) => oval(p, [r, r, r], c)
  function limb(a, b, r, c, extra = 2) {
    oval(mix(a, b, 0.5), [r, Math.hypot(...sub(a, b)) * 0.5 + extra, r], c, along(a, b))
  }
  const at = (key, x, y, z) => add(P(key), rotate(Q(key), [x, y, z]))
  const torso = Q('Pelvis'),
    face = Q('Head')
  oval(P('Pelvis'), [16, 12, 11], cool, torso)
  // Taper the waist into the rib cage.
  draw('cylinder', mix(P('Pelvis'), P('Spine'), 0.61), [12.7, 23, 9.1], cool, torso)
  limb(at('Chest', -16, -2, 0), at('Chest', 16, -2, 0), 6.7, porcelain)
  oval(mix(P('Pelvis'), P('Spine'), 0.63), [13.4, 18, 9.8], cool, along(P('Pelvis'), P('Spine')))
  oval(mix(P('Spine'), P('Chest'), 0.53), [19.7, 19, 11.4], porcelain, along(P('Spine'), P('Chest')))
  limb(P('Chest'), P('Head'), 6.5, cool)
  oval(P('Head'), [9.7, 12, 10.2], porcelain, face)
  oval(at('Head', 0, -4, 3), [7.6, 7.7, 7.7], porcelain, face)
  oval(at('Head', 0, -0.9, 10), [1.65, 3, 2.5], cool, face)
  for (const d of [-1, 1]) {
    const k = d < 0 ? 'R' : 'L',
      get = (n) => P(k + n),
      on = (n) => f.highlight.includes(k + n)
    const shoulder = get('Shoulder'),
      elbow = get('Elbow'),
      hand = get('Hand'),
      hip = get('Hip'),
      knee = get('Knee'),
      ankle = get('Ankle'),
      toe = get('Toe')
    oval(at('Head', 9.24 * d, -0.5, 0), [1.7, 3, 1.88], cool, face)
    oval(at('Head', 3.8 * d, 1, 9.49), [2.1, 0.75, 0.74], 0x526e74, face)
    ball(shoulder, 7.2, on('Shoulder') ? 'active' : cool)
    limb(shoulder, elbow, 5.96, porcelain)
    if (on('Biceps') || on('Triceps'))
      muscle(shoulder, elbow, rotate(torso, [d * 0.5, 0, on('Biceps') ? 1 : -1]), 6)
    ball(elbow, 4.65, joint)
    limb(elbow, hand, 4.98, cool)
    oval(hand, [4.2, 5, 4], porcelain, along(elbow, hand))
    limb(hip, knee, 8.76, porcelain)
    if (on('Quad') || on('Inner') || on('Hamstring')) {
      const normal = on('Inner')
        ? rotate(torso, [-d, 0.4, 0.5])
        : [0.42 * d, knee[2] - hip[2], hip[1] - knee[1]]
      if (!on('Inner')) {
        normal[0] *= 44
        if (on('Hamstring')) {
          normal[1] *= -1
          normal[2] *= -1
        }
      }
      muscle(hip, knee, normal, 8.8)
    }
    ball(knee, 6.52, joint)
    limb(knee, ankle, 6.46, cool)
    if (on('Calf') || on('Soleus')) {
      const lower = on('Soleus')
      muscle(
        mix(knee, ankle, lower ? 0.28 : 0),
        mix(knee, ankle, lower ? 0.92 : 0.69),
        [d * 0.5, 0, -1],
        6.6,
      )
    }
    ball(ankle, 5.1, joint)
    limb(ankle, toe, 4.67, porcelain, 4)
    if (ankle[1] <= 7.01 && toe[1] <= 4.1) oval(add(ankle, [0, -3, 0]), [5, 4, 6], cool)
    if (on('Glute')) oval(at('Pelvis', 9 * d, 0, -6), [9.7, 10, 7], 'active', torso)
    if (on('Flexor')) oval(at('Pelvis', 10 * d, -4, 6), [6, 10, 4], 'active', torso)
    if (on('AnteriorNeck')) limb(at('Chest', 4 * d, 0, 4), at('Head', 4 * d, -7, 2), 3.64, 'active')
    if (on('Lumbar')) oval(at('Spine', 5 * d, -8, -8), [4.8, 14, 3.8], 'active', torso)
    if (on('Cuff')) limb(at('Chest', 9 * d, -7, -8), at('Chest', 21 * d, 0, -4), 4.8, 'active')
    if (on('Neck')) limb(at('Chest', 6 * d, 0, -2), at('Head', 5 * d, -7, -3), 3.75, 'active')
    if (on('Trap')) limb(at('Neck', 3 * d, 3, -3), at('Chest', 17 * d, -2, -4), 4.15, 'active')
    if (on('Back')) oval(at('Chest', 7 * d, -10, -9), [7, 12, 3.68], 'active', torso)
    if (on('Lat')) oval(at('Spine', 12 * d, 5, -5), [5.7, 15, 4.67], 'active', torso)
    if (on('Chest')) oval(at('Chest', 8 * d, -9, 8), [9.5, 6.5, 3.75], 'active', torso)
    if (on('Core')) oval(at('Spine', 6 * d, -4, 8), [6.7, 14, 4], 'active', torso)
    for (const p of [ankle, knee, hand, hip, shoulder])
      if (p[1] < 17) draw('sphere', [p[0], 0.1, p[2]], [11, 0.095, 15], 0x294445, I, 'shade')
  }
  draw('sphere', [0, -0.29, 0], [65, 0.26, 64], 0x64868a, I, 'shade')
}
module.exports = studio
