# Bundled music engraving

`vexflow-bravura.js` is the unmodified VexFlow 4.2.5 Bravura UMD bundle from the official release:
https://github.com/0xfe/vexflow/blob/4.2.5/build/cjs/vexflow-bravura.js

Upstream Git blob SHA: `a2178f4e7cd1cd6ece9a46f74dcdee6bb49693e2`.

VexFlow is copyright Mohit Muthanna and contributors, distributed under the MIT licence (../licenses/VexFlow.txt). The included Bravura glyph outlines are copyright Steinberg Media Technologies GmbH, distributed under SIL Open Font License 1.1 (../licenses/Bravura.txt).

The bundle runs locally with no remote fonts or CDN requests. `../engraving.js` supplies a small SVG RenderContext adapter so browser editing, A4 export and Node checks use the same official engraving engine.
