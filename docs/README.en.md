# 3D Anatomy Atlas

[Open the viewer](https://hahallf.github.io/3d-anatomy-atlas/) · [Offline build](#offline-build) · [简体中文](../README.md)

3D Anatomy Atlas started as a way to compare the muscles along the medial border of the scapula. It now covers muscles, bones and joint structures across the body. The interface and explanatory text are in Chinese. Search accepts Chinese and English names and selected abbreviations such as ATFL.

[![Posterior view of the scapulae with the right rhomboid major highlighted](images/shoulder.png)](https://hahallf.github.io/3d-anatomy-atlas/#compare)

## Explore

Start with the [shoulder](https://hahallf.github.io/3d-anatomy-atlas/#compare), [knee](https://hahallf.github.io/3d-anatomy-atlas/#knee), [ankle](https://hahallf.github.io/3d-anatomy-atlas/#foot) or [wrist](https://hahallf.github.io/3d-anatomy-atlas/#hand). Drag to rotate, scroll to zoom, and right-drag to pan. On a touchscreen, rotate with one finger and pan or pinch with two.

Click a structure to highlight it in teal. Use the eye icon to toggle visibility, **单独查看** to isolate the selection and Esc to return. **左侧** and **右侧** refer to the model's left and right.

Open the [exercise library](https://hahallf.github.io/3d-anatomy-atlas/#exercises) with **动作库**. It covers 11 regions with 27 stretches and mobility exercises and 31 strength exercises. You can filter by region, search by movement, muscle or equipment, or open **相关动作** from any of 86 linked muscle entries. Try the [face pull](https://hahallf.github.io/3d-anatomy-atlas/#strength/face-pull) and select a muscle to reveal its layer. Teal marks the focus muscles and blue marks supporting muscles. On phones, use **看模型** to rotate the model and **看动画** to return. All 58 animations loop offline. Drag to orbit, use the wheel or pinch to zoom, and double-click to reset. Choose a phase, scrub, change playback speed or enlarge the player. These examples are for general education. Ask a clinician about suitability after an injury.

The online viewer loads bones and superficial muscles first, then fills in deeper layers. Ligaments and accessory structures load on demand. The exercise catalog works while geometry downloads.

## Offline build

Run `npm ci` and `npm run build:offline` in the repository root. Copy `dist/3d-anatomy-atlas-offline.html` to your device and open it directly in a modern browser with WebGL 2 and gzip decompression support. It includes all three geometry chunks and works without a server.

The atlas simplifies layers, colors and bilateral symmetry. Some small structures are grouped. It is intended for anatomy education and cannot diagnose an injury.

## Develop

Use Node.js 24 and npm. From a fresh clone, run `npm ci`, then `npm run build`. Use `npm run preview` to [serve the online viewer locally](http://127.0.0.1:4173/3d-anatomy-atlas/). The root HTML needs HTTP access to `assets/`. Edit the files in [src](../src) and commit the rebuilt `index.html` alongside your changes. The compressed geometry is included. The original GLB files are only needed to regenerate it.

- After editing `src/geometry.json` or `src/descriptions.json`, run `npm run pack:web` before building and include the updated `assets/`. Normal builds verify the checked-in files and reuse their compressed bytes.
- `npm run check` validates geometry, descriptions, regional coverage, animation trajectories and contacts and compares the checked-in viewer with a fresh build.
- `npm run test:browser` tests progressive loading over loopback HTTP and the offline file in Chrome. Set `CHROME_PATH` to use another Chromium executable.
- For a correction, include the structure name, the proposed change and a reliable reference in an [issue](https://github.com/HAHALLF/3d-anatomy-atlas/issues/new/choose) or pull request.

## Credits

Viewer code and the 58 original 3D animations are [MIT licensed](../LICENSE). Anatomy data, annotations, exercise descriptions and screenshots are [CC BY-SA 4.0](licenses/CC-BY-SA-4.0.txt). See [attribution and changes](../ATTRIBUTION.md) for Anatomy Digital, Z-Anatomy, BodyParts3D and Three.js.
