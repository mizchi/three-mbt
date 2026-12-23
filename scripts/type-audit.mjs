import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import * as THREE from 'three';
import { bindings } from '../bindings/api.mjs';
import { parseDeclarations, parseModuleExports, bindingCoverage, inheritConstructors, reachableTypes, inheritedBinding, runtimeExports, addonImports, moduleCoverage } from './type-audit-lib.mjs';
import { foreignFiles, served, exclusions, excludedModules, excludedExports, servedExports } from './type-audit-scope.mjs';

const root = resolve('node_modules/@types/three');
function files(dir) {
  return readdirSync(dir, {withFileTypes: true}).flatMap(d =>
    d.isDirectory() ? files(resolve(dir, d.name)) : [resolve(dir, d.name)]);
}
// Runtime modules and declared modules: some exist on one side only.
function moduleList(runtime, runtimeSuffix, types, typesSuffix) {
  const paths = new Set([[runtime, runtimeSuffix], [types, typesSuffix]].flatMap(([dir, suffix]) =>
    files(resolve(dir)).filter(f => f.endsWith(suffix)).map(f => relative(resolve(dir), f).slice(0, -suffix.length))));
  return [...paths].sort().map(path => ({path, exports: existsSync(`${runtime}/${path}${runtimeSuffix}`) ? runtimeExports(readFileSync(`${runtime}/${path}${runtimeSuffix}`, 'utf8')) : []}));
}
const coverage = bindingCoverage(bindings);
// Handwritten typed wrappers; generated forwarding is discovered automatically.
const wrappers={
 SkeletonUtils:{clone:['clone_skinned']},
 RectAreaLightUniformsLib:{'static init':['init_area_lights']},
 SceneUtils:{reduceVertices:['reduce_vertices']},
 Object3D:{parent:['parent'],getObjectByName:['get_object_by_name'],clone:['clone']},
 Euler:{constructor:['Euler'],order:['order'],set:['set'],reorder:['reorder'],setFromVector3:['set_from_vector3']},
 Quaternion:{constructor:['Quaternion','from_xyzw']},
 Scene:{background:['background','set_background','background_texture']},
 GLTFLoader:{loadAsync:['load','load_async'],parse:['parse_glb','parse_gltf'],parseAsync:['parse_glb','parse_gltf'],setMeshoptDecoder:['enable_meshopt']},
 WebGLRenderer:{constructor:['WebGLRenderer','with_canvas'],setSize:['set_size'],compileAsync:['compile_async'],readRenderTargetPixelsAsync:['read_render_target_pixels_async'],outputColorSpace:['set_output_color_space']},
 ShaderMaterial:{constructor:['ShaderMaterial']},
 Texture:{colorSpace:['color_space','set_color_space']},
 DataTexture:{constructor:['from_rgba']},
 HDRLoader:{loadAsync:['load'],createDataTexture:['parse']},EXRLoader:{loadAsync:['load'],createDataTexture:['parse']},
 TextureLoader:{loadAsync:['load']},KTX2Loader:{loadAsync:['load']},CubeTextureLoader:{loadAsync:['load']},
 GLTFExporter:{parseAsync:['export_glb','export_gltf']},PMREMGenerator:{fromScene:['from_scene']},
};
for(const [name,items] of Object.entries(wrappers)) { const entry=coverage.get(name)??new Map();coverage.set(name,entry);for(const [key,bindings] of Object.entries(items))entry.set(key,{kind:'mapped',bindings}); }

