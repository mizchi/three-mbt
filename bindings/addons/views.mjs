// CSS and SVG renderers, HTML surfaces and pointer interaction. The page owns
// the elements; these classes move or draw them.
import { m, p, expr, nullable, upcast, node, cls } from '../helpers.mjs';
import { call } from '../core_gaps.mjs';
import { group, props, documented, upstream } from './support.mjs';

const { addon, module } = group('addon-views');
const size = [
  call('setSize', 'width : Int, height : Int'),
  upstream('getSize', expr('width', '', 'Double', 'self.getSize().width')), upstream('getSize', expr('height', '', 'Double', 'self.getSize().height')),
];
const renderer = [...size, m('render', 'scene : Scene, camera : Camera'), documented('Append it to the page.', p('dom_element', 'HtmlElement', 'domElement'))];
const cssRenderer = (type, methods = []) => addon(`renderers/${type}`, type, 'element? : HtmlElement', [...renderer, ...methods],
  { build: `new ${type}({ element })`, instanceMethods: true });
const attached = [...node(), p('element', 'HtmlElement')];

const renderers = [
  cssRenderer('CSS2DRenderer', props('Bool', 'sortObjects')),
  addon('renderers/CSS2DRenderer', 'CSS2DObject', 'element : HtmlElement', [
    ...attached, documented('Anchor inside the element: (0, 0) is its top left corner and (1, 1) its bottom right one.', p('center', 'Vector2')),
  ]),
  cssRenderer('CSS3DRenderer'),
  addon('renderers/CSS3DRenderer', 'CSS3DObject', 'element : HtmlElement', attached),
  addon('renderers/CSS3DRenderer', 'CSS3DSprite', 'element : HtmlElement', [...attached, upcast('css3d_object', 'CSS3DObject'), documented('Radians around the view axis.', props('Double', 'rotation2D')[0]), props('Double', 'rotation2D')[1]]),
  addon('renderers/SVGRenderer', 'SVGRenderer', '', [
    ...renderer, m('clear'), ...props('Bool', 'autoClear sortObjects sortElements'), ...props('Double', 'overdraw'),
    documented('The SVG has no alpha channel; three.js ignores one.', call('setClearColor', 'color : Color')),
    upstream('setQuality', expr('set_high_quality', 'enabled : Bool', 'Unit', "self.setQuality(enabled ? 'high' : 'low')")),
    documented('Decimal places of the path coordinates.', call('setPrecision', 'digits : Int')),
    upstream('info', expr('rendered_vertices', '', 'Int', 'self.info.render.vertices')), upstream('info', expr('rendered_faces', '', 'Int', 'self.info.render.faces')),
    upstream('outputColorSpace', expr('set_output_color_space', 'value : OutputColorSpace', 'Unit', "{ self.outputColorSpace = ['srgb', 'srgb-linear'][value]; }")),
  ], { instanceMethods: true }),
  addon('renderers/SVGRenderer', 'SVGObject', 'element : HtmlElement', [...node(), upstream('node', p('element', 'HtmlElement', 'node'))],
    { factory: { doc: 'Places an SVG element, see HtmlElement::svg().' } }),
];

const events = `['hoveron', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'click']`;
const interactive = [
  addon('interactive/HTMLMesh', 'HTMLMesh', 'element : HtmlElement', [...node(), upcast('mesh', 'Mesh'), m('dispose')],
    { instanceMethods: true, factory: { doc: 'Paints an element onto a plane. The painter covers text, boxes, borders, inputs and canvases, not arbitrary CSS.' } }),
  addon('interactive/InteractiveGroup', 'InteractiveGroup', '', [
    ...node(), upcast('group', 'Group'), p('raycaster', 'Raycaster'),
    documented('Sends canvas pointer events to the child under the pointer. HTMLMesh children forward them to their element.', call('listenToPointerEvents', 'renderer : WebGLRenderer, camera : Camera')),
    { ...m('disconnect_pointer_events', '', 'Unit', 'disconnectionPointerEvents') }, m('disconnect'),
    { ...documented('Observes a child. Receives the texture coordinate of the hit, with v downward.', expr('on_pointer', 'object : Object3D, kind : InteractiveEvent, callback : (Double, Double) -> Unit', 'EventSubscription',
      `subscribe(object, ${events}[kind], event => callback(event.data.x, event.data.y))`)), module, imports: [['./events.js', ['subscribe']]], upstream: [] },
  ]),
  addon('interaction/InteractionManager', 'InteractionManager', '', [
    documented('Keeps the elements of HTMLTexture materials aligned with their meshes, so that the page delivers native events to them.', expr('add', 'mesh : Mesh', 'InteractionManager', 'self.add(mesh)')),
    m('remove', 'mesh : Mesh', 'InteractionManager'), expr('objects', '', 'FixedArray[Mesh]', 'self.objects.slice()'),
    m('connect', 'renderer : WebGLRenderer, camera : Camera'), documented('Call after each render.', m('update')), m('disconnect'), nullable('camera', '', 'Camera', 'self.camera'), nullable('element', '', 'HtmlElement', 'self.element'),
  ]),
];

export const addonViews = [...renderers, ...interactive];

// The few DOM operations that the element-based add-ons need from MoonBit.
export function extendElements(add) {
  const element = (name, args, expression) => ({ ...expr(name, args, 'Unit', expression) });
  add('Canvas', [{ ...upcast('html_element', 'HtmlElement') }]);
  add('Controls', [documented('Listens on an element that is not a canvas, such as the one of a CSS or SVG renderer.', m('connect_element', 'element : HtmlElement', 'Unit', 'connect'))]);
  add('HtmlElement', [
    element('append_to_body', '', '{ document.body.append(self); }'), element('append', 'child : HtmlElement', '{ self.append(child); }'), element('remove', '', '{ self.remove(); }'),
    p('text_content', 'String', 'textContent'), element('set_text_content', 'text : String', '{ self.textContent = text; }'),
    nullable('attribute', 'name : String', 'String', 'self.getAttribute(name)'), element('set_attribute', 'name : String, value : String', '{ self.setAttribute(name, value); }'),
    documented('Replaces the inline style. CSS renderers write transform and display themselves.', element('set_css_text', 'css : String', '{ self.style.cssText = css; }')),
    p('is_connected', 'Bool', 'isConnected'),
    { ...expr('on_event', 'kind : String, callback : () -> Unit', 'EventSubscription', 'subscribe(self, kind, () => callback())'), module, imports: [['./events.js', ['subscribe']]], upstream: [] },
  ]);
}
