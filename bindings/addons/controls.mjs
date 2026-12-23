// Camera and object controls beyond Orbit, Map, Transform and PointerLock.
import { m, p, expr, nullable, upcast } from '../helpers.mjs';
import { group, props, readonly, documented, event, upstream } from './support.mjs';

const { addon, module } = group('addon-controls');
const on = (name, type, args, values) => event(module, name, type, args, values);
const base = () => [upcast('controls', 'Controls'), ...props('Bool', 'enabled'), m('dispose')];
// Every control listens on the canvas; `with_element` covers the CSS and SVG renderers.
const controls = (type, args, methods, extra = '') => addon(`controls/${type}`, type, `${args}, canvas : Canvas${extra}`, [...base(), ...methods], {
  factories: [{ name: 'with_element', args: `${args}, element : HtmlElement${extra}`,
    build: `new ${type}(${[...args.split(', ').map(arg => arg.split(' :')[0]), 'element', ...(extra ? ['scene'] : [])].join(', ')})` }],
});
const mouse = expr('set_mouse_buttons', 'left : MouseAction, middle : MouseAction, right : MouseAction', 'Unit',
  '{ const action = value => value === 3 ? null : value; self.mouseButtons = { LEFT: action(left), MIDDLE: action(middle), RIGHT: action(right) }; }');
const range = names => names.flatMap(name => props('Double', `min${name} max${name}`));
const operations = '["PAN", "ROTATE", "ZOOM", "FOV"]';
const buttons = '[0, 1, 2, "WHEEL"]';
const keys = '[null, "CTRL", "SHIFT"]';

export const addonControls = [
  controls('DragControls', 'objects : FixedArray[Object3D], camera : Camera', [
    expr('objects', '', 'FixedArray[Object3D]', 'self.objects.slice()'),
    expr('set_objects', 'objects : FixedArray[Object3D]', 'Unit', '{ self.objects = objects.slice(); }'),
    ...props('Bool', 'recursive'),
    documented('Moves the whole group. Requires exactly one draggable object, a group.', props('Bool', 'transformGroup')[1]), props('Bool', 'transformGroup')[0],
    ...props('Double', 'rotateSpeed'), p('raycaster', 'Raycaster'), mouse,
    expr('set_touch', 'one : TouchAction', 'Unit', '{ self.touches = { ONE: one === 4 ? null : one }; }'),
    { ...expr('touch', '', 'TouchAction', 'self.touches.ONE ?? 4'), upstream: 'touches' },
    ...[['hover_on', 'hoveron'], ['hover_off', 'hoveroff'], ['drag_start', 'dragstart'], ['drag', 'drag'], ['drag_end', 'dragend']]
      .map(([name, type]) => on(name, type, 'Object3D', 'event.object')),
  ]),
  controls('FirstPersonControls', 'camera : Camera', [
    documented('Call once per frame with the elapsed seconds.', m('update', 'delta_seconds : Double')),
    ...props('Double', 'movementSpeed lookSpeed dampingFactor heightCoef heightMin heightMax verticalMin verticalMax'),
    ...props('Bool', 'lookVertical autoForward heightSpeed constrainVertical'), ...readonly('Bool', 'mouseDragOn'),
    { ...m('look_at', 'target : Vector3', 'FirstPersonControls', 'lookAt') },
  ]),
  controls('FlyControls', 'camera : Camera', [
    documented('Call once per frame with the elapsed seconds.', m('update', 'delta_seconds : Double')),
    ...props('Double', 'movementSpeed rollSpeed'), ...props('Bool', 'dragToLook autoForward'), on('change', 'change'),
  ]),
  controls('TrackballControls', 'camera : Camera', [
    documented('Call once per frame.', m('update')), m('reset'),
    documented('Rereads the element bounds after a layout change.', m('handle_resize', '', 'Unit', 'handleResize')),
    ...props('Double', 'rotateSpeed zoomSpeed panSpeed dynamicDampingFactor'), ...range(['Distance', 'Zoom']),
    ...props('Bool', 'noRotate noZoom noPan staticMoving'), p('target', 'Vector3'), mouse,
    expr('keys', '', 'FixedArray[String]', 'self.keys.slice()'),
    documented('KeyboardEvent.code values that hold the rotate, zoom and pan modes.',
      expr('set_keys', 'rotate : String, zoom : String, pan : String', 'Unit', '{ self.keys = [rotate, zoom, pan]; }')),
    ...['screen.left', 'screen.top', 'screen.width', 'screen.height'].map(path => upstream('screen', p(path.replace('.', '_'), 'Double', path))),
    on('change', 'change'), on('start', 'start'), on('end', 'end'),
  ]),
  controls('ArcballControls', 'camera : Camera', [
    p('target', 'Vector3'), nullable('scene', '', 'Scene', 'self.scene'), documented('Applies a changed target. Interaction updates the camera by itself.', m('update')), m('reset'),
    documented('Stores the current camera state for reset().', m('save_state', '', 'Unit', 'saveState')),
    ...props('Double', 'focusAnimationTime scaleFactor dampingFactor wMax rotateSpeed radiusFactor'), ...range(['Distance', 'Zoom', 'Fov']),
    ...props('Bool', 'adjustNearFar enableAnimations enableGrid cursorZoom enablePan enableRotate enableZoom enableGizmos enableFocus'),
    m('set_camera', 'camera : Camera', 'Unit', 'setCamera'), m('set_gizmos_visible', 'visible : Bool', 'Unit', 'setGizmosVisible'),
    m('activate_gizmos', 'active : Bool', 'Unit', 'activateGizmos'), m('set_tb_radius', 'factor : Double', 'Unit', 'setTbRadius'),
    m('get_raycaster', '', 'Raycaster', 'getRaycaster'),
    { ...documented('False when the combination is invalid: the wheel only zooms or changes the field of view.',
      expr('set_mouse_action', 'operation : ArcballOperation, input : ArcballInput, modifier? : ArcballModifier = NoModifier', 'Bool',
        `self.setMouseAction(${operations}[operation], ${buttons}[input], ${keys}[modifier])`)), upstream: ['setMouseAction', 'mouseActions'] },
    documented('False when no action was assigned.', expr('unset_mouse_action', 'input : ArcballInput, modifier? : ArcballModifier = NoModifier', 'Bool',
      `self.unsetMouseAction(${buttons}[input], ${keys}[modifier])`)),
    documented('Copies the camera state to the clipboard as JSON. Needs clipboard permission.', m('copy_state', '', 'Unit', 'copyState')),
    documented('Restores a state that copy_state() put on the clipboard. Needs clipboard permission.', m('paste_state', '', 'Unit', 'pasteState')),
    documented('Restores a state in the copy_state() format.', { ...m('set_state_from_json', 'json : String', 'Unit', 'setStateFromJSON'), throws: 'SerializationError' }),
    on('change', 'change'), on('start', 'start'), on('end', 'end'),
  ], ', scene? : Scene'),
];
