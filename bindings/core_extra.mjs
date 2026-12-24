// Remaining WebGL-facing contracts: image sources, compressed and external
// textures, GL interop, custom loaders and passes, property mixing, events and
// JSON restoration. scripts/type-audit-scope.mjs records what stays out.
import { m, p, rw, expr, nullable, optional, upcast, identity, cls } from './helpers.mjs';
import { snake, call, fixed, documented } from './core_gaps.mjs';

const factoryName = type => type[0].toLowerCase() + type.slice(1);
const extra = (type, args, methods, options = {}) => cls(type, args, methods, {
  factory: { name: type, args, js: factoryName(type), module: 'core-extra', ...options.factory }, factories: options.factories,
});
const opaque = (type, methods) => cls(type, '', methods, { factory: null });
const factory = (name, args, js, options = {}) => ({ name, args, js, module: 'core-extra', ...options });
const loaded = (name, args, returns, expression, upstream) => ({ ...expr(name, args, returns, expression), async: true, throws: 'LoadError', upstream });
const buffer = 'data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)';
const image = () => upcast('texture_image', 'TextureImage');
// Typed-array, compressed and render-target sources are plain objects or arrays.
const isBrowserImage = name => `${name} instanceof Object && ![Object.prototype, Array.prototype].includes(Object.getPrototypeOf(${name})) && !${name}.isTexture`;
const texture = () => upcast('texture', 'Texture');
const json = (name, args, options) => [
  { ...expr(name, `json : Json${args}`, options.returns, options.expression('json')), throws: options.throws, jsonArgs: ['json'], upstream: options.upstream, doc: options.doc },
  { ...expr(`${name}_string`, `text : String${args}`, options.returns, options.expression('text')), throws: options.throws, upstream: options.upstream, doc: options.doc },
];
const toJSON = expression => [
  { ...expr('to_json', '', 'Json', expression), throws: 'SerializationError', jsonResult: true, upstream: 'toJSON' },
  { ...expr('to_json_string', '', 'String', expression), throws: 'SerializationError', upstream: 'toJSON' },
];

