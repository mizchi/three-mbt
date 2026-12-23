// User-facing three.js core members that had no typed facade. Internal render
// state, TypeScript brand flags and WebGPU-only members stay out of scope.
import { m, p, s, rw, expr, nullable, optional, upcast, node, cls } from './helpers.mjs';
export const snake = name => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z])([A-Z][a-z])/g, '$1_$2').toLowerCase();
export const call = (js, args = '', returns = 'Unit') => m(snake(js), args, returns, js);
const maybe = (name, type, js = name) => [nullable(name, '', type, `self.${js}`), optional(name, type, js)];
// `js` is reserved for plain method forwarding; expressions name their member through `upstream`.
export const fixed = (name, args, returns, js, expression) => ({
  ...(expression ? { ...expr(name, args, returns, expression), upstream: `static ${js}` } : m(name, args, returns, js)), static: true,
});
const fixedRW = (type, name, value, js) => [
  { ...fixed(name, '', value, js, `${type}.${js}`) },
  { ...fixed(`set_${name}`, `value : ${value}`, 'Unit', js, `{ ${type}.${js} = value; }`) },
];
// String unions use the enum's declaration order.
const choice = (name, type, js, values) => [
  { ...expr(name, '', type, `${JSON.stringify(values)}.indexOf(self.${js})`), upstream: js },
  expr(`set_${name}`, `value : ${type}`, 'Unit', `{ self.${js} = ${JSON.stringify(values)}[value]; }`),
];
export const documented = (doc, method) => ({ ...method, doc });

export const coreGaps = [
  cls('PolarGridHelper', '', [...node(), m('dispose')], { factory: {
    name: 'PolarGridHelper', js: 'polarGridHelper',
    args: 'radius : Double, sectors : Int, rings : Int, divisions : Int, color1 : Int, color2 : Int',
    defaults: { radius: '10', sectors: '16', rings: '8', divisions: '64', color1: '0x444444', color2: '0x888888' },
  } }),
  cls('FrustumArray', '', [
    ...rw('coordinate_system', 'CoordinateSystem', 'coordinateSystem'),
    documented('Reads each camera\'s projection and inverse world matrices; update them first.',
      call('setFromArrayCamera', 'camera : ArrayCamera', 'FrustumArray')),
    ...[['Object', 'object : Object3D'], ['Sprite', 'sprite : Sprite'], ['Sphere', 'sphere : Sphere'], ['Box', 'box : Box3']]
      .map(([name, args]) => call(`intersects${name}`, args, 'Bool')),
    call('containsPoint', 'point : Vector3', 'Bool'), m('copy', 'source : FrustumArray', 'FrustumArray'), m('clone', '', 'FrustumArray'),
  ]),
  cls('LoaderUtils', '', [
    fixed('extract_url_base', 'url : String', 'String', 'extractUrlBase'),
    fixed('resolve_url', 'url : String, path : String', 'String', 'resolveURL'),
  ], { factory: null }),
  cls('PropertyBinding', '', [
    fixed('sanitize_node_name', 'name : String', 'String', 'sanitizeNodeName'),
    { ...fixed('parse_track_name', 'name : String', 'TrackName', 'parseTrackName',
      '{ try { return PropertyBinding.parseTrackName(name); } catch { return null; } }'), nullable: true },
    { ...fixed('find_node', 'root : Object3D, name : String', 'Object3D', 'findNode'), nullable: true },
  ], { factory: null }),
  cls('TrackName', '', [
    p('property_name', 'String', 'propertyName'),
    ...['nodeName', 'objectName', 'objectIndex', 'propertyIndex'].map(js => nullable(snake(js), '', 'String', `self.${js}`)),
  ], { factory: null }),
  // Valid only during a sort callback; three.js pools these records across frames.
  cls('RenderItem', '', [
    p('id', 'Int'), p('object', 'Object3D'), p('geometry', 'BufferGeometry'), p('material', 'Material'),
    p('group_order', 'Double', 'groupOrder'), p('render_order', 'Double', 'renderOrder'), p('z', 'Double'),
    nullable('group', '', 'GeometryGroup', 'self.group'),
  ], { factory: null }),
];

