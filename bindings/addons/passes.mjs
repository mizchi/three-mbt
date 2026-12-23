// Post-processing passes, stereo and stylized effects, and the shader library
// of examples/jsm/shaders. Members follow the runtime: render targets and
// full-screen quads that the types still list are private since r180.
import { m, p, s, expr, nullable, optional, upcast } from '../helpers.mjs';
import { call, snake } from '../core_gaps.mjs';
import { group, props, readonly, maybe, uniform, liveUniform, documented, upstream } from './support.mjs';

const { addon } = group('addon-passes');
const pass = (type, args, methods, options) => addon(`postprocessing/${options?.file ?? type}`, type, args, [upcast('pass', 'Pass'), ...methods], options);
const view = [...props('Scene', 'scene'), ...props('Camera', 'camera')];
const uniforms = p('uniforms', 'Uniforms');
const shaderPass = [upcast('shader_pass', 'ShaderPass')];
// Plain numbers, although the types also accept Color instances and CSS strings.
const clearing = [...props('Int', 'clearColor'), ...props('Double', 'clearAlpha')];
const params = (type, names) => names.trim().split(/\s+/).flatMap(js => [
  upstream('params', p(snake(js), type, `params.${js}`)), upstream('params', s(snake(js), type, `params.${js}`)),
]);

