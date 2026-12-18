# 图谱源码和模型数据

[返回项目首页](../README.md) · [贡献指南](../CONTRIBUTING.md) · [模型许可](../ATTRIBUTION.md)

## 普通构建

从仓库根目录运行 `npm ci` 和 `npm run build`。构建脚本核对模型和标注的 SHA-256、分包压缩前后的指纹、大小和行号，再将渲染代码、动作、标注、包围盒和分包索引嵌入 `index.html`。运行 `npm run preview` 后在 [本地预览](http://127.0.0.1:4173/3d-anatomy-atlas/) 查看。运行 `npm run build:offline` 会将三个压缩包嵌入 `dist/3d-anatomy-atlas-offline.html`，可直接通过文件打开。已安装依赖后，构建过程不需要联网。

| 修改目标 | 文件 |
| --- | --- |
| 中文名、所属区域、层级、位置或功能说明 | [descriptions.json](descriptions.json) |
| 搜索别名、镜头预设、图层可见性、点选和标注 | [app.js](app.js) |
| 全身动作、解剖结构编号、步骤和资料链接 | [exercises/](exercises/) |
| 动作面板与 3D 动画 | [stretches.js](stretches.js)、[stretches.css](stretches.css)、[animations/](animations/) |
| 布局、样式、说明弹窗 | [atlas.html](atlas.html) |
| 浏览器依赖与单文件打包 | [build.cjs](build.cjs) |

可用链接片段直接进入某个视角。现有入口为 `#shoulder`、`#compare`、`#exercises`、`#stretch`、`#strength`、`#knee`、`#foot`（或 `#ankle`）、`#hand`、`#bones` 和 `#ligaments`。

## 全身动作库

`#exercises` 打开全身目录。`#stretch` 和 `#strength` 保留肩背部的入口。用 `#stretch/neck-flexion` 或 `#strength/foot-towel-curl` 可直接打开指定动作。

- 每个动作的 `id` 在所有分区间唯一。`type` 为 `stretch` 或 `strength`，`region` 按动作部位分类。膝部动作可关联跨膝关节的大腿或小腿肌肉。`muscles` 列出重点观察的肌肉，`secondary` 可列出协同肌肉。多个动作可以对应同一块肌肉。翻页时默认选中第一项，从肌肉详情进入则优先保留当前选中项。
- 动画默认以人体自身的右侧为例。单侧动作选左侧时会沿矢状面反射关节、道具与相机，文案中的 `{同}` 和 `{对}` 分别替换为选中侧和对侧。双侧动作设置 `bilateral` 为 true，左右交替的动作可指定 `sideLabel`。
- 在 [animations/](animations/) 中按全身、手或足选择对应的 `specs-*.js`。每项定义相机、时长、预览时刻、阶段跳转点、肌群区域、器械和姿态函数。`phaseTimes` 与动作的 `poses` 一一对应。
- `math.js` 使用厘米、Y 轴向上、面向 +Z，人体右侧为 −X。可在 Node 中使用 `evaluateExercise(spec, t, side)` 采样，归一化时间从 0 到 1，右侧传 1，左侧传 −1。渲染器和测试共用同一份关节及道具数据。
- `rigs.js` 复用场景资源。`player.js` 管理详情和缩略图共享的渲染器、播放和轨道视角。调试时可用 `window.exercisePlayer.getState()` 查看当前状态。
- 新增动作请同步更新目录数量校验，核对姿势、接触点、视角、侧别及参考资料，再运行构建和浏览器测试。

## 结构编号和分层

`descriptions.json` 中每项依次记录中文名、区域、层级、位置和作用。键名由来源文件和结构编号生成。编号按原始 GLB 去掉左右后缀后的名称首次出现顺序分配，不能按当前目录顺序重新编号。

| 前缀 | 模型来源 |
| --- | --- |
| `b` | 骨骼系统 |
| `m` | 肌肉系统，包括部分肌腱、筋膜和支持带 |
| `l` | 关节系统 |
| `j0` 至 `j7` | 早期膝部视图的八个关节结构，顺序见 [pack.cjs](pack.cjs) 的 `kneeJoints` |

0、1、2 对应浅、中、深层肌肉，3 对应骨骼，4 对应附属结构，5 对应韧带及相关关节结构。足底深层和掌深层等视角额外移开部分遮挡结构。修改层级后请核对常用视角、搜索结果和左右侧标注。

## 网格格式

[geometry.json](geometry.json) 包含 `meta` 和 `bytes`。每行元数据依次为编号、英文名、侧别、顶点数、索引数和是否复用镜像。侧别为 1（右）、-1（左）或 0（中线）。对称结构可由一个网格生成左右两侧，不对称结构允许同一编号对应两行。

将 `bytes` 从 Base64 解码后用 gzip 解压，按元数据顺序读取每个网格的三个坐标流、明暗值、组织类型和三角形索引。坐标以 1/32 毫米为单位。坐标和索引采用差分编码，再用 ZigZag 和变长整数存储。可对照[数据测试](../tests/geometry.test.cjs)理解解码过程。

## 在线分包

修改 `geometry.json` 或 `descriptions.json` 后，运行 `npm run pack:web`，再重新构建页面。预处理脚本 [pack-web.cjs](pack-web.cjs) 按标注层级把 0、3 层放入 shell，1、2 层放入 inner，4、5 层放入 extra。三角面数超过 5,000 的网格在锁定边界、组织交界与极值后尝试减面，未通过检查的网格保留原始几何。

[manifest.json](../assets/manifest.json) 中的 `boxes` 按原始行号保存减面前的六个整数极值，单位为 1/32 毫米。各包 `rows` 记录原始行号、新顶点数和索引数。浏览器据此先创建逻辑结构，再解压并按帧解码相应的 `.bin`。发布时需同时包含 `index.html`、清单和当前三个带内容哈希的分包。普通构建和 CI 直接复用分包，避免不同 Node 版本重新压缩产生字节差异。

## 可选操作 · 从上游模型重新生成网格

普通标注与界面修改不涉及这一步。重建网格会覆盖 `src/geometry.json`。

1. 从 [Anatomy Digital v1.0 发布页](https://github.com/MJunJunJun/anatomy-digital-models/releases/tag/v1.0) 下载 `anatomy-digital-models-v1.0-full-glb.zip`。可使用发布页的 `SHA256SUMS.txt` 核对压缩包。
2. 解压后找到 `models` 目录，确认包含 `01_skeletal.glb`、`03_joints.glb` 和 `04_muscles.glb`。
3. 在项目根目录运行以下命令，将示例路径替换为实际目录。

```sh
npm run pack:models -- /path/to/anatomy-digital-models-v1.0-full-glb/models
npm run pack:web
npm run build
npm run check
npm run test:browser
```

转换脚本会校验三个 GLB 文件的 SHA-256，校正肋头关节内韧带、颞下颌外侧韧带和尺豌韧带的左右标记，进行网格简化、镜像复用和明暗烘焙，然后生成压缩数据。若要换用不同版本的上游模型，应先核对节点名称、编号、侧别和相机视角，再更新对应校验值及[署名](../ATTRIBUTION.md)。不同平台的浮点运算和压缩库可能影响重新生成的文件字节。
