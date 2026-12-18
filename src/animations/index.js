const specs = [...require('./specs-body'), ...require('./specs-hand'), ...require('./specs-foot')]
const animations = Object.fromEntries(specs.map((s) => [s.id, s]))
if (specs.length !== Object.keys(animations).length) throw Error('Duplicate exercise animation')
module.exports = animations
