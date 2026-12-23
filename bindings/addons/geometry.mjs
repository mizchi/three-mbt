// Geometries, fat line segments, knot curves, color tables and the function
// modules of examples/jsm/{utils,math,animation}.
import { m, p, expr, upcast, node, geometry, cls } from '../helpers.mjs';
import { call } from '../core_gaps.mjs';
import { group, props, documented, upstream } from './support.mjs';

const { addon, functions, fn } = group('addon-geometry');
const from = (file, ...names) => [[`three/addons/${file}.js`, names]];

const geometries = [
  addon('geometries/BoxLineGeometry', 'BoxLineGeometry',
    'width? : Double = 1, height? : Double = 1, depth? : Double = 1, width_segments? : Int = 1, height_segments? : Int = 1, depth_segments? : Int = 1', geometry()),
  addon('geometries/TeapotGeometry', 'TeapotGeometry',
    'size? : Double = 50, segments? : Int = 10, bottom? : Bool = true, lid? : Bool = true, body? : Bool = true, fit_lid? : Bool = true, blinn? : Bool = true', geometry()),
  functions('geometries/ParametricFunctions', 'ParametricFunctions', ['klein', 'plane', 'mobius', 'mobius3d'].map(name =>
    fn(name, 'u : Double, v : Double, target : Vector3', 'Unit')), { imports: from('geometries/ParametricFunctions', 'klein', 'plane', 'mobius', 'mobius3d') }),
];

const segments = type => [...node(), upcast('mesh', 'Mesh'), ...props('LineSegmentsGeometry', 'geometry'), ...props('LineMaterial', 'material'), call('computeLineDistances', '', type)];
const lines = [
  addon('lines/LineSegmentsGeometry', 'LineSegmentsGeometry', '', [
    ...geometry(), upcast('instanced_buffer_geometry', 'InstancedBufferGeometry'),
    documented('Six numbers per segment: the start and the end point.', call('setPositions', 'positions : FixedArray[Double]', 'LineSegmentsGeometry')),
    documented('Six numbers per segment: the start and the end color.', call('setColors', 'colors : FixedArray[Double]', 'LineSegmentsGeometry')),
    call('fromWireframeGeometry', 'geometry : WireframeGeometry', 'LineSegmentsGeometry'), call('fromEdgesGeometry', 'geometry : EdgesGeometry', 'LineSegmentsGeometry'),
    call('fromMesh', 'mesh : Mesh', 'LineSegmentsGeometry'), call('fromLineSegments', 'lines : LineSegments', 'LineSegmentsGeometry'),
  ]),
  addon('lines/WireframeGeometry2', 'WireframeGeometry2', 'geometry : BufferGeometry', [...geometry(), upcast('line_segments_geometry', 'LineSegmentsGeometry')]),
  ...['LineSegments2', 'Wireframe'].map(type => addon(`lines/${type}`, type, 'geometry : LineSegmentsGeometry, material : LineMaterial', segments(type))),
];

const curves = [
  ...['GrannyKnot', 'KnotCurve', 'HelixCurve'].map(type => addon('curves/CurveExtras', type, '', [upcast('curve3', 'Curve3')])),
  ...Object.entries({
    HeartCurve: 5, VivianiCurve: 70, TrefoilKnot: 10, TorusKnot: 10, CinquefoilKnot: 10, TrefoilPolynomialKnot: 10, FigureEightPolynomialKnot: 1,
    DecoratedTorusKnot4a: 40, DecoratedTorusKnot4b: 40, DecoratedTorusKnot5a: 40, DecoratedTorusKnot5c: 40,
  }).map(([type, scale]) => addon('curves/CurveExtras', type, `scale? : Double = ${scale}`, [upcast('curve3', 'Curve3'), ...props('Double', 'scale')])),
];

