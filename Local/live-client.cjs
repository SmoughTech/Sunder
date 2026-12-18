'use strict';
/* The display layers the local dev launcher used to inject into the game window (character models, environment, lighting,
   mine workings), baked into game/index.html so the shipped game and the test harness get them with no special launcher.
   Each layer is its own script and runs once the page has loaded, in the order the dev launcher ran them, so a fault in one
   leaves the others and the game itself running. */
const PICK = 'sunder.models.pick';   // the launcher's "Character models" choice, read here when the game starts
function layers() {
  const hd = require('./HD/index.cjs');
  let models = hd.build('hd');
  if (models.split('preference="hd";').length !== 2) throw Error('Review how the character models read their choice');   // always the Studio models now: the launcher no longer offers a choice
  const list = [
    ['environment', require('./Environment/index.cjs').build(null)],
    ['lighting', require('./Lighting/index.cjs').build()],
    ['workings', require('./Depth/index.cjs').build()],
    ['models', models],
    ['creator', hd.creator()]
  ];
  return list.map(([name, code]) => {
    if (/<\/script/i.test(code)) code = code.replace(/<\/script/gi, '<\\/script');
    const js = 'window.addEventListener("load",function(){try{\n' + code + '\n}catch(err){console.warn("Sunder layer ' + name + ' did not start:",err&&err.message)}});';
    new Function(js);
    return '<script>\n' + js + '\n</script>\n';
  }).join('');
}
/* the launcher's "Character models" picker, and a note of the choice for the game window to read */
function launcher() {
  return '<script>\n/* sunder-models-picker */\ntry{localStorage.setItem(' + JSON.stringify(PICK) + ',JSON.stringify("hd"))}catch(e){}\n</script>\n';
}
module.exports = { layers, launcher, PICK };
