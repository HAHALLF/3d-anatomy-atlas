# 许可与署名 · Licensing and attribution

| 内容 | 许可 |
| --- | --- |
| 本项目原创的程序、页面模板、构建脚本、测试和开发文档 | [MIT](LICENSE) |
| [模型数据](src/geometry.json)、[解剖标注](src/descriptions.json)和 [3D 视图截图](docs/images) | [CC BY-SA 4.0](docs/licenses/CC-BY-SA-4.0.txt) |
| [58 个原创 3D 动画](src/animations) | [MIT](LICENSE) |
| [中文动作说明](#动作说明与参考资料) | [CC BY-SA 4.0](docs/licenses/CC-BY-SA-4.0.txt) |
| 打包进网页的 Three.js | [MIT，Three.js authors](https://github.com/mrdoob/three.js/blob/r180/LICENSE) |

在线图谱由 `index.html` 和 [模型分包](assets/) 组成，离线文件内嵌全部分包。页面的「使用说明」保留了许可证与来源。分发离线版时请保留这些通知。分享改编后的模型时请标明作者、来源、许可和改动，并按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享改编模型。

Original viewer code, 3D exercise animations and developer documentation are MIT licensed. The anatomy meshes, annotations, Chinese exercise descriptions and screenshots are licensed under CC BY-SA 4.0. The bundled HTML includes components under both licenses.

## 动作说明与参考资料

58 个动作均使用本项目原创的 3D 动画，含程序生成的人偶、器械和动作轨迹，采用 [MIT 许可](LICENSE)。中文动作说明采用 [CC BY-SA 4.0](docs/licenses/CC-BY-SA-4.0.txt)。每条记录的 `source` 和 `url` 列出参考机构和原文链接。

| 身体部位 | 动作说明与逐项参考资料 |
| --- | --- |
| 头颈、胸腹 | [upper-body.json](src/exercises/upper-body.json) |
| 肩背 | [shoulder.json](src/exercises/shoulder.json) |
| 上臂、前臂、手部 | [arm.json](src/exercises/arm.json) |
| 腰盆、大腿 | [hip-thigh.json](src/exercises/hip-thigh.json) |
| 膝部、小腿、足部 | [lower-leg.json](src/exercises/lower-leg.json) |

### 肩背动作参考资料与补充研究

| 动作 | 参考资料 |
| --- | --- |
| 转头看向胸前、坐姿颈侧屈、双手前伸 | [UW Medicine 肩颈活动](https://rightasrain.uwmedicine.org/life/work/posture-neck-shoulder-pain-tips)、[Alberta Health 上背部练习](https://myhealth.alberta.ca/Health/aftercareinformation/pages/conditions.aspx?hwid=zp4447) |
| 横臂拉伸、站姿弹力带划船、肩外旋 | [美国骨科医师学会肩部练习，第 2、6、9 项](https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/) |
| 婴儿式前伸、猫牛式 | Cleveland Clinic 的[婴儿式](https://health.clevelandclinic.org/childs-pose)与[猫牛式](https://health.clevelandclinic.org/cat-cow-stretch)、[英国 NHS 普尔医院背阔肌拉伸，第 1 项](https://www.uhd.nhs.uk/uploads/about/docs/our_publications/patient_information_leaflets/Childrens_therapy/Childrens_physiotherapy/Upper_limb_stretching_sheet_2019_done.pdf) |
| 站姿弹力带划船、弹力带水平拉开 | 英国 NHS 肩部力量练习的[划船](https://northcheshireandmersey.nhs.uk/media/3aaixkhv/shoulder-strengthening-exercises-patient-advice-sheet.pdf#page=12)与[水平拉开](https://northcheshireandmersey.nhs.uk/media/3aaixkhv/shoulder-strengthening-exercises-patient-advice-sheet.pdf#page=13)、[弹力带拉开时的肩部肌肉活动研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC8975561/) |
| 绳索面拉、单臂哑铃划船 | [NASM 面拉](https://www.nasm.org/resource-center/exercise-library/face-pull)、[Cleveland Clinic 哑铃划船](https://health.clevelandclinic.org/dumbbell-rows) |
| 俯卧 T 字抬臂、哑铃侧平举 | 美国运动委员会（ACE）的[肩胛稳定练习](https://www.acefitness.org/resources/everyone/exercise-library/249/prone-scapular-shoulder-stabilization-series-i-y-t-w-o-formation/)和[侧平举](https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/) |

以上参考资料的文字和插图版权归各自权利人所有。

## 模型来源

1. [Anatomy Digital v1.0](https://github.com/MJunJunJun/anatomy-digital-models/releases/tag/v1.0) 由 [Arjun Technology](https://anatomy.arjuntech.id) 改编并按 CC BY-SA 4.0 发布。保留了该版本随附的[上游署名](docs/licenses/ATTRIBUTION.md)和[改动记录](docs/licenses/CHANGES.md)。
2. [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) 的 Blender 模板由 Gauthier Kervyn（设计、3D 和解剖）与 Marcin Zielinski（Python 脚本）制作，采用 CC BY-SA 4.0。
3. 大部分网格源自 [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)。Anatomy Digital v1.0 随附的署名列出 [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)。[数据库现行许可说明](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)也提供以下署名。

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

## 本项目的改动

从 Full GLB 包中选取骨骼、关节和肌肉三个系统，转换坐标，校正部分左右侧标记，对称网格复用，部分网格简化，烘焙明暗，量化压缩，并添加分层、配色、中文名称与位置和功能说明。网页版本进一步简化部分大型网格，并按解剖层级分包。详见[转换程序](src/pack.cjs)和[分包程序](src/pack-web.cjs)。

上游作者和机构未为本项目背书。结构层次和颜色经过简化，图谱用于解剖学习。