const passes = [
  pass('AfterimagePass', 'damp? : Double = 0.96', [...props('Double', 'damp'), uniforms]),
  pass('BloomPass', 'strength? : Double = 1, kernel_size? : Int = 25, sigma? : Double = 4', uniform('Double', 'strength', 'combineUniforms'),
    { factory: { doc: 'Adds bloom to the composer buffer without a threshold. See UnrealBloomPass for a thresholded one.' } }),
  pass('ClearPass', 'color? : Int = 0x000000, alpha? : Double = 0', clearing),
  pass('CubeTexturePass', 'camera : PerspectiveCamera, texture : CubeTexture, opacity? : Double = 1', [
    ...props('PerspectiveCamera', 'camera'), upstream('envMap', p('texture', 'CubeTexture', 'tCube')), upstream('envMap', s('texture', 'CubeTexture', 'tCube')), ...props('Double', 'opacity'),
  ]),
  pass('DotScreenPass', 'center? : Vector2, angle? : Double = 1.57, scale? : Double = 1', [uniforms, ...uniform('Double', 'angle scale'), ...liveUniform('Vector2', 'center')],
    { build: 'new DotScreenPass(center, angle, scale)' }),
  pass('FXAAPass', '', shaderPass),
  pass('FilmPass', 'intensity? : Double = 0.5, grayscale? : Bool = false', [uniforms, ...uniform('Double', 'intensity'), ...uniform('Bool', 'grayscale')]),
  pass('GlitchPass', 'size? : Int = 64', [uniforms, ...props('Bool', 'goWild')]),
  pass('HalftonePass', 'shape? : HalftoneShape = DotShape, radius? : Double = 4, rotate_r? : Double = 0.2617993877991494, rotate_g? : Double = 0.5235987755982988, rotate_b? : Double = 0.7853981633974483, scatter? : Double = 0, blending? : Double = 1, blending_mode? : HalftoneBlending = HalftoneLinear, greyscale? : Bool = false, disable? : Bool = false', [
    uniforms, ...uniform('HalftoneShape', 'shape'), ...uniform('HalftoneBlending', 'blendingMode'), ...uniform('Double', 'radius rotateR rotateG rotateB scatter blending'), ...uniform('Bool', 'greyscale disable'),
  ], { build: 'new HalftonePass({ shape, radius, rotateR: rotate_r, rotateG: rotate_g, rotateB: rotate_b, scatter, blending, blendingMode: blending_mode, greyscale, disable })' }),
  pass('LUTPass', 'lut? : Data3DTexture, intensity? : Double = 1', [...shaderPass, ...maybe('Data3DTexture', 'lut'), ...props('Double', 'intensity')],
    { build: 'new LUTPass({ lut, intensity })', factory: { doc: 'Color grading with a lookup table from LUTCubeLoader, LUT3dlLoader or LUTImageLoader.' } }),
  pass('MaskPass', 'scene : Scene, camera : Camera', [...view, ...props('Bool', 'inverse')],
    { factory: { doc: 'Later passes draw only where the scene covers the screen. The composer needs a render target with a stencil buffer.' } }),
  pass('ClearMaskPass', '', [], { file: 'MaskPass' }),
  pass('RenderPixelatedPass', 'pixel_size : Int, scene : Scene, camera : Camera, normal_edge_strength? : Double = 0.3, depth_edge_strength? : Double = 0.4', [
    ...view, p('pixel_size', 'Int', 'pixelSize'), call('setPixelSize', 'pixel_size : Int'), ...props('Double', 'normalEdgeStrength depthEdgeStrength'),
  ], { build: 'Object.assign(new RenderPixelatedPass(pixel_size, scene, camera), { normalEdgeStrength: normal_edge_strength, depthEdgeStrength: depth_edge_strength })' }),
  pass('RenderTransitionPass', 'scene_a : Scene, camera_a : Camera, scene_b : Scene, camera_b : Camera', [
    ...props('Scene', 'sceneA sceneB'), ...props('Camera', 'cameraA cameraB'), p('material', 'ShaderMaterial'),
    documented('0 shows scene B and 1 shows scene A.', call('setTransition', 'value : Double')), documented('Selects a texture-driven transition instead of a cross-fade.', call('useTexture', 'enabled : Bool')),
    call('setTexture', 'texture : Texture'), call('setTextureThreshold', 'value : Double'),
  ]),
  pass('SAOPass', 'scene : Scene, camera : Camera, resolution? : Vector2', [
    ...view, p('resolution', 'Vector2'), ...params('SAOOutput', 'output'), ...params('Double', 'saoBias saoIntensity saoScale saoKernelRadius saoMinResolution saoBlurRadius saoBlurStdDev saoBlurDepthCutoff'), ...params('Bool', 'saoBlur'),
  ], { build: 'new SAOPass(scene, camera, resolution)' }),
  ...['SSAARenderPass', 'TAARenderPass'].map(type => pass(type, 'scene : Scene, camera : Camera, clear_color? : Int = 0x000000, clear_alpha? : Double = 0', [
    ...(type === 'TAARenderPass' ? [upcast('ssaa_render_pass', 'SSAARenderPass'), ...['', 'set_'].map(prefix => documented('Accumulates frames while nothing moves. Clear it to restart.', props('Bool', 'accumulate')[prefix ? 1 : 0])),
      documented('Accumulated frames; set it to -1 to start over.', props('Int', 'accumulateIndex')[0]), props('Int', 'accumulateIndex')[1]] : []),
    ...view, documented('2^n samples per frame, n from 0 to 5.', props('Int', 'sampleLevel')[0]), props('Int', 'sampleLevel')[1], ...props('Bool', 'unbiased stencilBuffer'), ...clearing,
  ])),
  pass('SSAOPass', 'scene : Scene, camera : Camera, width? : Int = 512, height? : Int = 512, kernel_size? : Int = 32', [
    ...view, ...readonly('Int', 'width height'), ...props('Double', 'kernelRadius minDistance maxDistance'), ...props('SSAOOutput', 'output'),
  ]),
  pass('SSRPass', 'renderer : WebGLRenderer, scene : Scene, camera : Camera, width? : Int = 512, height? : Int = 512, selects? : FixedArray[Mesh], bouncing? : Bool = false, ground_reflector? : ReflectorForSSRPass', [
    ...view, ...readonly('Int', 'width height'), p('renderer', 'WebGLRenderer'), ...maybe('ReflectorForSSRPass', 'groundReflector'),
    documented('The reflective meshes; None reflects on every mesh.', nullable('selects', '', 'FixedArray[Mesh]', 'self.selects ? self.selects.slice() : null')), optional('selects', 'FixedArray[Mesh]'),
    ...props('Double', 'opacity maxDistance thickness resolutionScale'), ...props('Bool', 'bouncing blur distanceAttenuation fresnel infiniteThick'), ...readonly('Bool', 'selective'), ...props('SSROutput', 'output'),
  ], { build: 'new SSRPass({ renderer, scene, camera, width, height, selects, bouncing, groundReflector: ground_reflector })' }),
  pass('SavePass', 'target? : WebGLRenderTarget', [uniforms, documented('Receives a copy of the composer buffer.', p('render_target', 'WebGLRenderTarget', 'renderTarget'))],
    { build: 'new SavePass(target)' }),
  pass('TexturePass', 'map : Texture, opacity? : Double = 1', [uniforms, ...props('Texture', 'map'), ...props('Double', 'opacity')]),
];

