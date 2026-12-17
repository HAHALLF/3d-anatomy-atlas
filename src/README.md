# 图谱源码和模型数据

[返回项目首页](../README.md) · [贡献指南](../CONTRIBUTING.md) · [模型许可](../ATTRIBUTION.md)

## 普通构建

从仓库根目录运行 `npm ci` 和 `npm run build`。构建脚本把 Three.js 的渲染模块、网页脚本、标注、压缩网格与许可说明嵌入模板，写出独立的 `index.html`。已安装依赖后，构建过程不需要联网。

| 修改目标 | 文件 |
| --- | --- |
| 中文名、所属区域、层级、位置或功能说明 | [descriptions.json](descriptions.json) |
| 搜索别名、镜头预设、图层可见性、点选和标注 | [app.js](app.js) |
| 全身动作、解剖结构编号、步骤和资料链接 | [exercises/](exercises/) |
| 动作面板与插图 | [stretches.js](stretches.js)、[stretches.css](stretches.css)、[illustrations/](illustrations/) |
| 布局、样式、说明弹窗 | [atlas.html](atlas.html) |
| 浏览器依赖与单文件打包 | [build.cjs](build.cjs) |

可用链接片段直接进入某个视角。现有入口为 `#shoulder`、`#compare`、`#exercises`、`#stretch`、`#strength`、`#knee`、`#foot`（或 `#ankle`）、`#hand`、`#bones` 和 `#ligaments`。

## 全身动作库

`#exercises` 打开全身目录。`#stretch` 和 `#strength` 保留肩背部的入口。用 `#stretch/neck-flexion` 或 `#strength/foot-towel-curl` 可直接打开指定动作。

- 每个动作的 `id` 在所有分区间唯一。`type` 为 `stretch` 或 `strength`，`region` 按动作部位分类。膝部动作可关联跨膝关节的大腿或小腿肌肉。`muscles` 列出重点观察的肌肉，`secondary` 可列出协同肌肉。多个动作可以对应同一块肌肉。翻页时默认选中第一项，从肌肉详情进入则优先保留当前选中项。
- 图示默认以人体自身的右侧为例。单侧动作选左侧时会水平翻转图形，文案中的 `{同}` 和 `{对}` 分别替换为选中侧和对侧。双侧动作设置 `bilateral` 为 true，左右交替的动作可指定 `sideLabel`。
- 自绘图在 [illustrations/](illustrations/) 下的 SVG 文件中提供 `pose-<id>-start`、`pose-<id>-end` 两组图形。三步图在中间增加 `pose-<id>-middle`。使用统一的 180 × 162 坐标范围，尽量复用固定的身体和器械部件，保持各步的视角及比例一致。可参考[鸟狗式](illustrations/bird-dog.svg)。
- 外部插图保留 Workout Guide 的 512 × 512 单色 SVG，路径为 `illustrations/workout-guide/<id>/frame-<编号>.svg`。按实际示范顺序填写 `frames`，其长度应与 `poses` 一致。构建时仅取矢量路径，由页面控制颜色。引用含 Everkinetic 原图的动作时，在 [sources.json](illustrations/workout-guide/sources.json) 中保留对应链接。
- 横向动作可用 `insetY` 指定从原始画框的上下各收去多少单位的空白。各帧共用同一画框，需检查每一帧的边界，给指尖、脚尖和方向箭头留出余量。
- 新增 JSON 或 SVG 文件时，在 [build.cjs](build.cjs) 登记文件名。新增动作请核对姿势、视角、侧别及参考资料，保留[插图署名和改动说明](../ATTRIBUTION.md)，再运行构建和浏览器测试。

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

## 可选操作 · 从上游模型重新生成网格

普通标注与界面修改不涉及这一步。重建网格会覆盖 `src/geometry.json`。

1. 从 [Anatomy Digital v1.0 发布页](https://github.com/MJunJunJun/anatomy-digital-models/releases/tag/v1.0) 下载 `anatomy-digital-models-v1.0-full-glb.zip`。可使用发布页的 `SHA256SUMS.txt` 核对压缩包。
2. 解压后找到 `models` 目录，确认包含 `01_skeletal.glb`、`03_joints.glb` 和 `04_muscles.glb`。
3. 在项目根目录运行以下命令，将示例路径替换为实际目录。

```sh
npm run pack:models -- /path/to/anatomy-digital-models-v1.0-full-glb/models
npm run build
npm run check
npm run test:browser
```

转换脚本会校验三个 GLB 文件的 SHA-256，校正肋头关节内韧带、颞下颌外侧韧带和尺豌韧带的左右标记，进行网格简化、镜像复用和明暗烘焙，然后生成压缩数据。若要换用不同版本的上游模型，应先核对节点名称、编号、侧别和相机视角，再更新对应校验值及[署名](../ATTRIBUTION.md)。不同平台的浮点运算和压缩库可能影响重新生成的文件字节。