export const coreExtra = [
  opaque('TextureImage', [
    identity('TextureImage'),
    expr('width', '', 'Int', '(self.displayWidth ?? self.videoWidth ?? self.naturalWidth ?? self.width)'),
    expr('height', '', 'Int', '(self.displayHeight ?? self.videoHeight ?? self.naturalHeight ?? self.height)'),
  ]),
  opaque('ImageElement', [image(), p('url', 'String', 'src')]),
  opaque('ImageBitmap', [image(), p('width', 'Int'), p('height', 'Int'), m('close')]),
  cls('VideoFrame', '', [image(), p('width', 'Int', 'displayWidth'), p('height', 'Int', 'displayHeight'), p('timestamp', 'Double'),
    documented('Releases the decoded frame. Close it after the renderer has uploaded it.', m('close'))], {
    factory: factory('from_canvas', 'canvas : Canvas, timestamp : Double', 'videoFrame', { doc: 'Requires WebCodecs. The timestamp is in microseconds.' }),
    factories: [factory('from_video', 'video : Video', 'videoFrameFromVideo', { doc: 'Requires WebCodecs and a video with decoded data.' })],
  }),
  opaque('HtmlElement', []),
  opaque('ImageUtils', [
    documented('Encodes the image through a canvas. Requires a browser document.', fixed('get_data_url', 'image : TextureImage, mime_type : String', 'String', 'getDataURL')),
    fixed('srgb_to_linear', 'image : TextureImage', 'TextureImage', 'sRGBToLinear'),
  ]),

  extra('CompressedMipLevel', 'blocks : Bytes, width : Int, height : Int', [
    expr('blocks', '', 'Bytes', 'new Uint8Array(self.data)'), p('width', 'Int'), p('height', 'Int'),
  ], { factory: { doc: 'Holds the compressed blocks of one level. Width and height are in pixels.' } }),
  extra('CompressedTexture', 'mipmaps : FixedArray[CompressedMipLevel], width : Int, height : Int, format : CompressedTextureFormat', [
    texture(), ...rw('format', 'CompressedTextureFormat'), documented('Empty for cube textures, whose faces hold their own levels.', { ...expr('mipmaps', '', 'FixedArray[CompressedMipLevel]', '(self.mipmaps ?? []).slice()'), upstream: 'mipmaps' }),
    expr('set_mipmaps', 'mipmaps : FixedArray[CompressedMipLevel]', 'Unit', '{ self.mipmaps = mipmaps.slice(); }'),
  ]),
  extra('CompressedArrayTexture', 'mipmaps : FixedArray[CompressedMipLevel], width : Int, height : Int, depth : Int, format : CompressedTextureFormat', [
    upcast('compressed_texture', 'CompressedTexture'), texture(), ...rw('wrap_r', 'Wrapping', 'wrapR'),
    call('addLayerUpdate', 'layer : Int'), call('clearLayerUpdates'), expr('layer_updates', '', 'FixedArray[Int]', 'Array.from(self.layerUpdates)'),
  ]),
  extra('CompressedCubeTexture', 'faces : FixedArray[CompressedTexture]', [upcast('compressed_texture', 'CompressedTexture'), texture()], {
    factory: { doc: 'Takes six faces of one format in +X, -X, +Y, -Y, +Z, -Z order.' },
  }),
  cls('CubeDepthTexture', 'size : Int', [upcast('depth_texture', 'DepthTexture'), texture()]),
  cls('ExternalTexture', '', [texture(), nullable('source_texture', '', 'GLTexture', 'self.sourceTexture'),
    documented('three.js binds this handle directly and never deletes it.', optional('source_texture', 'GLTexture', 'sourceTexture'))]),
  extra('HTMLTexture', 'element : HtmlElement', [texture(), m('dispose')], {
    factory: { doc: 'Experimental: rendering requires a browser with the HTML-in-Canvas API (texElementImage2D).' },
  }),
  cls('VideoFrameTexture', '', [texture(), upcast('video_texture', 'VideoTexture'),
    documented('Uploads the frame on the next render. The caller closes it afterwards.', call('setFrame', 'frame : VideoFrame'))]),

  opaque('GLTexture', []),
  opaque('GLBuffer', []),
  opaque('GLContext', [
    documented('Creates an array buffer owned by the caller.', expr('create_buffer', 'data : Bytes, usage : BufferUsage', 'GLBuffer',
      '{ const previous = self.getParameter(self.ARRAY_BUFFER_BINDING), buffer = self.createBuffer(); self.bindBuffer(self.ARRAY_BUFFER, buffer); self.bufferData(self.ARRAY_BUFFER, data, usage); self.bindBuffer(self.ARRAY_BUFFER, previous); return buffer; }')),
    documented('Creates a Float32 array buffer owned by the caller.', expr('create_float_buffer', 'values : FixedArray[Double], usage : BufferUsage', 'GLBuffer',
      '{ const previous = self.getParameter(self.ARRAY_BUFFER_BINDING), buffer = self.createBuffer(); self.bindBuffer(self.ARRAY_BUFFER, buffer); self.bufferData(self.ARRAY_BUFFER, new Float32Array(values), usage); self.bindBuffer(self.ARRAY_BUFFER, previous); return buffer; }')),
    m('delete_buffer', 'buffer : GLBuffer', 'Unit', 'deleteBuffer'), m('delete_texture', 'texture : GLTexture', 'Unit', 'deleteTexture'),
    p('drawing_buffer_width', 'Int', 'drawingBufferWidth'), p('drawing_buffer_height', 'Int', 'drawingBufferHeight'),
    m('is_context_lost', '', 'Bool', 'isContextLost'), m('get_error', '', 'Int', 'getError'),
  ]),
  opaque('GLContextAttributes', [
    ...['alpha', 'antialias', 'depth', 'stencil', 'premultipliedAlpha', 'preserveDrawingBuffer'].map(js => p(snake(js), 'Bool', js)),
    p('power_preference', 'String', 'powerPreference'),
  ]),
  extra('GLBufferAttribute', 'buffer : GLBuffer, component_type : GLComponentType, item_size : Int, count : Int, normalized : Bool', [
    ...rw('name', 'String'), p('buffer', 'GLBuffer'), p('component_type', 'GLComponentType', 'type'),
    ...['itemSize', 'elementSize', 'count', 'version'].map(js => p(snake(js), 'Int', js)), ...rw('normalized', 'Bool'),
    expr('mark_needs_update', '', 'Unit', '{ self.needsUpdate = true; }'),
    call('setBuffer', 'buffer : GLBuffer', 'GLBufferAttribute'), call('setItemSize', 'size : Int', 'GLBufferAttribute'), call('setCount', 'count : Int', 'GLBufferAttribute'),
    documented('Also updates element_size().', { ...expr('set_component_type', 'value : GLComponentType', 'GLBufferAttribute',
      'self.setType(value, { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5131: 2 }[value] ?? 4)'), upstream: ['setType', 'type'] }),
  ], { factory: { doc: 'Draws from a GPU buffer that the caller owns. three.js cannot read it, so give the geometry a bounding sphere.' } }),

  cls('ImageLoader', '', [upcast('loader', 'Loader'), loaded('load', 'url : String', 'ImageElement', 'self.loadAsync(url)', 'load')]),
  cls('ImageBitmapLoader', '', [upcast('loader', 'Loader'), loaded('load', 'url : String', 'ImageBitmap', 'self.loadAsync(url)', 'load'),
    p('options', 'ImageBitmapOptions'), m('set_options', 'options : ImageBitmapOptions', 'ImageBitmapLoader', 'setOptions'), m('abort', '', 'ImageBitmapLoader')]),
  extra('ImageBitmapOptions', '', [
    ...[['image_orientation', 'imageOrientation', 'flipped', 'flipY', 'from-image'], ['premultiply_alpha', 'premultiplyAlpha', 'enabled', 'premultiply', 'none']]
      .map(([name, js, arg, on, off]) => expr(`set_${name === 'image_orientation' ? 'flip_y' : name}`, `${arg} : Bool`, 'Unit', `{ self.${js} = ${arg} ? "${on}" : "${off}"; }`)),
    expr('set_resize', 'width : Int, height : Int', 'Unit', '{ self.resizeWidth = width; self.resizeHeight = height; }'),
  ]),
  // Decoded data returned by a custom loader's parser.
  extra('TextureData', 'data : Bytes, width : Int, height : Int', [
    p('width', 'Int'), p('height', 'Int'),
    ...[['format', 'TextureFormat', 'format'], ['data_type', 'TextureDataType', 'type'], ['wrap_s', 'Wrapping', 'wrapS'], ['wrap_t', 'Wrapping', 'wrapT'],
      ['mag_filter', 'MagnificationFilter', 'magFilter'], ['min_filter', 'MinificationFilter', 'minFilter'], ['anisotropy', 'Int', 'anisotropy'],
      ['flip_y', 'Bool', 'flipY'], ['generate_mipmaps', 'Bool', 'generateMipmaps']].map(([name, type, js]) => rw(name, type, js)[1]),
    expr('set_color_space', 'value : ColorSpace', 'Unit', '{ self.colorSpace = ["", "srgb", "srgb-linear"][value]; }'),
  ], { factories: [factory('from_floats', 'values : FixedArray[Double], width : Int, height : Int', 'textureDataFromFloats', { doc: 'Stores RGBA Float32 texels.' })] }),
  extra('CompressedTextureData', 'mipmaps : FixedArray[CompressedMipLevel], width : Int, height : Int, format : CompressedTextureFormat', [
    p('width', 'Int'), p('height', 'Int'), p('format', 'CompressedTextureFormat'),
    documented('The mipmap list holds every level of +X, then -X, +Y, -Y, +Z and -Z.', expr('set_cubemap', 'enabled : Bool', 'Unit', '{ self.isCubemap = enabled; self.mipmapCount = self.mipmaps.length / (enabled ? 6 : 1); }')),
  ]),
  opaque('DataTextureLoader', [upcast('loader', 'Loader'), loaded('load', 'url : String', 'DataTexture', 'self.loadAsync(url)', 'load'),
    { ...expr('create_data_texture', 'data : Bytes', 'DataTexture', `self.createDataTexture(${buffer})`), throws: 'LoadError', upstream: 'createDataTexture' }]),
  opaque('CompressedTextureLoader', [upcast('loader', 'Loader'), loaded('load', 'url : String', 'CompressedTexture', 'self.loadAsync(url)', 'load'),
    documented('Loads one file per face in +X, -X, +Y, -Y, +Z, -Z order.', loaded('load_cube', 'urls : FixedArray[String]', 'CompressedTexture',
      '{ if (urls.length !== 6) throw new RangeError("Six face URLs are required"); return self.loadAsync(urls.slice()); }', 'load'))]),

  extra('PropertyMixer', 'binding : PropertyBinding, kind : PropertyMixerKind, value_size : Int', [
    p('binding', 'PropertyBinding'), p('value_size', 'Int', 'valueSize'),
    p('cumulative_weight', 'Double', 'cumulativeWeight'), p('cumulative_weight_additive', 'Double', 'cumulativeWeightAdditive'),
    ...rw('use_count', 'Int', 'useCount'), ...rw('reference_count', 'Int', 'referenceCount'),
    documented('Writes the value read by the next accumulate call. False when the length differs from value_size().',
      { ...expr('set_incoming', 'values : FixedArray[Double]', 'Bool', '{ if (values.length !== self.valueSize) return false; const flags = Array.isArray(self.buffer); for (let i = 0; i < values.length; i++) self.buffer[i] = flags ? values[i] !== 0 : values[i]; return true; }'), upstream: 'buffer' }),
    expr('buffer', '', 'FixedArray[Double]', 'Array.from(self.buffer, Number)'),
    documented('The accumulator index is 0 or 1; alternate it between frames.', call('accumulate', 'index : Int, weight : Double')),
    call('accumulateAdditive', 'weight : Double'), call('apply', 'index : Int'), call('saveOriginalState'), call('restoreOriginalState'),
  ]),

  cls('EventDispatcher', '', [
    { ...expr('on', 'kind : String, listener : (DispatchedEvent) -> Unit', 'EventSubscription',
      '{ const forward = event => listener(event); self.addEventListener(kind, forward); return () => self.removeEventListener(kind, forward); }'), upstream: ['addEventListener', 'removeEventListener'] },
    { ...expr('has_listeners', 'kind : String', 'Bool', '(self._listeners?.[kind]?.length ?? 0) > 0'), upstream: 'hasEventListener' },
  ]),
  opaque('DispatchedEvent', [p('kind', 'String', 'type')]),
  opaque('Controls', [
    upcast('event_dispatcher', 'EventDispatcher'), nullable('object', '', 'Object3D', 'self.object'), nullable('dom_element', '', 'Canvas', 'self.domElement'),
    ...rw('enabled', 'Bool'), documented('Moves the input listeners to another canvas.', m('connect', 'canvas : Canvas')),
    m('disconnect'), m('dispose'), expr('update', 'delta_seconds : Double', 'Unit', '{ self.update(delta_seconds); }'),
  ]),

  opaque('PassContext', [
    p('renderer', 'WebGLRenderer'), p('write_buffer', 'WebGLRenderTarget', 'writeBuffer'), p('read_buffer', 'WebGLRenderTarget', 'readBuffer'),
    p('delta_time', 'Double', 'deltaTime'), p('mask_active', 'Bool', 'maskActive'),
  ]),
  extra('FullScreenQuad', 'material : Material', [...rw('material', 'Material'), m('render', 'renderer : WebGLRenderer'), m('dispose')]),
  opaque('ShaderErrorInfo', ['programLog', 'vertexLog', 'fragmentLog', 'vertexSource', 'fragmentSource'].map(js => p(snake(js), 'String', js))),
  opaque('BatchedDrawItem', [p('start', 'Int'), p('count', 'Int'), p('z', 'Double'), p('instance', 'BatchedInstanceId', 'index')]),
  opaque('GLTFAssociation', ['nodes', 'meshes', 'primitives', 'materials', 'textures'].map((js, i) =>
    nullable(['node', 'mesh', 'primitive', 'material', 'texture'][i], '', 'Int', `self.${js}`))),
];