const stereo = methods => [
  call('setSize', 'width : Int, height : Int'), documented('Renders instead of WebGLRenderer::render().', m('render', 'scene : Scene, camera : PerspectiveCamera')), ...methods,
];
const outline = 'thickness? : Double = 0.003, color? : Color, alpha? : Double = 1, keep_alive? : Bool = false';
const effects = [
  addon('effects/AnaglyphEffect', 'AnaglyphEffect', 'renderer : WebGLRenderer, width? : Int = 512, height? : Int = 512',
    stereo([...readonly('Matrix3', 'colorMatrixLeft colorMatrixRight'), ...props('Double', 'eyeSep planeDistance'), m('dispose')]), { instanceMethods: true }),
  addon('effects/ParallaxBarrierEffect', 'ParallaxBarrierEffect', 'renderer : WebGLRenderer', stereo([m('dispose')]), { instanceMethods: true }),
  addon('effects/StereoEffect', 'StereoEffect', 'renderer : WebGLRenderer', stereo([call('setEyeSeparation', 'distance : Double')]), { instanceMethods: true }),
  addon('effects/AsciiEffect', 'AsciiEffect',
    'renderer : WebGLRenderer, characters? : String = " .:-=+*#%@", resolution? : Double = 0.15, scale? : Double = 1, color? : Bool = false, alpha? : Bool = false, block? : Bool = false, invert? : Bool = false, quality? : AsciiQuality = LowQuality', [
      call('setSize', 'width : Int, height : Int'), m('render', 'scene : Scene, camera : Camera'), documented('Show this element instead of the renderer canvas.', p('dom_element', 'HtmlElement', 'domElement')),
    ], { build: "new AsciiEffect(renderer, characters, { resolution, scale, color, alpha, block, invert, strResolution: ['low', 'medium', 'high'][quality] })", instanceMethods: true }),
  addon('effects/OutlineEffect', 'OutlineEffect', `renderer : WebGLRenderer, ${outline}`, [
    ...props('Bool', 'enabled autoClear'), call('setSize', 'width : Int, height : Int'), documented('Renders the scene, then the outlines.', m('render', 'scene : Scene, camera : Camera')),
    documented('Renders only the outlines, over the current frame.', call('renderOutline', 'scene : Scene, camera : Camera')),
    documented('Overrides the defaults for one material. Every OutlineEffect reads it.', upstream([], expr('set_material_outline', `material : Material, ${outline}, visible? : Bool = true`, 'Unit',
      '{ material.userData.outlineParameters = { thickness, alpha, visible, keepAlive: keep_alive, ...(color && { color: color.toArray() }) }; }'))),
  ], { build: 'Object.assign(new OutlineEffect(renderer, { defaultThickness: thickness, defaultAlpha: alpha, defaultKeepAlive: keep_alive, ...(color && { defaultColor: color.toArray() }) }), { autoClear: true })', instanceMethods: true }),
];

