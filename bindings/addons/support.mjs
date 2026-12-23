import { p, s, rw, expr, nullable, optional } from '../helpers.mjs';
import { snake } from '../core_gaps.mjs';
import { signatureNames } from '../../scripts/signature.mjs';

export const lower = type => type[0].toLowerCase() + type.slice(1);
export const documented = (doc, method) => ({ ...method, doc });
// Members that keep their three.js name, in snake case.
export const props = (type, names) => names.trim().split(/\s+/).flatMap(js => rw(snake(js), type, js));
export const readonly = (type, names) => names.trim().split(/\s+/).map(js => p(snake(js), type, js));
export const maybe = (type, names) => names.trim().split(/\s+/).flatMap(js => [nullable(snake(js), '', type, `self.${js}`), optional(snake(js), type, js)]);
export const upstream = (key, method) => ({ ...method, upstream: key });
// A shader uniform as a scalar setting. Object values (colors, vectors) stay live references.
export const uniform = (type, names, path = 'uniforms') => names.trim().split(/\s+/).flatMap(js => [
  expr(snake(js), '', type, `self.${path}.${js}.value`), expr(`set_${snake(js)}`, `value : ${type}`, 'Unit', `{ self.${path}.${js}.value = value; }`),
]);
export const liveUniform = (type, names, path = 'uniforms') => names.trim().split(/\s+/).map(js => expr(snake(js), '', type, `self.${path}.${js}.value`));
// Typed listener returning an EventSubscription, like the ones in src/events.mbt.
export const event = (module, name, type, args = '', values = '') => ({
  name: `on_${name}`, args: `callback : (${args}) -> Unit`, returns: 'EventSubscription', module,
  imports: [['./events.js', ['subscribe']]], expression: `subscribe(self, '${type}', ${values ? 'event' : '()'} => callback(${values}))`, upstream: [],
});
export const setter = (js, type, name = snake(js)) => s(name, type, js);

// Bindings whose JavaScript side is generated into `js/<module>.js`.
export const group = module => ({
  // `className` is the upstream export when the MoonBit type has another name.
  addon(file, type, args = '', methods = [], { build, className = type, imports = [], factories = [], factory = {}, ...extra } = {}) {
    const local = className === type ? className : `${className}As${type}`;
    const own = [[`three/addons/${file}.js`, [className === type ? className : `${className} as ${local}`]]];
    const create = item => ({ module, js: lower(type), ...item });
    return {
      type, declare: true, methods: methods.flat(), ...extra,
      addon: { file, className, imports: [...own, ...imports] },
      factory: factory && create({ name: type, args, build: build ?? `new ${local}(${signatureNames(args).join(', ')})`, ...factory }),
      factories: factories.map(item => create({ ...item, js: item.js ?? `${lower(type)}_${item.name}` })),
    };
  },
  // Exported functions of a module, or static methods of a class that is never constructed.
  functions(file, type, methods, { imports = [], namespace = true } = {}) {
    return { type, declare: true, methods: methods.flat(), factory: null, addon: { file, className: type, namespace, imports } };
  },
  // `call` defaults to the export of the same name.
  fn: (js, args, returns, call = `${js}(${signatureNames(args).join(', ')})`, options = {}) => ({
    name: snake(js.split('.').at(-1)), args, returns, static: true, module, expression: call, upstream: `static ${js}`, ...options,
  }),
  module,
});
