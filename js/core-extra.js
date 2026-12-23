import {
  AnimationClip, BoxGeometry, CapsuleGeometry, CircleGeometry, CompressedArrayTexture, CompressedCubeTexture, CompressedTexture,
  CompressedTextureLoader, ConeGeometry, CubeTexture, CylinderGeometry, DataTextureLoader, DodecahedronGeometry, ExtrudeGeometry, FloatType,
  GLBufferAttribute, HTMLTexture, IcosahedronGeometry, LatheGeometry, OctahedronGeometry, PlaneGeometry, PolyhedronGeometry, PropertyBinding,
  PropertyMixer, RGBAFormat, RingGeometry, ShapeGeometry, Source, SphereGeometry, TetrahedronGeometry, Texture, TorusGeometry,
  TorusKnotGeometry, TubeGeometry, WebGLRenderer,
} from 'three';
import { CCDIKHelper } from 'three/addons/animation/CCDIKSolver.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

// Matches the JsResult contract in src/interop.mbt.
const attempt = run => {
  try { return { ok: true, value: run() }; } catch (error) { return { ok: false, error: String(error) }; }
};
const unwrap = result => {
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

const sixFaces = faces => {
  if (faces.length !== 6) throw new RangeError('Six cube faces are required');
  return faces;
};
const uploaded = texture => {
  texture.needsUpdate = true;
  return texture;
};
export const textureFromImage = image => uploaded(new Texture(image));
export const cubeTextureFromImages = images => uploaded(new CubeTexture(sixFaces(images).slice()));
export const sourceFromImage = image => {
  const source = new Source(image);
  source.needsUpdate = true;
  return source;
};
export const videoFrame = (canvas, timestamp) => new VideoFrame(canvas, { timestamp });
export const videoFrameFromVideo = video => new VideoFrame(video);
export const hTMLTexture = element => new HTMLTexture(element);

export const compressedMipLevel = (data, width, height) => {
  if (width <= 0 || height <= 0 || data.length === 0) throw new RangeError('A compressed level needs blocks and positive dimensions');
  return { data, width, height };
};
export const compressedTexture = (mipmaps, width, height, format) => new CompressedTexture(mipmaps.slice(), width, height, format);
export const compressedArrayTexture = (mipmaps, width, height, depth, format) => new CompressedArrayTexture(mipmaps.slice(), width, height, depth, format);
export const compressedCubeTexture = faces => {
  const [{ format }] = sixFaces(faces);
  if (faces.some(face => face.format !== format)) throw new TypeError('Cube faces must share one compressed format');
  return new CompressedCubeTexture(faces.map(face => ({ width: face.image.width, height: face.image.height, format, mipmaps: face.mipmaps.slice() })), format);
};

const elementSizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5124: 4, 5125: 4, 5126: 4, 5131: 2 };
export const gLBufferAttribute = (buffer, type, itemSize, count, normalized) =>
  new GLBufferAttribute(buffer, type, itemSize, elementSizes[type], count, normalized);

export const imageBitmapOptions = () => ({ premultiplyAlpha: 'none' });
export const textureData = (data, width, height) => ({ data, width, height });
export const textureDataFromFloats = (values, width, height) => {
  if (values.length !== width * height * 4) throw new RangeError('RGBA float dimensions must match data length');
  return { data: Float32Array.from(values), width, height, format: RGBAFormat, type: FloatType };
};
export const compressedTextureData = (mipmaps, width, height, format) => ({ mipmaps: mipmaps.slice(), width, height, format, mipmapCount: mipmaps.length, isCubemap: false });

class CustomDataTextureLoader extends DataTextureLoader {
  constructor(parse) {
    super();
    this.parse = data => unwrap(parse(new Uint8Array(data)));
  }
}
class CustomCompressedTextureLoader extends CompressedTextureLoader {
  constructor(parse) {
    super();
    this.parse = data => unwrap(parse(new Uint8Array(data)));
  }

  // The native load() lets parser errors escape inside FileLoader's callback,
  // which leaves loadAsync() pending. Report the error and finish quietly.
  load(url, onLoad, onProgress, onError) {
    let failed = false;
    const request = Object.create(this, { parse: { value: data => {
      try { return this.parse(data); } catch (error) {
        if (!failed) { failed = true; onError?.(error); }
        return { mipmaps: [], mipmapCount: 1, width: 0, height: 0, isCubemap: false };
      }
    } } });
    return super.load.call(request, url, texture => { if (!failed) onLoad?.(texture); }, onProgress, onError);
  }
}
export const dataTextureLoader = parse => new CustomDataTextureLoader(parse);
export const compressedTextureLoader = parse => new CustomCompressedTextureLoader(parse);

