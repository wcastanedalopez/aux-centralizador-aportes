// Convierte el "source" de una regla de Amplify con expresión regular
// (formato "</REGEX/>") en un RegExp de JavaScript, para probarla antes de
// pegarla en la consola (Hosting → Rewrites and redirects → Manage redirects).
export function rewriteRegex(source) {
  const m = /^<\/(.*)\/>$/.exec(source);
  if (!m) throw new Error(`La regla no tiene el formato </REGEX/> de Amplify: ${source}`);
  return new RegExp(m[1]);
}
