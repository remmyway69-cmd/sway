# Optional real GLES graphics validation

The regular `node Tests/realism18.cjs` test checks original material-atlas dimensions,
packed local UVs, alpha-plane metadata, and mesh batching. Exact alpha-pixel checks
run if `@napi-rs/canvas` is available.

The extended harness captures and renders **the actual game mesh stream**, texture
atlas, terrain atlas, instance transforms, climate inputs and shader code; it does
not draw a mock game or a premade scene. It needs Node.js with
`@napi-rs/canvas`, Python 3 with Pillow, and Linux EGL/GLES libraries (e.g. Mesa).
Run from the repository root:

```sh
node Unreal/Thornmere/Tests/Tools/graphics18-capture.cjs
python Unreal/Thornmere/Tests/Tools/graphics18-gles.py
python Unreal/Thornmere/Tests/Tools/graphics18-gles.py Unreal/Thornmere/Content/Valley/engine3.js street
python Unreal/Thornmere/Tests/Tools/graphics18-gles.py Unreal/Thornmere/Content/Valley/engine3.js rain
```

Captures and PNGs are stored in the OS temporary directory
`thornmere-graphics18`. The Python test compiles and links the real shaders,
validates both passes at 1920×1080, actually executes instanced draw calls,
checks for GL errors and nonblank output, and proves that completely transparent
cutout cards do not shade or cast a shadow. Use `CUTOUT_TEST18=0` to skip the
extra synthetic oracle. Set `SCENE18=street,vista` to select fewer scenes.
Set `TEXTURED18=0 CAPTURE_DIR=/tmp/thornmere-fallback` when capturing no-atlas
fallback geometry, and pass that directory and `none` as the third and fourth
Python arguments respectively.

Timing is diagnostic for the current EGL implementation only. Software Mesa
(llvmpipe) timings do not establish desktop/mobile hardware framerate. The
capture count includes all triangles before discard and culling by the GPU.
