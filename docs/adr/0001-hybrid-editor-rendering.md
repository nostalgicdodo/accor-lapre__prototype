# Hybrid rendering: JS editing canvas, WebGPU/WASM for heavy work

The project prefers WebGPU and WebAssembly over plain JavaScript, yet the 2D editing canvas uses a mature JavaScript library (Fabric.js). Selection, transform handles, hit-testing and text editing are where most bugs and effort would go if written from scratch on WebGPU, and the prototype values feature coverage over performance. WebGPU and WASM are used where they clearly win: the 3D **Mockup** (three.js WebGPU renderer), background removal (onnxruntime-web on WebGPU), image vectorising (vtracer in WASM), and **Print File** rendering (resvg in WASM).

## Considered Options

- **Graphite** (graphite.art): rejected. It is an alpha, standalone editor with no npm package, public WASM API or embedding support, so using it means forking a large Rust codebase.
- **WebGPU-first custom 2D editor**: rejected for the prototype on cost; revisit for the final product if canvas performance becomes a problem.
