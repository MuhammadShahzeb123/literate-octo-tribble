// Source for vendor/three.min.js (three 0.188.0, MIT). The site itself needs no build step.
// Rebuild only to change this list, with esbuild and three@0.188.0 installed:
//   esbuild tools/three-entry.js --bundle --minify --format=esm --target=es2020 --legal-comments=inline --outfile=vendor/three.min.js
export {
  REVISION, WebGLRenderer, WebGLRenderTarget, PMREMGenerator, Scene, PerspectiveCamera, Group, Object3D,
  Mesh, InstancedMesh, Points, Line, LineSegments, Sprite,
  BufferGeometry, BufferAttribute, InstancedBufferAttribute, Float32BufferAttribute,
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, RingGeometry, CircleGeometry,
  OctahedronGeometry, IcosahedronGeometry, CapsuleGeometry, ExtrudeGeometry, EdgesGeometry, Shape,
  ShaderMaterial, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, LineBasicMaterial, PointsMaterial, SpriteMaterial,
  CanvasTexture, DataTexture, RepeatWrapping, LinearFilter,
  AmbientLight, HemisphereLight, DirectionalLight, PointLight, SpotLight,
  Color, Vector2, Vector3, Vector4, Quaternion, Matrix4, Euler, Plane, MathUtils, FogExp2,
  AdditiveBlending, NormalBlending, DoubleSide, BackSide, FrontSide, DynamicDrawUsage, HalfFloatType,
  SRGBColorSpace, LinearSRGBColorSpace, ACESFilmicToneMapping, NoToneMapping
} from 'three';
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