// Upstream file → exported shader (without the Shader suffix) and what it needs.
const library = {
  ACESFilmicToneMappingShader: 'ACESFilmicToneMapping', AfterimageShader: 'Afterimage', BasicShader: 'Basic', BleachBypassShader: 'BleachBypass', BlendShader: 'Blend',
  BokehShader: 'Bokeh', BokehShader2: 'BokehDepth Bokeh', BrightnessContrastShader: 'BrightnessContrast', ColorCorrectionShader: 'ColorCorrection', ColorifyShader: 'Colorify',
  ConvolutionShader: 'Convolution', CopyShader: 'Copy', DOFMipMapShader: 'DOFMipMap', DepthLimitedBlurShader: 'DepthLimitedBlur', DigitalGlitch: 'DigitalGlitch',
  DotScreenShader: 'DotScreen', ExposureShader: 'Exposure', FXAAShader: 'FXAA', FilmShader: 'Film', FocusShader: 'Focus', GTAOShader: 'GTAO GTAODepth GTAOBlend',
  GammaCorrectionShader: 'GammaCorrection', HalftoneShader: 'Halftone', HorizontalBlurShader: 'HorizontalBlur', HorizontalTiltShiftShader: 'HorizontalTiltShift',
  HueSaturationShader: 'HueSaturation', KaleidoShader: 'Kaleido', LuminosityHighPassShader: 'LuminosityHighPass', LuminosityShader: 'Luminosity', MirrorShader: 'Mirror',
  NormalMapShader: 'NormalMap', PoissonDenoiseShader: 'PoissonDenoise', RGBShiftShader: 'RGBShift', SAOShader: 'SAO', SMAAShader: 'SMAAEdges SMAAWeights SMAABlend',
  SSAOShader: 'SSAO SSAODepth SSAOBlur', SSRShader: 'SSR SSRDepth SSRBlur', SepiaShader: 'Sepia', SobelOperatorShader: 'SobelOperator', SubsurfaceScatteringShader: 'SubsurfaceScattering',
  TechnicolorShader: 'Technicolor', ToonShader: 'Toon1 Toon2 ToonHatching ToonDotted', UnpackDepthRGBAShader: 'UnpackDepthRGBA', VelocityShader: 'Velocity',
  VerticalBlurShader: 'VerticalBlur', VerticalTiltShiftShader: 'VerticalTiltShift', VignetteShader: 'Vignette', VolumeShader: 'VolumeRender1', WaterRefractionShader: 'WaterRefraction',
};
const exportName = name => ({ DigitalGlitch: 'DigitalGlitch', Toon1: 'ToonShader1', Toon2: 'ToonShader2', ToonHatching: 'ToonShaderHatching', ToonDotted: 'ToonShaderDotted', VolumeRender1: 'VolumeRenderShader1' })[name] ?? `${name}Shader`;
const shaders = group('addon-shaders');
const lit = new Set(['SubsurfaceScattering']);
const shaderMethods = Object.entries(library).flatMap(([file, names]) => names.split(' ').map(name => {
  const second = file === 'BokehShader2' && name === 'Bokeh';
  const exported = exportName(name), local = second ? 'BokehShader2' : exported;
  return {
    name: second ? 'bokeh2' : name === 'VolumeRender1' ? 'volume_render' : snake(name), args: second ? 'rings? : Int = 3, samples? : Int = 4' : '', returns: 'ShaderMaterial', static: true, module: shaders.module,
    imports: [['./addon-support.js', ['libraryMaterial']], [`three/addons/shaders/${file}.js`, [second ? `${exported} as ${local}` : exported]]],
    expression: `libraryMaterial(${local}${second ? ', { defines: { RINGS: rings, SAMPLES: samples } }' : lit.has(name) ? ', { lights: true }' : ''})`, upstream: `static ${local}`,
  };
}));
const shaderLibrary = shaders.functions(null, 'AddonShader', [
  ...shaderMethods,
  { ...shaders.fn('configureDepthLimitedBlur', 'material : ShaderMaterial, kernel_radius : Int, deviation : Double, uv_increment : Vector2', 'Unit',
    'BlurShaderUtils.configure(material, kernel_radius, deviation, uv_increment)', { doc: 'Sets the sample offsets and weights of depth_limited_blur().' }),
    imports: [['three/addons/shaders/DepthLimitedBlurShader.js', ['BlurShaderUtils']]] },
]);

export const addonPasses = [...passes, ...effects, shaderLibrary];
