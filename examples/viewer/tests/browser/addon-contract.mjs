// Compares the add-on bindings with live three.js objects, inside the page.
import { bindings } from '../../../../bindings/api.mjs';

const primitives = { Double: 'number', Int: 'number', Bool: 'boolean', String: 'string' };

// First property of `path` that the object lacks. Null values end the walk.
function missing(value, path) {
  for (const name of path.split('.')) {
    if (value === null || value === undefined) return null;
    if (!(name in Object(value))) return name;
    value = value[name];
  }
  return null;
}

// Top-level parts of a comma separated list that starts after `(` at `start`.
function listAt(source, start) {
  const parts = [''];
  for (let index = start, depth = 0; index < source.length; index++) {
    const character = source[index];
    if ('([{'.includes(character)) depth++;
    else if (')]}'.includes(character) && depth-- === 0) break;
    if (character === ',' && depth === 0) parts.push(''); else parts[parts.length - 1] += character;
  }
  return parts.map(part => part.trim()).filter(Boolean);
}

// How many arguments a function can use.
function capacity(callable) {
  const source = Function.prototype.toString.call(callable).replace(/\/\*[^]*?\*\/|\/\/.*/g, '');
  if (source.includes('[native code]') || /\barguments\b/.test(source)) return Infinity;
  const isClass = source.startsWith('class');
  const start = isClass ? source.search(/\bconstructor\s*\(/) : 0;
  if (start < 0) return capacity(Object.getPrototypeOf(callable));
  const parameters = listAt(source, source.indexOf('(', start) + 1);
  return parameters.some(parameter => parameter.startsWith('...')) ? Infinity : parameters.length;
}

// An override may read fewer arguments than the method that it replaces.
function methodCapacity(value, name) {
  const counts = [];
  for (let owner = value; owner; owner = Object.getPrototypeOf(owner)) if (Object.hasOwn(owner, name) && typeof owner[name] === 'function') counts.push(capacity(owner[name]));
  return counts.length ? Math.max(...counts) : Infinity;
}

export function contractErrors(entries) {
  const errors = [], seen = new Set();
  for (const { name: type, value } of entries) {
    const binding = bindings.find(item => item.type === type);
    if (!binding) { errors.push(`${type}: unknown binding`); continue; }
    seen.add(type);
    const checkArguments = (label, accepted, given) => {
      if (given > accepted) errors.push(`${label}: passes ${given} arguments, but three.js reads ${accepted}`);
    };
    for (const factory of [binding.factory, ...(binding.factories ?? [])]) {
      const [prefix] = factory?.build?.match(/^new \w+\(/) ?? [];
      if (prefix) checkArguments(`${type} constructor`, capacity(value.constructor), listAt(factory.build, prefix.length).length);
    }
    for (const { name, args, js, expression, identity, static: isStatic, returns, nullable } of binding.methods) {
      if (identity || isStatic) continue;
      const label = `${type}::${name}`;
      if (js) {
        if (typeof value[js] !== 'function') errors.push(`${label}: ${js}() is missing`);
        else checkArguments(label, methodCapacity(value, js), listAt(args, 0).length);
        continue;
      }
      for (const [, path] of expression.matchAll(/\bself\.(\w+(?:\.\w+)*)/g)) {
        const property = missing(value, path);
        if (property) errors.push(`${label}: ${path} lacks ${property}`);
      }
      for (const call of expression.matchAll(/\bself\.(\w+)\(/g)) checkArguments(label, methodCapacity(value, call[1]), listAt(expression, call.index + call[0].length).length);
      if (args || nullable || !/^self(\.\w+)+$/.test(expression)) continue;
      const result = expression.split('.').slice(1).reduce((object, property) => object?.[property], value);
      if (result === undefined || result === null) errors.push(`${label}: ${result} is not ${returns}`);
      else if (primitives[returns] && typeof result !== primitives[returns]) errors.push(`${label}: ${typeof result} is not ${returns}`);
    }
  }
  return { errors, seen: [...seen] };
}
