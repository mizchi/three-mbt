// Asset loaders beyond glTF, FBX, OBJ, USD and the other formats in loaders.mjs,
// asset_formats.mjs and asset_extra.mjs.
import { m, p, expr, nullable, upcast, material, cls } from '../helpers.mjs';
import { call } from '../core_gaps.mjs';
import { group, props, documented, upstream } from './support.mjs';

const { addon, functions, fn, module } = group('addon-loaders');
const buffer = 'data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)';
const load = (returns, expression = 'self.loadAsync(url)') => ({ ...expr('load', 'url : String', returns, expression), throws: 'LoadError', async: true, upstream: 'load' });
const parse = (returns, expression, extra = '', options = {}) => ({ ...expr('parse', `data : Bytes${extra}`, returns, expression ?? `self.parse(${buffer})`), throws: 'LoadError', upstream: 'parse', ...options });
const parseText = (returns, expression = 'self.parse(text)', extra = '', options = {}) => ({ ...expr('parse', `text : String${extra}`, returns, expression), throws: 'LoadError', upstream: 'parse', ...options });
const loader = (type, methods, options) => addon(`loaders/${type}`, type, '', [upcast('loader', 'Loader'), ...methods], options);
const record = (type, methods) => cls(type, '', methods, { factory: null });
// `format` crosses the FFI as CompressedTextureFormat, so parse rejects anything else.
const support = names => ({ module, imports: [['./addon-support.js', names]] });
const compressed = type => loader(type, [
  upcast('compressed_texture_loader', 'CompressedTextureLoader'), load('CompressedTexture'),
  documented('Raises for data that is damaged or not block-compressed.', parse('CompressedTextureData', `compressedData(self.parse(${buffer}, load_mipmaps))`, ', load_mipmaps? : Bool = true', support(['compressedData']))),
]);
const lutType = [upstream('type', p('data_type', 'LUTDataType', 'type')), upstream(['setType', 'type'], expr('set_data_type', 'value : LUTDataType', 'Unit', 'self.setType(value)'))];
const lut = (type, methods = []) => record(type, [p('size', 'Int'), p('texture', 'Data3DTexture', 'texture3D'), ...methods]);

