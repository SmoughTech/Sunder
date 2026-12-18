'use strict';
const fs=require('node:fs'),path=require('node:path');
function build(){
  const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/^\uFEFF/,'');
  const libs=['rock','motion','tools','sight','view','impacts'].map(f=>read('../../Underworld/'+f+'.js'));
  const code=["(()=>{'use strict';if(window.PlayWorkings)return",...libs,read('lift.js'),
    read('lodes.js'),read('car.js'),read('pithead.js'),read('clearing.js'),require('./outcrop.cjs').client(),
    read('game.js'),require('./movement.cjs').client(),
    '})();\n//# sourceURL=sunder-local-workings.js'].join('\n;\n');
  new Function(code);
  return code
}
module.exports={build};
