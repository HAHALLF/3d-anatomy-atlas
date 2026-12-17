# 3D Anatomy Atlas

[Open the viewer](https://hahallf.github.io/3d-anatomy-atlas/) · [Offline file](../index.html) · [简体中文](../README.md)

3D Anatomy Atlas started as a way to compare the muscles along the medial border of the scapula. It now covers muscles, bones and joint structures across the body. The interface and explanatory text are in Chinese. Search accepts Chinese and English names and selected abbreviations such as ATFL.

[![Posterior view of the scapulae with the right rhomboid major highlighted](images/shoulder.png)](https://hahallf.github.io/3d-anatomy-atlas/#compare)

## Explore

Start with the [shoulder](https://hahallf.github.io/3d-anatomy-atlas/#compare), [knee](https://hahallf.github.io/3d-anatomy-atlas/#knee), [ankle](https://hahallf.github.io/3d-anatomy-atlas/#foot) or [wrist](https://hahallf.github.io/3d-anatomy-atlas/#hand). Drag to rotate, scroll to zoom, and right-drag to pan. On a touchscreen, rotate with one finger and pan or pinch with two.

Click a structure to highlight it in teal. Use the eye icon to toggle visibility, **单独查看** to isolate the selection and Esc to return. **左侧** and **右侧** refer to the model's left and right.

Open the [exercise library](https://hahallf.github.io/3d-anatomy-atlas/#exercises) with **动作库**. It covers 11 regions with 27 stretches and mobility exercises and 31 strength exercises. You can filter by region, search by movement, muscle or equipment, or open **相关动作** from any of 86 linked muscle entries. Try the [face pull](https://hahallf.github.io/3d-anatomy-atlas/#strength/face-pull) and select a muscle to reveal its layer. Teal marks the focus muscles and blue marks supporting muscles. On phones, use **看模型** to rotate the model and **看图示** to return. These examples are for general education. Ask a clinician about suitability after an injury.

For offline use, select **Download raw file** on the [index.html file page](../index.html) and open it in a modern WebGL 2 browser. The viewer includes all rendering code, labels, illustrations and geometry. It requires no server.

The atlas simplifies layers, colors and bilateral symmetry. Some small structures are grouped. It is intended for anatomy education and cannot diagnose an injury.

## Develop

Use Node.js 24 and npm. From a fresh clone, run `npm ci`, then `npm run build`. Edit the files in [src](../src) and commit the rebuilt `index.html` alongside your changes. The compressed geometry is included. The original GLB files are only needed to regenerate it.

- `npm run check` validates geometry, descriptions, regional coverage and exercise illustrations and compares the checked-in viewer with a fresh build.
- `npm run test:browser` exercises the viewer offline in Chrome. Set `CHROME_PATH` to use another Chromium executable.
- For a correction, include the structure name, the proposed change and a reliable reference in an [issue](https://github.com/HAHALLF/3d-anatomy-atlas/issues/new/choose) or pull request.

## Credits

Viewer code is [MIT licensed](../LICENSE). Anatomy data, annotations, exercise illustrations, exercise descriptions and screenshots are [CC BY-SA 4.0](licenses/CC-BY-SA-4.0.txt). See [attribution and changes](../ATTRIBUTION.md) for Anatomy Digital, Z-Anatomy, BodyParts3D, Three.js, Workout Guide and Everkinetic.
