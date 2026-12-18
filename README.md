# 3D Anatomy Atlas · 人体解剖图谱

[![CI](https://github.com/HAHALLF/3d-anatomy-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/HAHALLF/3d-anatomy-atlas/actions/workflows/ci.yml)
[![Code · MIT](https://img.shields.io/badge/code-MIT-00786e)](LICENSE)
[![Models · CC BY-SA 4.0](https://img.shields.io/badge/models-CC_BY--SA_4.0-356476)](ATTRIBUTION.md)

**[打开在线图谱](https://hahallf.github.io/3d-anatomy-atlas/)**　·　[离线构建](#离线单文件)　·　[参与贡献](CONTRIBUTING.md)　·　[English](docs/README.en.md)

这份图谱从肩胛骨内侧的几块肌肉开始，现已覆盖全身。拖动模型换个角度，点选一块肌肉、一根骨头或一条韧带，就能查看它的中英文名称、位置和作用。在线版先显示浅层肌肉和骨骼，再按视图加载其他结构。动作库在模型下载期间即可使用。

[![从背面看肩胛提肌、小菱形肌与大菱形肌，右侧大菱形肌以青绿色标出](docs/images/shoulder.png)](https://hahallf.github.io/3d-anatomy-atlas/#compare)

## 从哪里开始

| 想看什么 | 打开后试一试 |
| --- | --- |
| [全身动作库](https://hahallf.github.io/3d-anatomy-atlas/#exercises) | 浏览 11 个部位的 27 个拉伸与活动练习、31 个力量训练。可按肌肉、动作名或器材搜索。 |
| [腰盆](https://hahallf.github.io/3d-anatomy-atlas/#strength/glute-bridge) · [大腿](https://hahallf.github.io/3d-anatomy-atlas/#stretch/supine-hamstring) | 对照臀桥和仰卧大腿后侧拉伸，点选半腱肌查看同一块肌肉在两个动作中的位置。 |
| [手部](https://hahallf.github.io/3d-anatomy-atlas/#strength/thumb-putty) · [足部](https://hahallf.github.io/3d-anatomy-atlas/#strength/foot-towel-curl) | 观察虎口夹软泥和脚趾抓毛巾时涉及的小肌肉。 |
| [肩胛骨内缘](https://hahallf.github.io/3d-anatomy-atlas/#compare) | 对照肩胛提肌和大小菱形肌，再切回「浅层」看斜方肌的覆盖范围。 |
| [肩背拉伸和活动](https://hahallf.github.io/3d-anatomy-atlas/#stretch) | 试试切换左右侧，放大对照起始和结束姿势。点「动作目录」查看 6 个示例。 |
| [肩背力量训练](https://hahallf.github.io/3d-anatomy-atlas/#strength) | 从 7 个动作中选一个。试试[绳索面拉](https://hahallf.github.io/3d-anatomy-atlas/#strength/face-pull)，点大菱形肌查看斜方肌下方的结构。 |
| [膝关节](https://hahallf.github.io/3d-anatomy-atlas/#knee) | 从髌外侧支持带切到「关节内」，俯看半月板与交叉韧带。 |
| [足踝](https://hahallf.github.io/3d-anatomy-atlas/#foot) | 在外踝与内踝间切换，或打开「足底深层」查看足底短韧带。 |
| [手腕](https://hahallf.github.io/3d-anatomy-atlas/#hand) | 切换腕背和腕掌侧，点「掌深层」移开掌浅横韧带。 |
| [全身骨架](https://hahallf.github.io/3d-anatomy-atlas/#bones) · [韧带](https://hahallf.github.io/3d-anatomy-atlas/#ligaments) | 选择身体区域，在骨骼、肌肉和韧带之间切换。 |

<p align="center">
  <a href="https://hahallf.github.io/3d-anatomy-atlas/"><img src="docs/images/atlas.png" width="49%" alt="全身肌肉和中英文结构目录"></a>
  <a href="https://hahallf.github.io/3d-anatomy-atlas/#foot"><img src="docs/images/ankle.png" width="49%" alt="外踝的距腓前韧带与跟腓韧带"></a>
</p>

- **旋转和缩放**　鼠标拖动旋转，滚轮缩放，右键拖动平移。手机用一指旋转、双指缩放或平移。
- **查找结构**　试试 `大菱形肌`、`左 ATFL` 或 `Rhomboid major`。左右按人体自身方向标记。青绿色表示选中。
- **看清深层结构**　点击目录中的眼睛切换可见性，或点「单独查看」。按 Esc 退出单独查看。筋膜、腱膜和关节囊默认隐藏。
- **查看动作**　点击顶部「动作库」，或从 86 个已关联的肌肉条目进入「相关动作」。目录优先列出当前肌肉相关的动作。青绿色标出重点观察的肌肉，蓝色标出协同肌肉。点肌肉名称可切到相应层次。手机上可在「看模型」和「看动画」间切换。
- **控制动画**　58 个动作均可离线循环播放。拖动人偶旋转视角，用滚轮或双指缩放，双击复位。点阶段名称可暂停到该姿势，也可以拖动进度条、调节倍速或放大观看。
- **使用范围**　动画和说明可离线查看，打开参考资料需要网络。示例只用于了解动作和肌肉的关系。伤后仍疼痛或发力异常时，请先就医评估。

### 离线单文件

在仓库根目录运行 `npm ci` 和 `npm run build:offline`。将生成的 `dist/3d-anatomy-atlas-offline.html` 复制到设备后，即可用支持 WebGL 2 和 gzip 解压的现代浏览器直接打开，无需服务器。根目录 `index.html` 需通过 HTTP 访问。

<details>
<summary>预览全身动作库、膝部训练和肩背动作</summary>

[![按部位筛选动作](docs/images/exercises.png)](https://hahallf.github.io/3d-anatomy-atlas/#exercises)

[![坐姿主动伸膝和股四头肌](docs/images/knee-exercise.png)](https://hahallf.github.io/3d-anatomy-atlas/#strength/seated-knee-extend)

[![弹力带水平拉开与肩背肌肉联动](docs/images/strength.png)](https://hahallf.github.io/3d-anatomy-atlas/#strength)

[![肩胛提肌动作动画和 3D 模型](docs/images/stretch.png)](https://hahallf.github.io/3d-anatomy-atlas/#stretch)

</details>

图谱包含 **739 项结构**。左右成对的结构只计一项，部分小肌群和韧带以组合形式呈现。层次、颜色和对称性经过简化，仅供解剖学习，不能用于诊断。

## 本地开发

建议使用 Node.js 24 和 npm。仓库已包含压缩模型，正常构建无需下载原始 GLB 文件。

```sh
git clone https://github.com/HAHALLF/3d-anatomy-atlas.git
cd 3d-anatomy-atlas
npm ci
npm run build
npm run check
```

运行 `npm run preview`，访问 [本地预览](http://127.0.0.1:4173/3d-anatomy-atlas/)。已安装 Chrome 时，运行 `npm run test:browser` 验证在线分包、离线渲染、搜索、模型点选和手机布局。

| 文件 | 用途 |
| --- | --- |
| [src/atlas.html](src/atlas.html) | 页面模板、响应式样式和使用说明 |
| [src/app.js](src/app.js) | Three.js 渲染、图层、镜头、搜索和交互 |
| [各部位的拉伸和力量训练](src/exercises) · [3D 动画](src/animations) | 动作与结构的对应关系、左右方向、步骤和参考来源 |
| [src/descriptions.json](src/descriptions.json) | 每项结构的中文名、区域、层级、位置和作用 |
| [src/geometry.json](src/geometry.json) | 网格元数据和压缩后的几何数据 |
| [src/pack.cjs](src/pack.cjs) · [src/build.cjs](src/build.cjs) | 原始模型转换和在线、离线网页构建 |
| [src/pack-web.cjs](src/pack-web.cjs) · [assets/](assets/) | 生成三份按层划分的压缩网格和校验清单 |
| [tests/](tests) | 数据完整性测试和浏览器交互测试 |

代码和标注从 `src/` 修改。更改模型或标注后，先执行 `npm run pack:web` 并更新 `assets/`，再构建页面。提交时请一并更新生成的 `index.html`。GitHub Pages 从 `main` 根目录发布，CI 会校验网页与源码是否一致。更多说明见[贡献指南](CONTRIBUTING.md)和[模型处理文档](src/README.md)。

## 许可与致谢

原创程序与 58 个 3D 动画采用 [MIT 许可](LICENSE)。模型、解剖标注、动作说明及相关截图采用 [CC BY-SA 4.0](docs/licenses/CC-BY-SA-4.0.txt)。图谱使用 [Three.js](https://threejs.org/) 和 [Anatomy Digital](https://github.com/MJunJunJun/anatomy-digital-models) 的模型，后者源自 Z-Anatomy 与 BodyParts3D。分发或改编前请查看[完整署名和许可范围](ATTRIBUTION.md)。
