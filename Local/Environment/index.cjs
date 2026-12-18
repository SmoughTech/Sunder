// Local desktop extension. The playable client and server stay untouched.
const fs = require('node:fs');
const path = require('node:path');
function build(survey=null) {
  const body = ['paving', 'masonry', 'houses', 'current',
    'Settlements/styles','Settlements/craft','Settlements/landmarks',
    'Settlements/gates','Settlements/inlay','Settlements/outposts',
    'Trails/finish','Trails/props','Trails/spans','Trails/banks','Trails/piers','Trails/roads',
    'Sea/swell','Sea/hulls','Sea/canvas','Sea/coast','Sea/reef','Sea/crew','Sea/motion','Sea/spray',
    'Keep/towers','Keep/palings','Keep/joinery','Keep/furnish','Keep/collapse','Keep/scars','Keep/strongholds',
    'Wild/stride','Wild/legs','Wild/horse','Wild/herd','Wild/canids','Wild/farm','Wild/prowl','Wild/signs','Wild/install','install',
    'Dread/forge','Dread/rig','Dread/bull','Dread/giant','Dread/treant','Dread/warlord','Dread/eye','Dread/crab',
    'Dread/host','Dread/camps','Dread/display']
    .map(name => fs.readFileSync(path.join(__dirname, name + '.js'), 'utf8').replace(/^\uFEFF/, ''))
    .join('\n;\n');
  const planner=require('./Trails/network.cjs');
  const script = "(() => { 'use strict'; if (globalThis.PlayEnvironment) return;\n" +
    '('+planner.toString()+')(SH,'+JSON.stringify(survey)+');\n' + body +
    '\n})();\n//# sourceURL=sunder-local-environment.js';
  new Function(script);
  return script;
}
module.exports = {build};