for (const [upstream, facade] of [['Curve', 'Curve3'], ['CurvePath', 'CurvePath3'], ['WebGLInfo', 'RendererInfo'], ['WebGLCapabilities', 'RendererCapabilities'], ['RenderTarget', 'WebGLRenderTarget']]) {
  if (coverage.has(facade)) coverage.set(upstream, coverage.get(facade));
}
// Another typed entry point serves these members. Stale names must not count as coverage.
const publicAPI = readFileSync('src/pkg.generated.mbti', 'utf8');
for (const [name, items] of Object.entries(served)) {
  const entry = coverage.get(name) ?? new Map();
  coverage.set(name, entry);
  for (const [key, bindings] of Object.entries(items)) {
    if (entry.has(key)) throw Error(`${name}.${key} already has a binding; remove it from type-audit-scope.mjs`);
    for (const binding of bindings) {
      const qualified = binding.includes('::') ? binding : `${name}::${binding}`;
      if (!publicAPI.includes(` ${qualified}(`)) throw Error(`${name}.${key} names an unknown binding: ${qualified}`);
    }
    entry.set(key, {kind: 'mapped', bindings});
  }
}
const reachable = reachableTypes(publicAPI);
const usedExclusions = new Set();
const imports = addonImports(files(resolve('js')).filter(f => f.endsWith('.js')).map(file => readFileSync(file, 'utf8')));
const addonNames = new Set([...imports.values()].flatMap(names => [...names]));
// Add-on class → its facade. Water.js and Water2.js export the same class name.
const addonTypes = new Map(bindings.filter(b => b.addon?.className && !b.addon.namespace).map(b => [`examples/jsm/${b.addon.file}.d.ts#${b.addon.className}`, b.type]));
const addonFiles = new Set([...addonTypes.keys()].map(key => key.split('#')[0]));
const addonModules = moduleList('node_modules/three/examples/jsm', '.js', `${root}/examples/jsm`, '.d.ts');
const sources = files(root).filter(f => f.endsWith('.d.ts')).map(file => ({file: relative(root, file), text: readFileSync(file, 'utf8')}));
const all = inheritConstructors(sources.flatMap(({file, text}) => parseDeclarations(text, file)));
const otherExports = sources.flatMap(({file, text}) => parseModuleExports(text, file));
const excluded = /^(Audio|AudioListener|AudioAnalyser|AudioContext|PositionalAudio|AudioLoader|WebXR)/;
const basesByName = new Map();
for (const {name, file, bases} of all) if (!foreignFiles.some(path => file.startsWith(path))) basesByName.set(name, [...(basesByName.get(name) ?? []), ...bases]);
const geometryUtilities = {
  deepCloneAttribute: 'deep_clone_attribute', mergeGeometries: 'merge_geometries',
  mergeAttributes: 'merge_attributes', interleaveAttributes: 'interleave_attributes',
  estimateBytesUsed: 'estimate_geometry_bytes', mergeVertices: 'merge_vertices',
  toTrianglesDrawMode: 'to_triangles_draw_mode', computeMorphedAttributes: 'compute_morphed_attributes',
  computeMikkTSpaceTangents: 'compute_mikktspace_tangents', mergeGroups: 'merge_groups',
  deinterleaveAttribute: 'deinterleave_attribute', deinterleaveGeometry: 'deinterleave_geometry',
  toCreasedNormals: 'to_creased_normals',
};
const claimed = new Map();
const claim = (path, name) => claimed.set(path, (claimed.get(path) ?? new Set()).add(name));
for (const name of Object.keys(geometryUtilities)) claim('utils/BufferGeometryUtils', name);
for (const [key, names] of Object.entries(servedExports)) {
  for (const name of names) if (!publicAPI.includes(` ${name}(`)) throw Error(`${key} names an unknown binding: ${name}`);
  claim(...key.split('#'));
}
for (const { addon } of bindings) if (addon?.file) claim(addon.file, addon.className);
const modules = moduleCoverage(addonModules, imports, claimed, excludedModules, excludedExports);
const excludedFiles = new Set(modules.filter(m => m.status === 'excluded').map(m => `examples/jsm/${m.path}.d.ts`));
const excludedNames = new Set(modules.flatMap(({path, exports = []}) => exports.map(({name}) => `examples/jsm/${path}.d.ts#${name}`)));
const classes = [], outside = [];
for (const declaration of all) {
  const runtime = THREE[declaration.name];
  const isCore = declaration.file.startsWith('src/') && (typeof runtime === 'function' || coverage.has(declaration.name));
  // A generated add-on names its file, so another class of that name is not it.
  const facade = addonTypes.get(`${declaration.file}#${declaration.name}`) ?? (addonFiles.has(declaration.file) ? null : declaration.name);
  const selectedAddon = declaration.file.startsWith('examples/') && facade && !excludedNames.has(`${declaration.file}#${declaration.name}`)
    && (addonNames.has(declaration.name) || coverage.has(facade));
  if ((!isCore && !selectedAddon) || excludedFiles.has(declaration.file) || excluded.test(declaration.name) || foreignFiles.some(path => declaration.file.startsWith(path))) {
    outside.push({name: declaration.name, file: declaration.file});
    continue;
  }
  // The ray intersection's structural Face facade is unrelated to ConvexHull.Face.
  const mapped = declaration.file === 'examples/jsm/math/ConvexHull.d.ts' && declaration.name === 'Face'
    ? coverage.get('HullFace') : coverage.get(selectedAddon ? facade : declaration.name);
  classes.push({...declaration, ...(selectedAddon && facade !== declaration.name && {facade}), bound: !!mapped, members: declaration.members.map(member => {
    // Math methods live on prototypes (unlike WebGLRenderer's instance methods).
    // Keep declarations removed from the runtime visible, without implementing them.
    let runtimePresent = null;
    if (declaration.file.startsWith('src/math/') && runtime && member.kind === 'method') {
      const owner = member.key.startsWith('static ') ? runtime : runtime.prototype;
      const key = member.name === '[Symbol.iterator]' ? Symbol.iterator : member.name;
      runtimePresent = typeof owner?.[key] === 'function';
    }
    const described = {...member, runtimePresent};
    if (runtimePresent === false) return {...described, status: 'unavailable', bindings: mapped?.get(member.key)?.bindings ?? []};
    if (mapped?.has(member.key)) return {...described, status: mapped.get(member.key).kind, bindings: mapped.get(member.key).bindings};
    const brand = exclusions.find(rule => rule.matches?.(member));
    const inherited = !brand && inheritedBinding(declaration.name, member.key, basesByName, coverage, reachable);
    if (inherited) return {...described, status: inherited.kind === 'mapped' ? 'inherited' : inherited.kind, bindings: inherited.bindings};
    const rule = brand ?? exclusions.find(rule => rule.members.get(declaration.name)?.includes(member.key));
    if (!rule) return {...described, status: 'missing', bindings: []};
    usedExclusions.add(`${declaration.name}.${member.key}`);
    return {...described, status: 'excluded', exclusion: rule.id, bindings: []};
  })});
}
for (const rule of exclusions) for (const [name, keys] of rule.members) for (const key of keys) {
  if (!usedExclusions.has(`${name}.${key}`)) throw Error(`Stale exclusion in type-audit-scope.mjs: ${name}.${key} (${rule.id})`);
}
classes.sort((a, b) => a.name.localeCompare(b.name));
const counts = {classes: classes.length, boundClasses: classes.filter(c => c.bound).length, mapped: 0, inherited: 0, partial: 0, missing: 0, excluded: 0, unavailable: 0};
const exclusionCounts = Object.fromEntries(exclusions.map(rule => [rule.id, 0]));
for (const c of classes) for (const m of c.members) {
  counts[m.status]++;
  if (m.exclusion) exclusionCounts[m.exclusion]++;
}
// MathUtils is a module namespace, not a ClassDeclaration in DefinitelyTyped.
const namespaces = [{name: 'MathUtils', members: otherExports.filter(e => e.file === 'src/math/MathUtils.d.ts' && ['function', 'value'].includes(e.kind) && e.name !== 'MathUtils').map(e => ({...e,
  status: coverage.get('MathUtils')?.get(`static ${e.name}`)?.kind ?? 'missing',
  bindings: coverage.get('MathUtils')?.get(`static ${e.name}`)?.bindings ?? [],
}))}];
namespaces.push({name: 'BufferGeometryUtils', members: otherExports
  .filter(e => e.file === 'examples/jsm/utils/BufferGeometryUtils.d.ts' && e.kind === 'function')
  .map(e => ({...e, status: geometryUtilities[e.name] ? 'mapped' : 'missing',
    bindings: geometryUtilities[e.name] ? [geometryUtilities[e.name]] : []}))});
