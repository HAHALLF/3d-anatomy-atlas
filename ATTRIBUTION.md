# 许可与署名 · Licensing and attribution

| 内容 | 许可 |
| --- | --- |
| 本项目原创的程序、页面模板、构建脚本、测试和开发文档 | [MIT](LICENSE) |
| [模型数据](src/geometry.json)、[解剖标注](src/descriptions.json)和 [3D 视图截图](docs/images) | [CC BY-SA 4.0](docs/licenses/CC-BY-SA-4.0.txt) |
| 打包进网页的 Three.js | [MIT，Three.js authors](https://github.com/mrdoob/three.js/blob/r180/LICENSE) |

`index.html` 同时包含以上内容。页面的「使用说明」保留了许可证与来源。分发离线版时请保留这些通知。分享改编后的模型时请标明作者、来源、许可和改动，并按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享改编模型。

Original viewer code and developer documentation are MIT licensed. The anatomy meshes, annotations and screenshots are licensed under CC BY-SA 4.0. The bundled HTML includes components under both licenses.

## 动作图示

[拉伸图示](src/illustrations/stretches.svg)与[中文动作说明](src/stretches.json)由本项目绘制和编写，按 CC BY-SA 4.0 共享。动作参考包括 [UW Medicine 的肩颈活动示例](https://rightasrain.uwmedicine.org/life/work/posture-neck-shoulder-pain-tips)、[Alberta Health 的上背部练习](https://myhealth.alberta.ca/Health/aftercareinformation/pages/conditions.aspx?hwid=zp4447)和[美国骨科医师学会的肩部练习](https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/)。外部资料和插图由各自的权利人授权。

## 模型来源

1. [Anatomy Digital v1.0](https://github.com/MJunJunJun/anatomy-digital-models/releases/tag/v1.0) 由 [Arjun Technology](https://anatomy.arjuntech.id) 改编并按 CC BY-SA 4.0 发布。保留了该版本随附的[上游署名](docs/licenses/ATTRIBUTION.md)和[改动记录](docs/licenses/CHANGES.md)。
2. [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) 的 Blender 模板由 Gauthier Kervyn（设计、3D 和解剖）与 Marcin Zielinski（Python 脚本）制作，采用 CC BY-SA 4.0。
3. 大部分网格源自 [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)。Anatomy Digital v1.0 随附的署名列出 [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)。[数据库现行许可说明](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)也提供以下署名。

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

## 本项目的改动

从 Full GLB 包中选取骨骼、关节和肌肉三个系统，转换坐标，校正部分左右侧标记，对称网格复用，部分网格简化，烘焙明暗，量化压缩，并添加分层、配色、中文名称与位置和功能说明。详见[转换程序](src/pack.cjs)。

上游作者和机构未为本项目背书。结构层次和颜色经过简化，图谱用于解剖学习。