export const propertyBinding = (root, path) => attempt(() => new PropertyBinding(root, path));
export const propertyMixer = (binding, kind, valueSize) => new PropertyMixer(binding, ['number', 'quaternion', 'bool'][kind], valueSize);
export const animationClipFromJSON = text => attempt(() => AnimationClip.parse(JSON.parse(text)));

// Same metadata handling as ObjectLoader.parseGeometries().
const restore = (type, Geometry) => (text, shapes) => attempt(() => {
  const data = JSON.parse(text);
  if (data.type !== type) throw new TypeError(`Expected ${type}, got ${data.type}`);
  const byId = shapes && Object.fromEntries(shapes.map(shape => [shape.uuid, shape]));
  const missing = shapes && data.shapes.find(id => !byId[id]);
  if (missing) throw new Error(`No shape with UUID ${missing}`);
  const geometry = Geometry.fromJSON(data, byId);
  if (data.uuid !== undefined) geometry.uuid = data.uuid;
  if (data.name !== undefined) geometry.name = data.name;
  if (data.userData !== undefined) geometry.userData = data.userData;
  return geometry;
});
export const boxGeometryFromJSON = restore('BoxGeometry', BoxGeometry);
export const capsuleGeometryFromJSON = restore('CapsuleGeometry', CapsuleGeometry);
export const circleGeometryFromJSON = restore('CircleGeometry', CircleGeometry);
export const coneGeometryFromJSON = restore('ConeGeometry', ConeGeometry);
export const cylinderGeometryFromJSON = restore('CylinderGeometry', CylinderGeometry);
export const dodecahedronGeometryFromJSON = restore('DodecahedronGeometry', DodecahedronGeometry);
export const extrudeGeometryFromJSON = restore('ExtrudeGeometry', ExtrudeGeometry);
export const icosahedronGeometryFromJSON = restore('IcosahedronGeometry', IcosahedronGeometry);
export const latheGeometryFromJSON = restore('LatheGeometry', LatheGeometry);
export const octahedronGeometryFromJSON = restore('OctahedronGeometry', OctahedronGeometry);
export const planeGeometryFromJSON = restore('PlaneGeometry', PlaneGeometry);
export const polyhedronGeometryFromJSON = restore('PolyhedronGeometry', PolyhedronGeometry);
export const ringGeometryFromJSON = restore('RingGeometry', RingGeometry);
export const shapeGeometryFromJSON = restore('ShapeGeometry', ShapeGeometry);
export const sphereGeometryFromJSON = restore('SphereGeometry', SphereGeometry);
export const tetrahedronGeometryFromJSON = restore('TetrahedronGeometry', TetrahedronGeometry);
export const torusGeometryFromJSON = restore('TorusGeometry', TorusGeometry);
export const torusKnotGeometryFromJSON = restore('TorusKnotGeometry', TorusKnotGeometry);
export const tubeGeometryFromJSON = restore('TubeGeometry', TubeGeometry);

class CustomPass extends Pass {
  constructor(render) {
    super();
    this.callback = render;
  }

  render(renderer, writeBuffer, readBuffer, deltaTime, maskActive) {
    this.callback({ renderer, writeBuffer, readBuffer, deltaTime, maskActive: maskActive === true });
  }
}
export const customPass = render => new CustomPass(render);
export const fullScreenQuad = material => new FullScreenQuad(material);
export const cCDIKHelper = (mesh, chains, sphereSize) => new CCDIKHelper(mesh, chains.slice(), sphereSize);

export const rendererWithOptions = (canvas, antialias, alpha, depth, stencil, premultipliedAlpha, preserveDrawingBuffer, powerPreference, logarithmicDepthBuffer, reversedDepthBuffer, outputBufferType) =>
  new WebGLRenderer({
    ...(canvas && { canvas }), antialias, alpha, depth, stencil, premultipliedAlpha, preserveDrawingBuffer,
    powerPreference: ['default', 'high-performance', 'low-power'][powerPreference], logarithmicDepthBuffer, reversedDepthBuffer, outputBufferType,
  });
