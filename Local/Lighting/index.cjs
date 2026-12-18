// Packaged separately from environment art so either layer can be compared.
const fs = require('node:fs');
const path = require('node:path');
function build() {
  const code = ['sky', 'shadows', 'Atmosphere/wind', 'Atmosphere/mist', 'Atmosphere/shafts', 'Atmosphere/air',
    'Response/catchment', 'Response/glaze', 'Response/surface', 'Response/tracks', 'Response/breeze',
    'Response/wakes', 'Response/hearth', 'Response/cycle', 'depth', 'install']
    .map(name => fs.readFileSync(path.join(__dirname, name + '.js'), 'utf8').replace(/^\uFEFF/, ''))
    .join('\n;\n');
  const script = "(() => { 'use strict'; if (globalThis.PlayLighting) return;\n" + code +
    '\n})();\n//# sourceURL=sunder-local-lighting.js';
  new Function(script);
  return script;
}
module.exports = {build};