for (const [name,dir] of [['SceneUtils','utils'],['SkeletonUtils','utils'],['WebGLTextureUtils','utils'],['NURBSUtils','curves']]) {
  namespaces.push({name, members: otherExports
    .filter(e=>e.file===`examples/jsm/${dir}/${name}.d.ts`&&e.kind==='function')
    .map(e=>({...e,status:coverage.get(name)?.get(e.name)?.kind??'missing',
      bindings:coverage.get(name)?.get(e.name)?.bindings??[]}))});
}
for (const {type, addon} of bindings) if (addon?.namespace) {
  namespaces.push({name: type, members: otherExports.filter(e => e.file === `examples/jsm/${addon.file}.d.ts` && ['function', 'value'].includes(e.kind))
    .map(e => ({...e, status: coverage.get(type)?.get(`static ${e.name}`)?.kind ?? 'missing', bindings: coverage.get(type)?.get(`static ${e.name}`)?.bindings ?? []}))});
}
const ruleCounts = rules => rules.map(({id, reason}) => ({id, reason, modules: modules.filter(m => m.exclusion === id).map(m => m.path),
  exports: modules.flatMap(m => (m.exports ?? []).filter(e => e.exclusion === id).map(e => `${m.path}#${e.name}`))}));
const addonCounts = {modules: modules.length, bound: modules.filter(m => m.status === 'bound').length, excluded: modules.filter(m => m.status === 'excluded').length,
  missing: modules.filter(m => m.status === 'missing').length, missingExports: modules.flatMap(m => m.exports ?? []).filter(e => e.status === 'missing').length};
