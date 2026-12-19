'use strict';
// The game script already created its scene and interface. Install each layer
// before the client can join or present a character, in dependency order.
function layers() {
  const hd = require('./HD/index.cjs');
  const list = [
    ['environment', require('./Environment/index.cjs').build(null)],
    ['lighting', require('./Lighting/index.cjs').build()],
    ['workings', require('./Depth/index.cjs').build()],
    ['models', hd.build()],
    ['creator', hd.creator()]
  ];
  return list.map(([name, code]) => {
    if (/<\/script/i.test(code)) code = code.replace(/<\/script/gi, '<\\/script');
    const js = '(function(){try{\n' + code + '\n}catch(err){console.warn("Sunder layer ' + name + ' did not start:",err&&err.message)}})();';
    new Function(js);
    return '<script>\n' + js + '\n</script>\n';
  }).join('');
}
module.exports = { layers };
