# 参与贡献

欢迎纠正解剖标注、报告显示问题、改进交互或补充文档。没有开发环境也可以通过 [Issues](https://github.com/HAHALLF/3d-anatomy-atlas/issues/new/choose) 报告问题。

## 解剖标注纠错

列出结构的名称、侧别、区域和视角，说明当前内容、建议修改和可查证的资料。若涉及教材，注明版本和页码即可。请勿上传个人病历、可识别个人身份的照片或未经许可的教材插图。

例如，修改右侧髌外侧支持带的说明时，在 [descriptions.json](src/descriptions.json) 搜索 `m131`。同一名称的左右两侧共用说明，修改后请分别查看两侧。层级和模型编号见[数据说明](src/README.md)。

## 提交代码

1. Fork 本仓库，从最新的 `main` 创建分支。使用 Node.js 24，运行 `npm ci` 安装锁定版本的依赖。
2. 编辑 `src/` 或测试文件。模板中的 `__THREE__` 等占位符由构建脚本替换。直接修改根目录的 `index.html` 会在下次构建时被覆盖。
3. 运行 `npm run build` 和 `npm run check`。前者生成在线页面，后者验证模型、标注、分包和已提交页面是否一致。改动 `geometry.json` 或 `descriptions.json` 时需先运行 `npm run pack:web`。
4. 涉及界面或交互时请运行 `npm run test:browser`。测试使用已安装的 Chrome。其他 Chromium 浏览器可用环境变量 `CHROME_PATH` 指定可执行文件。界面修改建议同时检查窄屏和桌面。
5. 提交源文件、必要的测试以及重新生成的 `index.html`。分包有变动时，请包含更新的 `assets/` 和旧包删除记录。`dist/` 仅供本地使用。在 Pull Request 中描述重现方式、改动和测试结果。只有变更依赖时才需更新 `package-lock.json`。

## 本地命令

| 命令 | 作用 |
| --- | --- |
| `npm run preview` | 通过 [本地 HTTP 服务](http://127.0.0.1:4173/3d-anatomy-atlas/) 预览线上版本 |
| `npm run build:offline` | 生成可直接打开的 `dist/3d-anatomy-atlas-offline.html` |
| `npm run pack:web` | 用现有模型和标注重新生成 `assets/` 中的分包和校验清单 |
| `npm test` | 检查几何数据、左右侧、标注和三角形索引 |
| `npm run format` | 格式化源码及测试，不重排模型和标注 JSON |
| `npm run pack:models -- /path/to/models` | 用原始 GLB 重新生成压缩模型，详见[模型处理文档](src/README.md) |

## 许可

请确认你有权分享所提交的内容。原创程序代码按 MIT 许可发布，模型、标注和对应截图按 CC BY-SA 4.0 共享。新增第三方素材时请说明原作者、来源链接、许可和修改内容，并更新[署名文件](ATTRIBUTION.md)。
