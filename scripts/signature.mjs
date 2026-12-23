// Signatures with labelled optional parameters, fallible module functions and
// module-level statics. Plain bindings keep the simpler path in generate.mjs.

// Splits `a : T, f : (A, B) -> C` on top-level commas.
export function parameterParts(args) {
  if (!args) return [];
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < args.length; i++) {
    if ('([{'.includes(args[i])) depth++;
    else if (')]}'.includes(args[i])) depth--;
    else if (args[i] === ',' && depth === 0) { parts.push(args.slice(start, i)); start = i + 1; }
  }
  parts.push(args.slice(start));
  return parts.map(arg => arg.trim());
}

// `name : T`, `name : T?`, `name? : T` and `name? : T = value`, as in MoonBit.
export function parseSignature(args) {
  return parameterParts(args).map(text => {
    const match = /^(\w+)(\?)?\s*:\s*([\s\S]+?)(?:\s+=\s+([\s\S]+))?$/.exec(text);
    if (!match) throw new Error(`Invalid parameter: ${text}`);
    const [, name, labelled, declared, value] = match;
    if (value !== undefined && !labelled) throw new Error(`Default on a positional parameter: ${text}`);
    const positionalOption = !labelled && declared.endsWith('?');
    const option = positionalOption || (!!labelled && value === undefined);
    return { name, text, option, labelled: !!labelled, type: positionalOption ? declared.slice(0, -1) : declared };
  });
}
export const signatureNames = args => parseSignature(args).map(({ name }) => name);

export const attempt = body =>
  `{ try { return { ok: true, value: ${body} }; } catch (error) { return { ok: false, error: String(error) }; } }`;

// One callable: an extern when every type crosses the FFI unchanged, otherwise
// an extern plus a typed wrapper. `source` is the extern's right-hand side.
export function functionBlocks({ type, name, ffiName = `ffi_${name}`, args = '', returns, receiver = false, source, module, throws, async: isAsync, nullable, doc }) {
  if (isAsync && !throws) throw new Error(`Async binding needs an error type: ${type}::${name}`);
  const params = parseSignature(args);
  const self = receiver ? [`self : ${type}`] : [];
  const comment = doc ? `/// ${doc}\n` : '';
  const attribute = module ? `#module("@mizchi/three-mbt/${module}")\n` : '';
  const signature = [...self, ...params.map(({ text }) => text)].join(', ');
  const wrapped = throws || nullable || params.some(({ option, text }) => option || /^\w+\?/.test(text));
  if (!wrapped) return [`///|\n${comment}${attribute}pub extern "js" fn ${type}::${name}(${signature}) -> ${returns} = ${source}`];
  const ffi = [...self, ...params.map(({ name, type, option }) => `${name} : ${option ? `Nullable[${type}]` : type}`)].join(', ');
  const value = nullable ? `Nullable[${returns}]` : returns;
  const ffiReturn = isAsync ? `@js_async.Promise[${value}]` : throws ? `JsResult[${value}]` : value;
  const call = `${receiver ? 'self.' : `${type}::`}${ffiName}(${params.map(({ name, option, labelled }) => option ? `Nullable::${labelled ? 'from_argument' : 'from_option'}(${name})` : name).join(', ')})`;
  const convert = nullable ? 'value.to_option()' : 'value';
  const body = isAsync
    ? `try { let value = ${call}.wait(); ${convert} } catch { error => raise ${throws}((error : Error).to_string()) }`
    : throws ? `match ${call}.into_result() { Ok(value) => ${convert}; Err(message) => raise ${throws}(message) }`
      : nullable ? `${call}.to_option()` : call;
  return [
    `///|\n${attribute}extern "js" fn ${type}::${ffiName}(${ffi}) -> ${ffiReturn} = ${source}`,
    `///|\n${comment}pub ${isAsync ? 'async ' : ''}fn ${type}::${name}(${signature}) -> ${returns}${nullable ? '?' : ''}${throws ? ` raise ${throws}` : ''} { ${body} }`,
  ];
}