export const addonLoaders = [
  loader('AMFLoader', [load('Group'), parse('Group')]),
  compressed('DDSLoader'), compressed('KTXLoader'), compressed('PVRLoader'),
  loader('GCodeLoader', [...props('Bool', 'splitLayer'), load('Group'), parseText('Group')]),
  loader('HDRCubeTextureLoader', [
    p('hdr_loader', 'HDRLoader', 'hdrLoader'), upstream('type', p('data_type', 'HDRDataType', 'type')), call('setDataType', 'value : HDRDataType', 'HDRCubeTextureLoader'),
    documented('Loads one file per face in +X, -X, +Y, -Y, +Z, -Z order.', { ...load('CubeTexture', '{ if (urls.length !== 6) throw new RangeError("Six face URLs are required"); return self.loadAsync(urls.slice()); }'), args: 'urls : FixedArray[String]' }),
  ]),
  loader('IESLoader', [upstream('type', p('data_type', 'HDRDataType', 'type')), upstream('type', expr('set_data_type', 'value : HDRDataType', 'Unit', '{ self.type = value; }')), load('DataTexture'), parseText('DataTexture')],
    { factory: { doc: 'Photometric profiles. WebGLRenderer has no built-in light that reads them; sample the texture in a shader.' } }),
  loader('KMZLoader', [load('ColladaResult'), parse('ColladaResult')]),
  loader('LDrawLoader', [
    ...props('Bool', 'smoothNormals'), p('parts_library_path', 'String', 'partsLibraryPath'), call('setPartsLibraryPath', 'path : String', 'LDrawLoader'),
    expr('materials', '', 'FixedArray[Material]', 'self.materials.slice()'), call('setMaterials', 'materials : FixedArray[Material]', 'LDrawLoader'),
    call('addMaterials', 'materials : FixedArray[Material]', 'LDrawLoader'), call('addMaterial', 'material : Material', 'LDrawLoader'),
    call('addDefaultMaterials', '', 'LDrawLoader'), call('clearMaterials', '', 'LDrawLoader'),
    nullable('get_material', 'color_code : String', 'Material', 'self.getMaterial(color_code)'),
    documented('Maps a part name to its path, which avoids the search by trial and error.', upstream(['fileMap', 'setFileMap'], expr('map_file', 'name : String, path : String', 'LDrawLoader', '{ self.fileMap[name] = path; return self; }'))),
    documented('Reads LDConfig.ldr. Await it before loading models.', { ...expr('preload_materials', 'url : String', 'Unit', 'self.preloadMaterials(url)'), throws: 'LoadError', async: true, upstream: 'preloadMaterials' }),
    load('Group'), documented('Call add_default_materials() first unless materials are loaded. Parts that the text does not embed are fetched.',
      parseText('Group', 'new Promise((resolve, reject) => self.parse(text, resolve, reject))', '', { async: true })),
  ], {
    build: 'new LDrawLoader().setConditionalLineMaterial(LDrawConditionalLineMaterial)', imports: [['three/addons/materials/LDrawConditionalLineMaterial.js', ['LDrawConditionalLineMaterial']]],
  }),
  functions('utils/LDrawUtils', 'LDrawUtils', [
    fn('mergeObject', 'object : Object3D', 'Group', 'LDrawUtils.mergeObject(object)', { doc: 'Merges the meshes of a model by material, which cuts draw calls but drops the part hierarchy.' }),
  ], { imports: [['three/addons/utils/LDrawUtils.js', ['LDrawUtils']]], namespace: false }),
  addon('materials/LDrawConditionalLineMaterial', 'LDrawConditionalLineMaterial', 'color? : Color, opacity? : Double = 1', [
    ...material(), upcast('shader_material', 'ShaderMaterial'), p('color', 'Color'), ...props('Double', 'opacity'),
  ], { build: 'new LDrawConditionalLineMaterial({ opacity, ...(color && { color }) })' }),
  loader('LUT3dlLoader', [...lutType, load('LUT3dlResult'), parseText('LUT3dlResult')]), lut('LUT3dlResult'),
  loader('LUTCubeLoader', [...lutType, load('LUTCubeResult'), parseText('LUTCubeResult')]),
  lut('LUTCubeResult', [nullable('title', '', 'String', 'self.title'), p('domain_min', 'Vector3', 'domainMin'), p('domain_max', 'Vector3', 'domainMax')]),
  loader('LUTImageLoader', [...props('Bool', 'flip'), load('LUTImageResult'), documented('RGBA bytes of a size × size² strip.',
    { ...expr('parse', 'pixels : Bytes, size : Int', 'LUTImageResult', '{ if (pixels.length !== size ** 3 * 4) throw new RangeError("Expected size³ RGBA texels"); return self.parse(pixels, size); }'), throws: 'LoadError' })]),
  lut('LUTImageResult'),
  loader('LWOLoader', [load('LWOResult'), parse('LWOResult', `self.parse(${buffer}, path, model_name)`, ', path? : String = "", model_name? : String = ""')],
    { factory: { doc: 'Deprecated by three.js and removed in r195; prefer glTF.' } }),
  record('LWOResult', [expr('meshes', '', 'FixedArray[Object3D]', 'self.meshes.slice()'), expr('materials', '', 'FixedArray[Material]', 'self.materials.slice()')]),
  loader('MD2Loader', [{ ...load('BufferGeometry', "self.loadAsync(url).then(geometry => parsed(geometry, 'MD2'))"), ...support(['parsed']) }, parse('BufferGeometry', `parsed(self.parse(${buffer}), 'MD2')`, '', support(['parsed'])),
    documented('The morph target clips stored with a loaded geometry.', upstream([], expr('animations', 'geometry : BufferGeometry', 'FixedArray[AnimationClip]', '(geometry.animations ?? []).slice()')))]),
  loader('MDDLoader', [load('MDDResult'), parse('MDDResult')]),
  record('MDDResult', [expr('morph_targets', '', 'FixedArray[BufferAttribute]', 'self.morphTargets.slice()'), p('clip', 'AnimationClip')]),
  loader('NRRDLoader', [call('setSegmentation', 'enabled : Bool'), load('Volume'), parse('Volume')]),
  loader('PCDLoader', [...props('Bool', 'littleEndian'), load('Points'), parse('Points')]),
  loader('PDBLoader', [load('PDBResult'), parseText('PDBResult')]),
  record('PDBResult', [p('geometry_atoms', 'BufferGeometry', 'geometryAtoms'), p('geometry_bonds', 'BufferGeometry', 'geometryBonds'),
    documented('Element symbols in the order of the atom positions.', upstream('json', expr('atom_symbols', '', 'FixedArray[String]', 'self.json.atoms.map(atom => atom[4])')))]),
  loader('TDSLoader', [load('Group'), parse('Group', `self.parse(${buffer}, path)`, ', path? : String = ""')]),
  ...['TGALoader', 'TIFFLoader'].map(type => loader(type, [upcast('data_texture_loader', 'DataTextureLoader'), load('DataTexture'), parse('TextureData')])),
  loader('UltraHDRLoader', [upstream('type', p('data_type', 'HDRDataType', 'type')), call('setDataType', 'value : HDRDataType', 'UltraHDRLoader'), load('DataTexture'),
    parse('TextureData', `new Promise(resolve => self.parse(${buffer}, resolve)).then(({ hdrBuffer: texels, ...rest }) => ({ data: texels, ...rest }))`, '', { async: true })],
  { factory: { doc: 'JPEG images with an HDR gain map.' } }),
  loader('VOXLoader', [load('VOXResult', 'self.loadAsync(url).then(voxResult)'), parse('VOXResult', `voxResult(self.parse(${buffer}))`)]
    .map(method => method.name.startsWith('as_') ? method : { ...method, ...support(['voxResult']) })),
  record('VOXResult', [expr('chunks', '', 'FixedArray[VOXChunk]', 'self.chunks.slice()'), documented('The assembled scene graph, when the file has one.', nullable('scene', '', 'Object3D', 'self.scene'))]),
  record('VOXChunk', [
    ...['x', 'y', 'z'].map(axis => p(`size_${axis}`, 'Int', `size.${axis}`)),
    documented('Four bytes per voxel: x, y, z and the palette index.', expr('data', '', 'Bytes', 'new Uint8Array(self.data)')),
    documented('Palette entry as 0xAABBGGRR.', expr('palette_color', 'index : Int', 'Int', 'self.palette[index] | 0')),
    { ...documented('One mesh with the visible faces.', expr('build_mesh', '', 'Mesh', 'buildMesh(self)')), module, imports: [['three/addons/loaders/VOXLoader.js', ['buildMesh']]], upstream: [] },
    { ...documented('One byte per voxel, for volume rendering.', expr('build_data3d_texture', '', 'Data3DTexture', 'buildData3DTexture(self)')), module, imports: [['three/addons/loaders/VOXLoader.js', ['buildData3DTexture']]], upstream: [] },
  ]),
  loader('VRMLLoader', [load('Scene'), parseText('Scene', 'self.parse(text, path)', ', path? : String = ""')]),
  loader('VTKLoader', [load('BufferGeometry'), parse('BufferGeometry', `self.parse(${buffer})`)],
    { factory: { doc: 'Deprecated by three.js and removed in r194. Reads POLYDATA only.' } }),
  loader('XYZLoader', [load('BufferGeometry'), parseText('BufferGeometry')]),
];
