// Hand-written pieces that the generated add-on modules import.
import { ColorManagement, Matrix4, RGBAFormat, ShaderMaterial, UniformsUtils } from 'three';
import {
  DisplayP3ColorSpace, DisplayP3ColorSpaceImpl, LinearDisplayP3ColorSpace, LinearDisplayP3ColorSpaceImpl,
  LinearRec2020ColorSpace, LinearRec2020ColorSpaceImpl,
} from 'three/addons/math/ColorSpaces.js';
import { Volume } from 'three/addons/misc/Volume.js';

// A fresh material per call: the library shaders are shared objects.
export const libraryMaterial = ({ name, defines, uniforms, vertexShader, fragmentShader }, options) => new ShaderMaterial({
  name, defines: { ...defines }, uniforms: UniformsUtils.clone(uniforms), vertexShader, fragmentShader, ...options,
});

const colorSpaces = [
  [DisplayP3ColorSpace, DisplayP3ColorSpaceImpl], [LinearDisplayP3ColorSpace, LinearDisplayP3ColorSpaceImpl], [LinearRec2020ColorSpace, LinearRec2020ColorSpaceImpl],
];
export const defineColorSpace = index => {
  const [name, definition] = colorSpaces[index];
  if (!Object.hasOwn(ColorManagement.spaces, name)) ColorManagement.define({ [name]: definition });
  return name;
};

const volumeTypes = [['Uint8', 1], ['Int8', 1], ['Int16', 2], ['Uint16', 2], ['Int32', 4], ['Uint32', 4], ['Float32', 4], ['Float64', 8]];
// NRRDLoader fills these fields after construction; slices need all of them.
export const createVolume = (x, y, z, type, bytes) => {
  const [name, size] = volumeTypes[type];
  if (![x, y, z].every(length => Number.isInteger(length) && length > 0)) throw new RangeError('Volume dimensions must be positive');
  if (bytes.length !== x * y * z * size) throw new RangeError(`Expected ${x * y * z * size} bytes, got ${bytes.length}`);
  const volume = new Volume(x, y, z, name, bytes.slice().buffer);
  volume.matrix = new Matrix4();
  volume.inverseMatrix = new Matrix4();
  volume.RASDimensions = [x, y, z];
  const [min, max] = volume.computeMinMax();
  volume.windowLow = min;
  volume.windowHigh = max;
  return volume;
};

// The VolumeSlice constructor of r185 clears its lengths after the first
// repaint, so later repaints would fail until its geometry is updated again.
export const extractSlice = (volume, axis, index) => {
  const slice = volume.extractSlice(['x', 'y', 'z'][axis], index);
  slice.geometryNeedsUpdate = true;
  slice.repaint();
  return slice;
};

// three.js reports damaged input on the console and returns an empty result.
export const compressedData = data => {
  if (!data?.mipmaps?.length || data.format === null) throw new Error('No compressed texture data');
  if (data.format === RGBAFormat) throw new Error('The texture is not block-compressed; use load()');
  return data;
};
export const parsed = (result, format) => {
  if (!result) throw new Error(`Not a supported ${format} file`);
  return result;
};
export const voxResult = result => {
  const { chunks, scene = null } = parsed(result, 'VOX');
  return { chunks, scene };
};
