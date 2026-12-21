// inline-svg-loader.js — только CommonJS, ESM-лоадеры Turbopack пока не поддерживает
module.exports = function (content) {
  this.cacheable?.();
  const dataUri = `data:image/svg+xml;base64,${content.toString('base64')}`;
  return `module.exports = ${JSON.stringify(dataUri)};`;
};