const report = {
  versions: {three: JSON.parse(readFileSync('node_modules/three/package.json')).version, types: JSON.parse(readFileSync(root + '/package.json')).version},
  scope: 'Runtime-exported WebGL core classes, existing core facades and every examples/jsm module that a companion module imports; the remaining modules are listed with the reason. Excludes audio/XR, private/protected members and names with an underscore prefix or suffix. Includes merged local property interfaces. Same-named WebGPU, node-material and transpiler declarations are outside. Inherited methods are counted on their declaring class; inherited constructors are reported on concrete subclasses with their original source location.',
  caveat: 'Mapped means at least one typed facade/overload exists, not full signature compatibility or both getter and setter coverage; a qualified binding name means another type or an equivalent function serves the member. Inherited means a subclass redeclares a member that a base facade binds and an as_*() conversion reaches. Excluded means deliberately unbound, for the stated reason. Partial means an indirect reference was detected. Unavailable means a math method declared in the types is absent from the pinned runtime. Namespace counts are separate. Other functions, constants, interfaces and structural option objects are inventoried in otherExports, outside class-member counts.',
  counts, addons: {...addonCounts, exclusions: ruleCounts(excludedModules), exportExclusions: ruleCounts(excludedExports), missing: modules.filter(m => m.status === 'missing' || m.exports?.some(e => e.status === 'missing'))},
  exclusions: exclusions.map(({id, reason}) => ({id, reason, members: exclusionCounts[id]})), classes, namespaces, outside, otherExports,
  knownTypeDifferences: [
    {member: 'NURBSUtils.calcBSplineDerivatives / calcNURBSDerivatives', declared: 'derivative arrays', runtime: 'r185 appends an extra entry and sets homogeneous zero-derivative weights to 1', binding: 'returns orders 0..n and corrects higher homogeneous derivatives to zero before rational conversion'},
    {member: 'NURBSUtils.calcSurfacePoint / calcVolumePoint', declared: 'Vector3 return', runtime: 'void; writes to target', binding: 'validated facade returns the supplied Vector3 target'},
    {member: 'FBXLoader.parse', declared: 'ArrayBuffer | string', runtime: 'ArrayBuffer', binding: 'parse_ascii encodes text as UTF-8 before parsing'},
    {member: 'SkeletonUtils.retargetClip target', declared: 'Object3D | Skeleton', runtime: 'requires target.skeleton', binding: 'SkinnedMesh target; source can be SkinnedMesh or Skeleton'},
    {member: 'RetargetOptions', declared: 'preserveHipPosition', runtime: 'preserveBonePositions', binding: 'preserve_bone_positions controls the actual runtime flag'},
    {member: 'SceneUtils.createMeshesFromMultiMaterialMesh', declared: 'Group', runtime: 'returns the input Mesh for a single material; mutates geometry while merging groups', binding: 'always returns a new Group and preserves input geometry'},
    {member: 'SceneUtils.detach / attach', declared: 'exported functions', runtime: 'removed; Object3D.attach and removeFromParent replace them', binding: 'not exposed; use Object3D::attach / remove_from_parent'},
    {member: 'Ray.distanceToPlane', declared: 'number', runtime: 'number | null', binding: 'Double?'},
    {member: 'KeyframeTrack.values', declared: 'Float32Array', runtime: 'String and Boolean tracks also inherit KeyframeTrack', binding: 'number_values returns an Option; concrete string/boolean tracks expose typed values'},
    {member: 'BufferGeometryUtils.interleaveAttributes', declared: 'InterleavedBufferAttribute', runtime: 'InterleavedBufferAttribute[] | null', binding: 'FixedArray[InterleavedBufferAttribute]?'},
    {member: 'BufferGeometryUtils.deinterleaveAttribute', declared: '(BufferGeometry) => void', runtime: '(InterleavedBufferAttribute) => BufferAttribute', binding: '(InterleavedBufferAttribute) -> PackedBufferAttribute'},
    {member: 'BufferGeometryUtils.mergeAttributes / mergeGeometries', declared: 'non-null result', runtime: 'null for incompatible inputs', binding: 'optional result; empty input also returns None'},
    {member: 'SVGResult.xml', declared: 'XMLDocument', runtime: 'SVG root element', binding: 'xml_string serializes the element; DOM internals are not exposed'},
    {member: 'SelectionHelper pointer handlers and points', declared: 'public methods and properties', runtime: 'underscore-prefixed private members', binding: 'uses native event listeners; only public state and dispose are bound'},
    {member: 'TransformControls.minx', declared: 'minx', runtime: 'minX', binding: 'min_x / set_min_x'},
    {member: 'Flow.curveArray', declared: 'number[]', runtime: 'Curve[] with empty slots before updateCurve', binding: 'curve(index) returns Curve3?'},
    {member: 'MeshSurfaceSampler.sampleFace / binarySearch', declared: 'public methods', runtime: 'underscore-prefixed private methods', binding: 'public sample / sample_full only'},
    {member: 'MeshSurfaceSampler.setRandomGenerator', declared: 'absent', runtime: 'public callback setter', binding: 'set_random_generator(() -> Double)'},
    {member: 'Octree.getRayTriangles', declared: 'Triangle[]', runtime: 'void; appends to the supplied array', binding: 'ray_triangles returns the filled array'},
    {member: 'BatchedMesh.getGeometryRangeAt / getBoundingBoxAt / getBoundingSphereAt', declared: 'nullable results for invalid geometry IDs', runtime: 'range lookup throws on invalid/deleted IDs; bounds can retain deleted geometry', binding: 'validate through range lookup and return None for invalid/deleted IDs'},
    {member: 'CubeTexturePass.envMap', declared: 'CubeTexture property', runtime: 'named `tCube`', binding: 'texture / set_texture use tCube'},
    {member: 'SSAOPass.dipose', declared: 'dipose()', runtime: 'dispose()', binding: 'dispose through Pass'},
    {member: 'LineSegments2.resolution', declared: 'Vector2 property', runtime: 'absent; the renderer sets LineMaterial.resolution before each draw', binding: 'not exposed'},
    {member: 'OutlineEffect renderer members', declared: 'domElement, shadowMap, size, viewport and scissor methods', runtime: 'enabled, render, renderOutline and setSize; render reads an autoClear that is never set', binding: 'the runtime members, with autoClear set to true; use the renderer for the rest'},
    {member: 'TubePainter.stroke / updateGeometry', declared: 'stroke and updateGeometry methods', runtime: 'moveTo, lineTo, setSize, setColor and update', binding: 'move_to, line_to, set_size, set_color and update'},
    {member: 'MarchingCubes.begin / end / render / generateGeometry', declared: 'public methods', runtime: 'removed; update() fills the geometry', binding: 'update'},
    {member: 'Volume.map', declared: '(functionToMap: () => void, context)', runtime: 'the callback receives value, index and data and returns the new value', binding: 'map((Double, Int) -> Double)'},
    {member: 'VolumeSlice after Volume.extractSlice', declared: 'usable slice', runtime: 'r185 clears iLength, jLength and sliceAccess, so repaint() throws until the geometry is updated', binding: 'extract_slice repairs the slice'},
    {member: 'MD2Loader.parse', declared: 'BufferGeometry', runtime: 'undefined for a damaged file', binding: 'raises LoadError'},
  ],
};
// Directories with many excluded modules are shown once.
const summarize = paths => {
  const groups = Map.groupBy(paths, path => path.includes('/') && !path.includes('#') ? path.split('/')[0] + '/' : path);
  return [...groups].flatMap(([directory, items]) => items.length > 8 ? [`\`${directory}\` (${items.length})`] : items.map(item => `\`${item}\``)).join(', ');
};
const totals = c => ['mapped', 'inherited', 'partial', 'missing', 'excluded', 'unavailable'].map(status => c.members.filter(m => m.status === status).length);
const md = [
  '# Type definition audit', '', `three.js ${report.versions.three}; @types/three ${report.versions.types}.`, '', report.scope, '', report.caveat, '',
  `Classes with bindings: ${counts.boundClasses}/${counts.classes}. Member names: ${counts.mapped} mapped, ${counts.inherited} inherited, ${counts.partial} partial, ${counts.missing} missing, ${counts.excluded} excluded, ${counts.unavailable} unavailable.`, '',
  'Run `just audit-api` to regenerate; `just check` rejects stale reports. Signatures, source locations, excluded classes and other exported contracts: [type-audit.json](type-audit.json).', '',
  '## Known type/runtime differences', '',
  ...report.knownTypeDifferences.map(d => `- \`${d.member}\`: types declare ${d.declared}; runtime: ${d.runtime}. MoonBit: ${d.binding}.`), '',
  '## Excluded members', '', '| Reason | Members |', '| --- | ---: |', ...report.exclusions.map(rule => `| ${rule.reason} | ${rule.members} |`), '',
  '## Add-on modules', '',
  `${addonCounts.bound} of ${addonCounts.modules} \`examples/jsm\` modules have bindings, ${addonCounts.excluded} are excluded and ${addonCounts.missing} are missing. Exports of bound modules without a binding or a reason: ${addonCounts.missingExports}.`, '',
  '| Reason | Modules or exports |', '| --- | --- |',
  ...[...report.addons.exclusions, ...report.addons.exportExclusions].map(rule => `| ${rule.reason} | ${summarize([...rule.modules, ...rule.exports])} |`), '',
  '## Class coverage', '', '| Class | Mapped | Inherited | Partial | Missing | Excluded | Unavailable |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...classes.map(c => `| ${c.name} | ${totals(c).join(' | ')} |`), '',
  '## Namespace coverage', '', ...namespaces.flatMap(n => [
    `### ${n.name}`, '', `${n.members.filter(m => m.status === 'mapped').length}/${n.members.length} exported member names mapped.`, '',
    'Remaining: ' + (n.members.filter(m => m.status !== 'mapped').map(m => '\`' + m.name + '\`').join(', ') || 'none'), '',
  ]),
  '## Remaining class members', '', 'Members without a label are missing. Excluded and inherited members are listed in the JSON report, except those excluded for a specific class.', '',
  ...classes.map(c => [c, c.members.filter(m => ['partial', 'missing', 'unavailable'].includes(m.status) || m.status === 'excluded' && m.exclusion !== 'type-brand')])
    .filter(([, members]) => members.length).flatMap(([c, members]) => [`### ${c.name}`, '', members.map(m => '\`' + m.key + '\`'
      + (m.status === 'missing' ? '' : ` (${m.status === 'excluded' ? `excluded: ${m.exclusion}` : m.status})`) + (m.deprecated ? ' (deprecated)' : '')).join(', '), '']), '',
].join('\n');
mkdirSync('docs', {recursive: true});
for (const [file, text] of [['docs/type-audit.json', JSON.stringify(report, null, 2) + '\n'], ['docs/type-audit.md', md]]) {
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== text) throw Error(`Stale ${file}; run just audit-api`);
  } else writeFileSync(file, text);
}
console.log(JSON.stringify({...counts, addons: addonCounts}));
