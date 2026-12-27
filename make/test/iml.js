// The part of Make's expression language that this app uses, so that its requests can run outside of
// Make. See https://developers.make.com/custom-apps-documentation/block-elements/iml.

const functions = {
  if: (test, yes, no) => (test ? yes : no),
  omit: (collection, ...keys) => Object.fromEntries(Object.entries(collection).filter(([key]) => !keys.includes(key))),
  encodeURL: (text) => encodeURIComponent(text),
  parseDate: (text) => new Date(text),
  formatDate: (date, format) => date && new Date(date).toISOString().slice(0, format === 'YYYY-MM-DD' ? 10 : 16).replace('T', ' '),
  toCollection: (array = [], key, value) => Object.fromEntries(array.map((entry) => [entry[key], entry[value]])),
};

function evaluate(expression, scope) {
  // `if` is a function here, and a missing property is not an error.
  const code = expression.replace(/'[^']*'|\bif\(|\.(?=[a-z_])/gi, (part) =>
    part === '.' ? '?.' : part === 'if(' ? 'functions.if(' : part,
  );
  const names = Object.keys(functions).filter((name) => name !== 'if');
  const values = { functions, ...Object.fromEntries(names.map((name) => [name, functions[name]])), ...scope };
  return new Function(...Object.keys(values), `return (${code});`)(...Object.values(values));
}

export function resolve(template, scope) {
  if (Array.isArray(template)) return template.map((entry) => resolve(entry, scope));
  if (template !== null && typeof template === 'object') {
    return Object.entries(template).reduce((result, [key, value]) => {
      const resolved = resolve(value, scope);
      return key === '{{...}}' ? { ...result, ...resolved } : { ...result, [key]: resolved };
    }, {});
  }
  if (typeof template !== 'string') return template;
  const whole = /^{{((?:(?!}}).)*)}}$/s.exec(template);
  if (whole) return evaluate(whole[1], scope);
  return template.replace(/{{(.*?)}}/gs, (_, expression) => evaluate(expression, scope) ?? '');
}