export function extendCoreGaps(bindings) {
  const types = new Map(bindings.map(binding => [binding.type, binding]));
  const add = (type, methods) => {
    const names = new Set(types.get(type).methods.map(method => method.name));
    for (const method of methods) {
      if (names.has(method.name)) throw new Error(`Duplicate binding: ${type}::${method.name}`);
      names.add(method.name);
      types.get(type).methods.push(method);
    }
  };

  add('WebGLRenderer', [
    ...['autoClearColor', 'autoClearDepth', 'autoClearStencil', 'sortObjects'].flatMap(js => rw(snake(js), 'Bool', js)),
    p('coordinate_system', 'CoordinateSystem', 'coordinateSystem'),
    ...rw('transmission_resolution_scale', 'Double', 'transmissionResolutionScale'),
    ...rw('check_shader_errors', 'Bool', 'debug.checkShaderErrors'),
    p('shadows_enabled', 'Bool', 'shadowMap.enabled'), p('shadow_map_type', 'ShadowMapType', 'shadowMap.type'),
    ...rw('shadow_map_auto_update', 'Bool', 'shadowMap.autoUpdate'),
    documented('Requests one shadow-map pass when shadow_map_auto_update() is false.',
      expr('mark_shadow_map_needs_update', '', 'Unit', '{ self.shadowMap.needsUpdate = true; }')),
    call('getClearColor', 'target : Color', 'Color'), call('getClearAlpha', '', 'Double'), call('setClearAlpha', 'alpha : Double'),
    ...['clearColor', 'clearDepth', 'clearStencil', 'forceContextRestore'].map(js => call(js)),
    call('setDrawingBufferSize', 'width : Int, height : Int, pixel_ratio : Double'),
    call('getCurrentViewport', 'target : Vector4', 'Vector4'),
    ...['Opaque', 'Transparent'].flatMap(kind => [
      documented('A negative result draws the first item earlier. Applies only while sort_objects() is true.',
        call(`set${kind}Sort`, 'compare : (RenderItem, RenderItem) -> Double')),
      expr(`clear_${kind.toLowerCase()}_sort`, '', 'Unit', `self.set${kind}Sort(null)`),
    ]),
  ]);
  add('RendererCapabilities', [
    ...['logarithmicDepthBuffer', 'reversedDepthBuffer'].map(js => p(snake(js), 'Bool', js)),
    ...['maxVertexTextures', 'maxVertexUniforms', 'maxVaryings', 'maxFragmentUniforms', 'samples'].map(js => p(snake(js), 'Int', js)),
    call('getMaxPrecision', 'precision : String', 'String'),
    call('textureFormatReadable', 'format : TextureFormat', 'Bool'), call('textureTypeReadable', 'data_type : TextureDataType', 'Bool'),
  ]);

  add('Texture', [
    p('id', 'Int'), p('version', 'Int'), p('pmrem_version', 'Int', 'pmremVersion'),
    p('width', 'Int'), p('height', 'Int'), p('depth', 'Int'),
    ...rw('data_type', 'TextureDataType', 'type'), ...rw('premultiply_alpha', 'Bool', 'premultiplyAlpha'), ...rw('normalized', 'Bool'),
    ...maybe('internal_format', 'String', 'internalFormat'),
    p('is_render_target_texture', 'Bool', 'isRenderTargetTexture'), p('is_array_texture', 'Bool', 'isArrayTexture'),
    nullable('render_target', '', 'WebGLRenderTarget', 'self.renderTarget'),
    expr('mark_needs_pmrem_update', '', 'Unit', '{ self.needsPMREMUpdate = true; }'),
    documented('Runs after each upload to the GPU.', expr('set_on_update', 'callback : (Texture) -> Unit', 'Unit', '{ self.onUpdate = callback; }')),
    expr('clear_on_update', '', 'Unit', '{ self.onUpdate = null; }'),
    ...fixedRW('Texture', 'default_anisotropy', 'Int', 'DEFAULT_ANISOTROPY'),
  ]);
  add('DepthTexture', [
    ...rw('format', 'DepthTextureFormat'), ...rw('data_type', 'TextureDataType', 'type'),
    ...maybe('compare_function', 'TextureComparison', 'compareFunction'),
  ]);
  for (const type of ['Source', 'UniformsGroup']) add(type, [p('id', 'Int')]);

  add('WebGLRenderTarget', [
    p('depth', 'Int'), p('scissor', 'Vector4'), p('viewport', 'Vector4'), ...rw('scissor_test', 'Bool', 'scissorTest'),
    ...['resolveDepthBuffer', 'resolveStencilBuffer'].flatMap(js => rw(snake(js), 'Bool', js)),
    m('clone', '', 'WebGLRenderTarget'), m('copy', 'source : WebGLRenderTarget', 'WebGLRenderTarget'),
  ]);
  add('WebGLCubeRenderTarget', [m('clear', 'renderer : WebGLRenderer, color : Bool, depth : Bool, stencil : Bool')]);
  add('CubeCamera', [
    p('render_target', 'WebGLCubeRenderTarget', 'renderTarget'), ...rw('active_mipmap_level', 'Int', 'activeMipmapLevel'),
    ...maybe('coordinate_system', 'CoordinateSystem', 'coordinateSystem'), call('updateCoordinateSystem'),
  ]);

  add('InstancedMesh', [
    p('instance_matrix', 'InstancedBufferAttribute', 'instanceMatrix'), nullable('instance_color', '', 'InstancedBufferAttribute', 'self.instanceColor'),
    nullable('bounding_box', '', 'Box3', 'self.boundingBox'), nullable('bounding_sphere', '', 'Sphere', 'self.boundingSphere'),
    nullable('morph_texture', '', 'DataTexture', 'self.morphTexture'),
  ]);
  add('SkinnedMesh', choice('bind_mode', 'SkinBindMode', 'bindMode', ['attached', 'detached']));
  for (const type of ['Line', 'LineSegments']) add(type, rw('material', 'Material'));
  const morph = types.get('Mesh').methods.filter(({ name }) => name === 'update_morph_targets' || /^(set_)?morph_/.test(name));
  for (const type of ['Line', 'Points']) add(type, morph.map(method => ({ ...method })));
  add('Sprite', [p('geometry', 'BufferGeometry'), ...rw('material', 'SpriteMaterial')]);
  add('Scene', maybe('override_material', 'Material', 'overrideMaterial'));
  add('Object3D', [
    documented('Tests this object only, ignoring children, layers and hit order.',
      expr('raycast', 'raycaster : Raycaster', 'FixedArray[Intersection]', '{ const hits = []; self.raycast(raycaster, hits); return hits; }')),
    fixed('default_up', '', 'Vector3', 'DEFAULT_UP', 'Object3D.DEFAULT_UP'),
    ...fixedRW('Object3D', 'default_matrix_auto_update', 'Bool', 'DEFAULT_MATRIX_AUTO_UPDATE'),
    ...fixedRW('Object3D', 'default_matrix_world_auto_update', 'Bool', 'DEFAULT_MATRIX_WORLD_AUTO_UPDATE'),
  ]);
  add('Layers', [expr('set_mask', 'mask : UInt', 'Unit', '{ self.mask = mask | 0; }')]);
  for (const type of ['Fog', 'FogExp2']) add(type, [...rw('name', 'String'), m('clone', '', type)]);
  const precisions = ['highp', 'mediump', 'lowp'];
  add('Material', [
    { ...nullable('precision', '', 'ShaderPrecision', `{ const index = ${JSON.stringify(precisions)}.indexOf(self.precision); return index < 0 ? null : index; }`), upstream: 'precision' },
    { ...optional('precision', 'ShaderPrecision'), expression: `{ self.precision = value == null ? null : ${JSON.stringify(precisions)}[value]; }` },
  ]);
  add('RectAreaLight', [...rw('power', 'Double'), m('copy', 'source : RectAreaLight', 'RectAreaLight')]);
  add('LightShadow', [
    ...rw('map_type', 'TextureDataType', 'mapType'),
    documented('Allocated by the renderer on the first shadow pass.', nullable('map', '', 'WebGLRenderTarget', 'self.map')),
  ]);

  add('BoxHelper', [p('object', 'Object3D'), m('update'), call('setFromObject', 'object : Object3D', 'BoxHelper')]);
  add('CameraHelper', [p('camera', 'Camera'), m('update'),
    call('setColors', 'frustum : Color, cone : Color, up : Color, target : Color, cross : Color')]);
  add('AxesHelper', [call('setColors', 'x_axis : Color, y_axis : Color, z_axis : Color')]);
  add('ArrowHelper', [p('line', 'Line'), p('cone', 'Mesh')]);
  add('PlaneHelper', [...rw('plane', 'Plane'), ...rw('size', 'Double')]);
  add('Box3Helper', rw('box', 'Box3'));
  add('SkeletonHelper', [p('root', 'Object3D'), expr('bones', '', 'FixedArray[Bone]', 'self.bones.slice()')]);
  for (const light of ['DirectionalLight', 'SpotLight', 'PointLight', 'HemisphereLight']) add(`${light}Helper`, [
    p('light', light), nullable('color', '', 'Color', 'self.color'),
    // three.js follows the light's own color only when this is undefined.
    { ...optional('color', 'Color'), expression: light === 'HemisphereLight'
      // The constructor enables vertex colors only without an override color.
      ? '{ self.color = value ?? undefined; self.material.vertexColors = value == null; self.material.needsUpdate = true; if (value == null) self.material.color.set(0xffffff); self.update(); }'
      : '{ self.color = value ?? undefined; self.update(); }' },
  ]);

  const orders = ['XYX', 'YZY', 'ZXZ', 'XZX', 'YXY', 'ZYZ'];
  add('MathUtils', [
    fixed('deg2rad', '', 'Double', 'DEG2RAD', 'MathUtils.DEG2RAD'), fixed('rad2deg', '', 'Double', 'RAD2DEG', 'MathUtils.RAD2DEG'),
    fixed('set_quaternion_from_proper_euler', 'target : Quaternion, a : Double, b : Double, c : Double, order : ProperEulerOrder', 'Unit',
      'setQuaternionFromProperEuler', `MathUtils.setQuaternionFromProperEuler(target, a, b, c, ${JSON.stringify(orders)}[order])`),
    // The attribute supplies the component type used for scaling.
    ...['normalize', 'denormalize'].map(js => fixed(js, 'value : Double, attribute : BufferAttribute', 'Double', js, `MathUtils.${js}(value, attribute.array)`)),
  ]);
  add('AnimationUtils', [
    fixed('get_keyframe_order', 'times : FixedArray[Double]', 'FixedArray[Int]', 'getKeyframeOrder'),
    fixed('sorted_array', 'values : FixedArray[Double], stride : Int, order : FixedArray[Int]', 'FixedArray[Double]', 'sortedArray'),
  ]);
  const morphClips = (name, first, returns, js, args) => fixed(name, `${first}targets : FixedArray[String], fps : Double, no_loop : Bool`, returns, js,
    `AnimationClip.${js}(${args}targets.map(name => ({ name })), fps, no_loop)`);
  add('AnimationClip', [
    { ...fixed('find_by_name', 'clips : FixedArray[AnimationClip], name : String', 'AnimationClip', 'findByName'), nullable: true },
    morphClips('from_morph_targets', 'name : String, ', 'AnimationClip', 'CreateFromMorphTargetSequence', 'name, '),
    morphClips('clips_from_morph_targets', '', 'FixedArray[AnimationClip]', 'CreateClipsFromMorphTargetSequences', ''),
  ]);
  for (const type of ['Box3', 'Sphere']) add(type, [
    { name: 'from_json', args: 'json : Json', returns: type, expression: 'self.fromJSON(JSON.parse(json))', throws: 'SerializationError', jsonArgs: ['json'], upstream: 'fromJSON' },
    { name: 'from_json_string', args: 'text : String', returns: type, expression: 'self.fromJSON(JSON.parse(text))', throws: 'SerializationError', upstream: 'fromJSON' },
  ]);
  for (const type of ['Curve2', 'Curve3']) add(type, [p('kind', 'String', 'type')]);
  add('CatmullRomCurve3', choice('curve_type', 'CatmullRomType', 'curveType', ['centripetal', 'chordal', 'catmullrom']));
  add('SceneUtils', ['Objects', 'VisibleObjects', 'Ancestors'].map(kind => ({
    ...call(`list${kind}`, 'object : Object3D', 'FixedArray[Object3D]'),
    upstream: { Objects: 'traverseGenerator', VisibleObjects: 'traverseVisibleGenerator', Ancestors: 'traverseAncestorsGenerator' }[kind],
  })));

  add('EffectComposer', [
    p('renderer', 'WebGLRenderer'), p('render_target1', 'WebGLRenderTarget', 'renderTarget1'), p('render_target2', 'WebGLRenderTarget', 'renderTarget2'),
    p('copy_pass', 'ShaderPass', 'copyPass'), p('timer', 'Timer'), call('swapBuffers'), call('isLastEnabledPass', 'index : Int', 'Bool'),
    documented('Recreates both buffers from the renderer\'s current size and pixel ratio.', m('reset')),
    documented('Takes ownership of target and uses it as the first buffer.', m('reset_with_target', 'target : WebGLRenderTarget', 'Unit', 'reset')),
  ]);
  add('RenderPass', [
    ...rw('scene', 'Scene'), ...rw('camera', 'Camera'), ...rw('clear', 'Bool'),
    ...maybe('override_material', 'Material', 'overrideMaterial'), ...maybe('clear_color', 'Color', 'clearColor'), ...maybe('clear_alpha', 'Double', 'clearAlpha'),
  ]);
  add('OutlinePass', [
    p('resolution', 'Vector2'), ...rw('render_scene', 'Scene', 'renderScene'), ...rw('render_camera', 'Camera', 'renderCamera'),
    ...rw('use_pattern_texture', 'Bool', 'usePatternTexture'), ...maybe('pattern_texture', 'Texture', 'patternTexture'),
    p('down_sample_ratio', 'Double', 'downSampleRatio'),
    documented('Takes effect at the next set_size().', s('down_sample_ratio', 'Double', 'downSampleRatio')),
  ]);
  add('UnrealBloomPass', [p('resolution', 'Vector2'), p('clear_color', 'Color', 'clearColor')]);
  add('GTAOPass', [...rw('scene', 'Scene'), ...rw('camera', 'Camera')]);
  add('BokehPass', [...rw('scene', 'Scene'), ...rw('camera', 'PerspectiveCamera')]);

  add('OrbitControls', [p('target0', 'Vector3'), p('position0', 'Vector3'), p('zoom0', 'Double')]);
  add('TransformControls', [...rw('camera', 'Camera'), nullable('axis', '', 'String', 'self.axis')]);
  add('Timer', [
    documented('Uses the Page Visibility API to avoid large deltas after the page was hidden. Requires a browser document.',
      expr('connect', '', 'Unit', 'self.connect(document)')),
    m('disconnect'),
  ]);
  add('EXRLoader', [
    ...['output_format', 'part'].map((name, i) => p(name, ['TextureFormat', 'Int'][i], ['outputFormat', 'part'][i])),
    call('setOutputFormat', 'format : TextureFormat', 'EXRLoader'), call('setPart', 'part : Int', 'EXRLoader'),
  ]);
  add('KTX2Loader', [p('transcoder_path', 'String', 'transcoderPath'), call('setWorkerLimit', 'limit : Int', 'KTX2Loader')]);
}
