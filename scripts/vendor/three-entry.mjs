// Only what the 3D explorer needs (tree-shaken by esbuild).
export {
  Scene, PerspectiveCamera, WebGLRenderer, AmbientLight, DirectionalLight, HemisphereLight,
  Mesh, SphereGeometry, MeshStandardMaterial, Vector3, Color, Clock, SRGBColorSpace,
} from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
