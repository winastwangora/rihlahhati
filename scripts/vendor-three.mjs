// Builds the optional 3D package (FR-19):
//  1. assets/models/three-bundle.min.js — tree-shaken Three.js subset (MIT)
//  2. assets/models/manasik-skema.glb  — schematic model generated here (no third-party assets)
// Both live under assets/models/ → optional package "model-3d", never in the core precache.
import { build } from 'esbuild';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'assets/models');
await mkdir(out, { recursive: true });

const threeVersion = JSON.parse(await readFile(join(root, 'node_modules/three/package.json'), 'utf8')).version;
await build({
  entryPoints: [join(root, 'scripts/vendor/three-entry.mjs')],
  bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'inline',
  banner: { js: `/* three.js r${threeVersion.split('.')[1]} subset — MIT License, Copyright 2010-2025 Three.js Authors */` },
  outfile: join(out, 'three-bundle.min.js'),
});

// ---- schematic model (not to scale, not a navigation map) ----
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onload?.({ target: this }); this.onloadend?.({ target: this }); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then((b) => { this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(b).toString('base64')}`; this.onload?.({ target: this }); this.onloadend?.({ target: this }); }); }
};
const mat = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
const scene = new THREE.Scene();
const add = (geo, m, name, [x, y, z], rotY = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.name = name; mesh.position.set(x, y, z); mesh.rotation.y = rotY; scene.add(mesh); return mesh; };

add(new THREE.CylinderGeometry(32, 32, 0.4, 64), mat('#e9e4d4'), 'mataf', [0, -0.2, 0]);
add(new THREE.TorusGeometry(20, 0.25, 8, 96), mat('#c5a46d'), 'lintasan-tawaf', [0, 0.05, 0]).rotation.x = Math.PI / 2;
add(new THREE.BoxGeometry(11, 13, 12), mat('#1f2622', 0.7), 'kabah', [0, 6.5, 0]);
add(new THREE.BoxGeometry(14, 0.12, 0.6), mat('#c5a46d'), 'garis-awal', [5.5 + 7, 0.08, 0]);
// mas'a corridor east of the mataf, Safa (south, +z) to Marwah (north, -z)
add(new THREE.BoxGeometry(8, 0.3, 70), mat('#d8d2c0'), 'masa', [46, 0.15, 0]);
add(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8a7f6a'), 'safa', [46, 0.3, 33]);
add(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8a7f6a'), 'marwah', [46, 0.3, -33]);

const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
await writeFile(join(out, 'manasik-skema.glb'), Buffer.from(glb));
console.log(`three r${threeVersion} subset + manasik-skema.glb written to assets/models/`);