const colors = [
  addon('math/Lut', 'Lut', 'color_map? : String = "rainbow", count? : Int = 32', [
    expr('colors', '', 'FixedArray[Color]', 'self.lut.slice()'), upstream('n', p('count', 'Int', 'n')),
    ...['Min', 'Max'].flatMap(bound => [p(bound.toLowerCase(), 'Double', `${bound.toLowerCase()}V`), call(`set${bound}`, 'value : Double', 'Lut')]),
    documented('Clamps the value to the range. The color belongs to the table: clone it before changing it.', call('getColor', 'value : Double', 'Color')),
    documented('rainbow, cooltowarm, blackbody, grayscale or a name given to add_color_map(). Unknown names select rainbow.',
      upstream(['setColorMap', 'map'], expr('set_color_map', 'name : String, count? : Int = 32', 'Lut', 'self.setColorMap(name, count)'))),
    { ...documented('Registers a map for every Lut. Positions ascend from 0 to 1, with one RGB integer each.', expr('add_color_map', 'name : String, positions : FixedArray[Double], colors : FixedArray[Int]', 'Lut',
      "{ if (positions.length < 2 || positions.length !== colors.length) throw new RangeError('A color map needs at least two positions and one color each'); return self.addColorMap(name, positions.map((position, index) => [position, colors[index]])); }")),
      throws: 'ModelingError', upstream: 'addColorMap' },
    m('copy', 'source : Lut', 'Lut'), m('set', 'source : Lut', 'Lut'), call('createCanvas', '', 'Canvas'), call('updateCanvas', 'canvas : Canvas', 'Canvas'),
  ], { build: 'new Lut(color_map, count)' }),
  cls('ColorHSV', '', ['h', 's', 'v'].map(name => p(name, 'Double')), { factory: null }),
  functions('math/ColorConverter', 'ColorConverter', [
    fn('setHSV', 'color : Color, h : Double, s : Double, v : Double', 'Color', 'ColorConverter.setHSV(color, h, s, v)'),
    fn('getHSV', 'color : Color', 'ColorHSV', 'ColorConverter.getHSV(color, {})'),
  ], { imports: from('math/ColorConverter', 'ColorConverter'), namespace: false }),
  // Wide-gamut spaces are absent from ColorManagement until they are defined.
  functions('math/ColorSpaces', 'ColorSpaces', [
    fn('register', 'space : WideColorSpace', 'Unit', 'defineColorSpace(space)', { doc: 'Registers the space with ColorManagement. The other functions do it on demand.' }),
    fn('setOutputColorSpace', 'renderer : WebGLRenderer, space : WideColorSpace', 'Unit', '{ renderer.outputColorSpace = defineColorSpace(space); }', { doc: 'Use DisplayP3 for a wide-gamut canvas.' }),
    fn('setTextureColorSpace', 'texture : Texture, space : WideColorSpace', 'Unit', '{ texture.colorSpace = defineColorSpace(space); texture.needsUpdate = true; }'),
    fn('setWorkingColorSpace', 'space : WideColorSpace', 'Unit', '{ ColorManagement.workingColorSpace = defineColorSpace(space); }', { doc: 'Set a linear space before creating colors: existing ones are not converted.', imports: [['three', ['ColorManagement']]] }),
    fn('resetWorkingColorSpace', '', 'Unit', '{ ColorManagement.workingColorSpace = LinearSRGBColorSpace; }', { imports: [['three', ['ColorManagement', 'LinearSRGBColorSpace']]] }),
    fn('setRGB', 'color : Color, r : Double, g : Double, b : Double, space : WideColorSpace', 'Color', 'color.setRGB(r, g, b, defineColorSpace(space))'),
    fn('getRGB', 'color : Color, target : Color, space : WideColorSpace', 'Color', '{ const { r, g, b } = color.getRGB({}, defineColorSpace(space)); target.r = r; target.g = g; target.b = b; return target; }',
      { doc: 'Writes the components in the given space to the target.' }),
  ].map(method => ({ ...method, upstream: [] })), { imports: [['./addon-support.js', ['defineColorSpace']]], namespace: false }),
  functions('utils/ColorUtils', 'ColorUtils', [fn('setKelvin', 'color : Color, kelvin : Double', 'Color', undefined, { doc: 'Color temperature, clamped to 1000–40000 K.' })], { imports: from('utils/ColorUtils', 'setKelvin') }),
];