export function extendCoreExtra(bindings) {
  const types = new Map(bindings.map(binding => [binding.type, binding]));
  const add = (type, methods) => {
    const names = new Set(types.get(type).methods.map(method => method.name));
    for (const method of methods) {
      if (names.has(method.name)) throw new Error(`Duplicate binding: ${type}::${method.name}`);
      names.add(method.name);
      types.get(type).methods.push(method);
    }
  };
  const create = (type, ...factories) => { types.get(type).factories = [...(types.get(type).factories ?? []), ...factories]; };

  for (const type of ['Canvas', 'Video']) add(type, [image()]);
  create('Texture', factory('from_image', 'image : TextureImage', 'textureFromImage', { doc: 'Marks the texture for upload; the image must already be decoded.' }));
  add('Texture', [
    documented('None when the source is not a browser image: typed arrays, cube faces, compressed data and render targets.',
      { ...nullable('image', '', 'TextureImage', `(${isBrowserImage('self.image')} ? self.image : null)`), upstream: 'image' }),
    documented('Call dispose() first when the new image has another size than the uploaded one.', expr('set_image', 'image : TextureImage', 'Unit', '{ self.image = image; self.needsUpdate = true; }')),
    fixed('default_mapping', '', 'TextureMapping', 'DEFAULT_MAPPING', 'Texture.DEFAULT_MAPPING'),
    fixed('set_default_mapping', 'value : TextureMapping', 'Unit', 'DEFAULT_MAPPING', '{ Texture.DEFAULT_MAPPING = value; }'),
  ]);
  create('CubeTexture', factory('from_images', 'images : FixedArray[TextureImage]', 'cubeTextureFromImages', { doc: 'Takes six decoded square images in +X, -X, +Y, -Y, +Z, -Z order.' }));
  add('CubeTexture', [
    expr('images', '', 'FixedArray[TextureImage]', `(Array.isArray(self.images) ? self.images.filter(image => ${isBrowserImage('image')}) : [])`),
    expr('set_images', 'images : FixedArray[TextureImage]', 'Unit', '{ if (images.length !== 6) throw new RangeError("Six cube faces are required"); self.images = images.slice(); self.needsUpdate = true; }'),
  ].map(method => ({ ...method, upstream: 'images' })));
  create('Source', factory('from_image', 'image : TextureImage', 'sourceFromImage'));
  add('Source', toJSON('JSON.stringify(self.toJSON())'));

  add('BufferGeometry', [
    m('set_gl_attribute', 'name : String, attribute : GLBufferAttribute', 'BufferGeometry', 'setAttribute'),
    nullable('gl_attribute', 'name : String', 'GLBufferAttribute', '{ const attribute = self.getAttribute(name); return attribute?.isGLBufferAttribute ? attribute : null; }'),
  ]);
  add('Texture', [
    { ...nullable('default_image', '', 'TextureImage', 'Texture.DEFAULT_IMAGE'), upstream: 'static DEFAULT_IMAGE', static: true },
    ...json('set_values', '', { returns: 'Unit', throws: 'SerializationError', upstream: 'setValues',
      doc: 'Assigns native three.js property names and constants. Unknown names only log a warning.', expression: name => `{ self.setValues(JSON.parse(${name})); }` }),
  ]);
  add('Interpolant', [documented('Boundary behavior of smooth interpolation; other interpolants ignore it.', expr('set_endings', 'start : InterpolationEnding, end : InterpolationEnding', 'Unit',
    '{ self.settings = { endingStart: start, endingEnd: end }; }'))]);
  add('Line2', [...rw('geometry', 'LineGeometry'), ...rw('material', 'LineMaterial')]);
  add('Octree', [call('calcBox', '', 'Octree'), documented('build() starts at level 0. Does nothing before calc_box().', expr('split', 'level : Int', 'Octree', 'self.split(level) ?? self'))]);
  // Assignable properties whose getters alone were bound.
  const setters = (type, properties) => add(type, properties.map(([name, value, js = name]) => rw(name, value, js)[1]));
  for (const type of ['BufferGeometry', 'BatchedMesh', 'InstancedMesh', 'SkinnedMesh']) add(type, [
    documented('None makes three.js compute it again when needed.', optional('bounding_box', 'Box3', 'boundingBox')),
    documented('None makes three.js compute it again when needed.', optional('bounding_sphere', 'Sphere', 'boundingSphere'))]);
  for (const type of ['DirectionalLight', 'SpotLight']) add(type, [documented('Add a target outside the scene graph to the scene so its world matrix updates.', rw('target', 'Object3D')[1])]);
  setters('AnimationClip', [['name', 'String'], ['duration', 'Double']]);
  setters('KeyframeTrack', [['name', 'String']]);
  setters('Line', [['geometry', 'BufferGeometry']]);
  setters('Points', [['geometry', 'BufferGeometry'], ['material', 'Material']]);
  setters('Color', ['r', 'g', 'b'].map(name => [name, 'Double']));
  setters('Euler', ['x', 'y', 'z'].map(name => [name, 'Double']));
  setters('Quaternion', ['x', 'y', 'z', 'w'].map(name => [name, 'Double']));
  add('InterleavedBufferAttribute', toJSON('JSON.stringify(self.toJSON())'));
  add('LineGeometry', [documented('Copies positions from a non-indexed line.', call('fromLine', 'line : Line', 'LineGeometry'))]);
  for (const type of ['EdgesGeometry', 'WireframeGeometry']) add(type, [
    { ...nullable('source_geometry', '', 'BufferGeometry', 'self.parameters.geometry'), upstream: 'parameters' }]);
  add('EdgesGeometry', [{ ...expr('threshold_angle', '', 'Double', 'self.parameters.thresholdAngle'), upstream: 'parameters' }]);
  add('PolyhedronGeometry', [{ ...expr('parameters_json', '', 'Json', 'JSON.stringify(self.parameters)'), throws: 'SerializationError', jsonResult: true, upstream: 'parameters' }]);
  for (const name of restorableGeometries) {
    const type = `${name}Geometry`, shapes = ['Shape', 'Extrude'].includes(name) ? ', shapes : FixedArray[Shape]' : '';
    const options = { throws: 'SerializationError', upstream: 'static fromJSON',
      doc: shapes ? 'Rebuilds the geometry from to_json() output. Shapes are matched by UUID.' : 'Rebuilds the geometry from to_json() output.' };
    create(type, factory('from_json', `json : Json${shapes}`, `${factoryName(type)}FromJSON`, { ...options, jsonArgs: ['json'] }),
      factory('from_json_string', `text : String${shapes}`, `${factoryName(type)}FromJSON`, options));
  }

  types.get('PropertyBinding').factory = factory('PropertyBinding', 'root : Object3D, path : String', 'propertyBinding', { throws: 'AnimationError', doc: 'Raises when the path is not a valid track name. A missing node is reported by bind().' });
  add('PropertyBinding', [
    p('path', 'String'), { ...p('track_name', 'TrackName', 'parsedPath'), upstream: 'parsedPath' }, nullable('node', '', 'Object3D', 'self.node'), p('root_node', 'Object3D', 'rootNode'),
    documented('Resolves the node and property now instead of on first access.', m('bind')), m('unbind'),
    documented('Booleans read as 0 or 1 and Euler angles without their order. None for unresolved or non-numeric properties.', nullable('get_values', '', 'FixedArray[Double]',
      '{ const values = []; self.getValue(values, 0); const numbers = values.length > 1 ? values.filter(value => typeof value !== "string") : values; return numbers.length && numbers.every(value => typeof value === "number" || typeof value === "boolean") ? numbers.map(Number) : null; }')),
    documented('False when the property is unresolved, non-numeric or longer than values.', expr('set_values', 'values : FixedArray[Double]', 'Bool',
      '{ const current = []; self.getValue(current, 0); const count = current.filter(value => typeof value === "number" || typeof value === "boolean").length; if (count === 0 || values.length < count) return false; self.setValue(typeof current[0] === "boolean" ? values.map(value => value !== 0) : values.slice(0, count), 0); return true; }')),
  ]);
  create('AnimationClip',
    factory('from_json', 'json : Json', 'animationClipFromJSON', { throws: 'SerializationError', jsonArgs: ['json'], upstream: 'static parse' }),
    factory('from_json_string', 'text : String', 'animationClipFromJSON', { throws: 'SerializationError', upstream: 'static parse' }));
  add('KeyframeTrack', [documented('Creates an interpolant without changing the track. None for string and boolean tracks.', {
    ...nullable('numeric_interpolant_with', 'interpolation : InterpolationMode', 'Interpolant',
      '{ if (!Array.from(self.values).every(value => typeof value === "number")) return null; const name = { 2300: "Discrete", 2301: "Linear", 2302: "Smooth", 2303: "Bezier" }[interpolation]; return self[`InterpolantFactoryMethod${name}`]?.() ?? null; }'),
    upstream: ['Discrete', 'Linear', 'Smooth', 'Bezier'].map(name => `InterpolantFactoryMethod${name}`),
  })]);

  add('Object3D', [upcast('event_dispatcher', 'EventDispatcher')]);
  for (const type of ['BufferGeometry', 'Material', 'Texture', 'WebGLRenderTarget', 'AnimationMixer']) add(type, [upcast('event_dispatcher', 'EventDispatcher')]);
  for (const type of ['OrbitControls', 'MapControls', 'TransformControls', 'PointerLockControls']) add(type, [upcast('controls', 'Controls')]);
  add('WebGLRenderTarget', [...rw('multiview', 'Bool'), ...rw('use_array_depth_texture', 'Bool', 'useArrayDepthTexture')]);
  add('BatchedMesh', [
    documented('A negative result draws the first item earlier. Applies only while sort_objects() is true.', { ...expr('set_custom_sort',
      'compare : (BatchedDrawItem, BatchedDrawItem, Camera) -> Double', 'BatchedMesh', 'self.setCustomSort((list, camera) => { list.sort((a, b) => compare(a, b, camera)); })'), upstream: ['setCustomSort', 'customSort'] }),
    expr('clear_custom_sort', '', 'BatchedMesh', 'self.setCustomSort(null)'),
  ]);
  types.get('Camera').factory = { name: 'Camera', args: '', js: 'baseCamera', doc: 'Has no projection of its own; set projection_matrix() directly.' };
  add('Raycaster', [expr('line2_threshold', '', 'Double', '(self.params.Line2?.threshold ?? 0)'),
    documented('Extra pick width for Line2 and LineSegments2.', expr('set_line2_threshold', 'value : Double', 'Unit', '{ self.params.Line2 = { ...self.params.Line2, threshold: value }; }'))]);
  add('Skeleton', json('from_json', ', bones : FixedArray[Bone]', { returns: 'Skeleton', throws: 'SerializationError', upstream: 'fromJSON',
    doc: 'Replaces this skeleton. Bones are matched by UUID; a missing bone raises.',
    expression: name => `{ const data = JSON.parse(${name}), byId = Object.fromEntries(bones.map(bone => [bone.uuid, bone])); for (const id of data.bones) if (!byId[id]) throw new Error("No bone with UUID " + id); self.bones = []; self.boneInverses = []; return self.fromJSON(data, byId); }` }));

  add('Material', [
    ...json('set_values', '', { returns: 'Unit', throws: 'SerializationError', upstream: 'setValues',
      doc: 'Assigns native three.js property names and constants. Unknown names only log a warning.', expression: name => `{ self.setValues(JSON.parse(${name})); }` }),
    ...json('from_json', ', textures : TextureDictionary', { returns: 'Material', throws: 'SerializationError', upstream: 'fromJSON',
      doc: 'Applies to_json() output to this material. Textures are looked up by UUID.', expression: name => `self.fromJSON(JSON.parse(${name}), textures)` }),
  ]);
  add('ShaderMaterial', [
    { ...nullable('default_attribute_value', 'name : String', 'FixedArray[Double]', '(Object.hasOwn(self.defaultAttributeValues, name) ? Array.from(self.defaultAttributeValues[name]) : null)'), upstream: 'defaultAttributeValues' },
    documented('Used when the geometry has no such attribute.', { ...expr('set_default_attribute_value', 'name : String, values : FixedArray[Double]', 'Unit', '{ self.defaultAttributeValues[name] = values.slice(); }'), upstream: 'defaultAttributeValues' }),
  ]);

  const statics = (type, methods) => add(type, methods);
  statics('Color', [
    { ...fixed('names', '', 'FixedArray[String]', 'NAMES', 'Object.keys(Color.NAMES)') },
    { ...fixed('named_hex', 'name : String', 'Int', 'NAMES', '(Object.hasOwn(Color.NAMES, name) ? Color.NAMES[name] : null)'), nullable: true },
  ]);
  add('Euler', [
    { ...expr('to_array', '', 'FixedArray[Double]', '[self.x, self.y, self.z]'), upstream: 'toArray' },
    documented('Reads three angles and keeps the current order.', { ...expr('from_array', 'values : FixedArray[Double]', 'Euler', 'self.fromArray(values.slice(0, 3))'), upstream: 'fromArray' }),
  ]);
  add('Triangle', [2, 3, 4].map(size => ({ ...fixed(`interpolate_points${size}`,
    `point : Vector3, p1 : Vector3, p2 : Vector3, p3 : Vector3, v1 : Vector${size}, v2 : Vector${size}, v3 : Vector${size}, target : Vector${size}`, `Vector${size}`, 'getInterpolation'), nullable: true })));

  add('CCDIKSolver', [expr('chains', '', 'FixedArray[IKChain]', 'self.iks.slice()')]);
  types.get('CCDIKHelper').factory = factory('CCDIKHelper', 'mesh : SkinnedMesh, chains : FixedArray[IKChain], sphere_size : Double', 'cCDIKHelper');
  add('CCDIKHelper', [
    p('root', 'SkinnedMesh'), expr('chains', '', 'FixedArray[IKChain]', 'self.iks.slice()'),
    ...['target', 'effector', 'link'].map(name => p(`${name}_material`, 'MeshBasicMaterial', `${name}SphereMaterial`)), p('line_material', 'LineBasicMaterial', 'lineMaterial'), p('sphere_geometry', 'SphereGeometry', 'sphereGeometry'),
  ]);
  add('MeshSurfaceSampler', [p('geometry', 'BufferGeometry')]);
  add('InstancedFlow', [expr('offsets', '', 'FixedArray[Double]', 'self.offsets.slice()'), expr('curve_indices', '', 'FixedArray[Int]', 'self.whichCurve.slice()')]);
  add('DirectionalLightHelper', [p('light_plane', 'Line', 'lightPlane'), p('target_line', 'Line', 'targetLine')]);
  add('SpotLightHelper', [p('cone', 'LineSegments')]);
  add('HemisphereLightHelper', [p('material', 'MeshBasicMaterial')]);
  add('CameraHelper', [{ ...nullable('point_indices', 'name : String', 'FixedArray[Int]', '(Object.hasOwn(self.pointMap, name) ? self.pointMap[name].slice() : null)'), upstream: 'pointMap' }]);
  const pointer = (name, js, args, value) => ({ ...expr(name, `x : Double, y : Double${args}`, 'Unit', `self.${js}({ x, y, button: ${value} })`), upstream: js });
  add('TransformControls', [
    documented('Coordinates are normalized device coordinates.', pointer('pointer_hover', 'pointerHover', '', '0')),
    pointer('pointer_down', 'pointerDown', ', button : Int', 'button'), pointer('pointer_move', 'pointerMove', '', '-1'), pointer('pointer_up', 'pointerUp', ', button : Int', 'button'),
  ]);

  add('Loader', [m('abort', '', 'Loader'), fixed('default_material_name', '', 'String', 'DEFAULT_MATERIAL_NAME', 'Loader.DEFAULT_MATERIAL_NAME')]);
  add('ObjectLoader', json('parse_json_sync', '', { returns: 'Object3D', throws: 'LoadError', upstream: 'parse',
    doc: 'Returns before external images finish loading. parse_json() waits for them.', expression: name => `self.parse(JSON.parse(${name}))` }));
  add('MaterialLoader', [documented('Restores a custom material type; the factory runs once per material.',
    fixed('register_material', 'kind : String, create : () -> Material', 'Unit', 'registerMaterial', 'MaterialLoader.registerMaterial(kind, function () { return create(); })'))]);
  add('GLTFLoader', [nullable('draco_loader', '', 'DRACOLoader', 'self.dracoLoader'), nullable('ktx2_loader', '', 'KTX2Loader', 'self.ktx2Loader'),
    { ...expr('meshopt_enabled', '', 'Bool', 'self.meshoptDecoder !== null'), upstream: 'meshoptDecoder' }]);
  for (const type of ['HDRLoader', 'EXRLoader']) add(type, [p('data_type', 'HDRDataType', 'type')]);
  const parse = `new Promise((resolve, reject) => self.parse(${buffer}, resolve, reject))`;
  add('DRACOLoader', [loaded('load', 'url : String', 'BufferGeometry', 'self.loadAsync(url)', 'load'), loaded('parse', 'data : Bytes', 'BufferGeometry', parse, 'parse')]);
  add('KTX2Loader', [
    documented('Requires detect_support().', loaded('parse', 'data : Bytes', 'Texture', parse, 'parse')),
    documented('Downloads the transcoder before the first texture.', loaded('preload', '', 'Unit', 'self.init().then(() => undefined)', 'init')),
  ]);
  add('MTLMaterialCreator', [p('base_url', 'String', 'baseUrl'), p('side', 'Side'), p('wrap', 'Wrapping'), p('cross_origin', 'String', 'crossOrigin'),
    { ...expr('get_index', 'name : String', 'Int', 'self.getIndex(name)'), nullable: true }]);
  add('GLTF', [p('parser', 'GLTFParser')]);
  add('GLTFParser', [
    ...[['node', 'Object3D', 'Node'], ['mesh', 'Object3D', 'Mesh'], ['material', 'Material', 'Material'], ['texture', 'Texture', 'Texture'], ['camera', 'Camera', 'Camera'],
      ['animation', 'AnimationClip', 'Animation'], ['scene', 'Group', 'Scene'], ['accessor', 'BufferAttribute', 'Accessor']].map(([name, type, js]) => documented('Bypasses plugins and the cache; use get_* for normal dependencies.',
      loaded(`load_${name}`, 'index : Int', type, `self.load${js}(index)`, `load${js}`))),
    ...[['nodes', 'node', 'Object3D'], ['meshes', 'mesh', 'Object3D'], ['materials', 'material', 'Material'], ['textures', 'texture', 'Texture'], ['cameras', 'camera', 'Camera'], ['animations', 'animation', 'AnimationClip']]
      .map(([name, kind, type]) => loaded(`get_all_${name}`, '', `FixedArray[${type}]`, `self.getDependencies("${kind}").then(items => items ?? [])`, 'getDependencies')),
    documented('Loads a texture with another image source, for texture extensions.', loaded('load_texture_image', 'texture_index : Int, image_index : Int, loader : Loader', 'Texture',
      'self.loadTextureImage(texture_index, image_index, loader).then(texture => { if (!texture) throw new Error("Texture image failed to load"); return texture; })', 'loadTextureImage')),
    call('createUniqueName', 'name : String', 'String'), call('assignFinalMaterial', 'mesh : Mesh'),
    ...[['object', 'Object3D'], ['material', 'Material'], ['texture', 'Texture']].map(([name, type]) => ({
      ...nullable(`${name}_association`, `${name} : ${type}`, 'GLTFAssociation', `self.associations.get(${name})`), upstream: 'associations' })),
  ]);
  add('GLTFWriter', [call('applyTextureTransform', 'definition : GLTFDefinition, texture : Texture')]);
  for (const [type, returns] of [['GLTFExporter', 'GLTFExporter'], ['USDZExporter', 'Unit']]) add(type, [
    documented('Required to export compressed textures.', { ...call('setTextureUtils', 'utils : WebGLTextureUtils', returns), upstream: ['setTextureUtils', 'textureUtils'] })]);

  create('Pass', factory('custom', 'render : (PassContext) -> Unit', 'customPass', {
    doc: 'Render to the context\'s write buffer, or to None while render_to_screen() is true. set_needs_swap(false) keeps the read buffer.' }));
  add('Pass', [
    m('render', 'renderer : WebGLRenderer, write_buffer : WebGLRenderTarget, read_buffer : WebGLRenderTarget, delta_time : Double, mask_active : Bool'),
    documented('For custom passes; replaces the built-in resize behavior of other passes.', { ...expr('set_on_resize', 'callback : (Int, Int) -> Unit', 'Unit', '{ self.setSize = callback; }'), upstream: 'setSize' }),
  ]);
  add('GTAOPass', [p('width', 'Int'), p('height', 'Int')]);
  add('UnrealBloomPass', [documented('Live per-mip tints, from the sharpest blur to the widest.', expr('bloom_tint_colors', '', 'FixedArray[Vector3]', 'self.bloomTintColors.slice()'))]);

  add('WebGLRenderer', [
    call('getContext', '', 'GLContext'), m('context_attributes', '', 'GLContextAttributes', 'getContextAttributes'),
    documented('Applies passes to every canvas render. Requires with_options(output_buffer_type=HalfFloat) or Float.',
      expr('set_effects', 'effects : FixedArray[Pass]', 'Unit', 'self.setEffects(effects.slice())')),
    expr('clear_effects', '', 'Unit', 'self.setEffects(null)'),
    { ...expr('has_extension', 'name : String', 'Bool', 'self.extensions.has(name)'), upstream: 'extensions' },
    documented('The uploaded GPU texture, owned by three.js. None before the first upload.', { ...nullable('gl_texture', 'texture : Texture', 'GLTexture', 'self.properties.get(texture).__webglTexture'), upstream: 'properties' }),
    documented('Replaces console output for failed shader programs.', { ...expr('set_on_shader_error', 'callback : (ShaderErrorInfo) -> Unit', 'Unit',
      '{ const text = value => value ?? ""; self.debug.onShaderError = (gl, program, vertex, fragment) => callback({ programLog: text(gl.getProgramInfoLog(program)), vertexLog: text(gl.getShaderInfoLog(vertex)), fragmentLog: text(gl.getShaderInfoLog(fragment)), vertexSource: text(gl.getShaderSource(vertex)), fragmentSource: text(gl.getShaderSource(fragment)) }); }'), upstream: 'debug' }),
    expr('clear_on_shader_error', '', 'Unit', '{ self.debug.onShaderError = null; }'),
  ]);
}

export const restorableGeometries = ['Box', 'Capsule', 'Circle', 'Cone', 'Cylinder', 'Dodecahedron', 'Extrude', 'Icosahedron', 'Lathe', 'Octahedron',
  'Plane', 'Polyhedron', 'Ring', 'Shape', 'Sphere', 'Tetrahedron', 'Torus', 'TorusKnot', 'Tube'];