const corners = Array.from({ length: 8 }, (_, index) => `v${index}`);
const hilbert = (name, js, count) => ({ ...fn(js, `center? : Vector3, size? : Double = 10, iterations? : Int = 1, ${corners.slice(0, count).map((corner, index) => `${corner}? : Int = ${index}`).join(', ')}`, 'FixedArray[Vector3]',
  `${js}(center, size, iterations, ${corners.slice(0, count).join(', ')})`), name });
const utilities = [
  functions('utils/CameraUtils', 'CameraUtils', [
    fn('frameCorners', 'camera : PerspectiveCamera, bottom_left : Vector3, bottom_right : Vector3, top_left : Vector3, estimate_view_frustum? : Bool = false', 'Unit', undefined,
      { doc: 'Fits an off-axis projection to a planar rectangle, as for a portal or a tracked display.' }),
  ], { imports: from('utils/CameraUtils', 'frameCorners') }),
  functions('utils/GeometryUtils', 'GeometryUtils', [
    hilbert('hilbert2d', 'hilbert2D', 4), hilbert('hilbert3d', 'hilbert3D', 8),
    fn('gosper', 'size? : Double = 1', 'FixedArray[Double]', undefined, { doc: 'Flat x, y, z coordinates.' }),
  ], { imports: from('utils/GeometryUtils', 'hilbert2D', 'hilbert3D', 'gosper') }),
  functions('utils/SortUtils', 'SortUtils', [
    { ...fn('radixSort', 'items : FixedArray[BatchedDrawItem], key : (BatchedDrawItem) -> Double, reversed? : Bool = false', 'Unit', 'radixSort(items, { get: item => key(item) >>> 0, reversed })',
      { doc: 'Sorts BatchedMesh draw items in place. The key must be an integer from 0 to 4294967295.' }), name: 'radix_sort' },
  ], { imports: from('utils/SortUtils', 'radixSort') }),
  functions('animation/AnimationClipCreator', 'AnimationClipCreator', [
    ...['Rotation', 'ScaleAxis'].map(kind => fn(`Create${kind}Animation`, 'period : Double, axis? : String = "x"', 'AnimationClip', `AnimationClipCreator.Create${kind}Animation(period, axis)`)),
    ...[['Shake', 'scale : Vector3', 'scale'], ['Pulsation', 'scale : Double', 'scale']].map(([kind, args, names]) => fn(`Create${kind}Animation`, `duration : Double, ${args}`, 'AnimationClip', `AnimationClipCreator.Create${kind}Animation(duration, ${names})`)),
    fn('CreateVisibilityAnimation', 'duration : Double', 'AnimationClip', 'AnimationClipCreator.CreateVisibilityAnimation(duration)'),
    fn('CreateMaterialColorAnimation', 'duration : Double, colors : FixedArray[Color]', 'AnimationClip', 'AnimationClipCreator.CreateMaterialColorAnimation(duration, colors)'),
  ], { imports: from('animation/AnimationClipCreator', 'AnimationClipCreator'), namespace: false }),
  functions('textures/FlakesTexture', 'FlakesTexture', [
    { ...fn('canvas', 'width? : Int = 512, height? : Int = 512', 'Canvas', 'new FlakesTexture(width, height)', { doc: 'A normal map of random flakes for car paint. Wrap it in a CanvasTexture.' }), upstream: 'constructor' },
  ], { imports: from('textures/FlakesTexture', 'FlakesTexture'), namespace: false }),
  functions('capabilities/WebGL', 'WebGL', [
    fn('isWebGL2Available', '', 'Bool', 'WebGL.isWebGL2Available()'),
    fn('isColorSpaceAvailable', 'display_p3 : Bool', 'Bool', "WebGL.isColorSpaceAvailable(display_p3 ? 'display-p3' : 'srgb')", { doc: 'Whether a canvas can output the space.' }),
    fn('getWebGL2ErrorMessage', '', 'HtmlElement', 'WebGL.getWebGL2ErrorMessage()'),
  ], { imports: from('capabilities/WebGL', 'default as WebGL'), namespace: false }),
];

export const addonGeometry = [...geometries, ...lines, ...curves, ...colors, ...utilities];
export const extendLines = add => {
  add('LineGeometry', [upcast('line_segments_geometry', 'LineSegmentsGeometry')]);
  add('Line2', [upcast('line_segments2', 'LineSegments2')]);
};
