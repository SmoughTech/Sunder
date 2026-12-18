'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.dirname(__dirname),read=s=>fs.readFileSync(path.join(root,s),'utf8');
const source=[
'/*'+read('node_modules/three/LICENSE')+'*/\n'+read('node_modules/three/build/three.min.js'),
read('shared/shared.js'),
'var APP_VERSION="0.99.63"; const SH=window.SHARED;',
...['c1_core','c1b_gfx','c2_fx','c3_char'].map(n=>read('client/src/'+n+'.js')),
...['forms','body','armor','props','face','vortex','studio','viewer'].filter(n=>fs.existsSync(path.join(root,'Djinn',n+'.js'))).map(n=>read('Djinn/'+n+'.js'))
];
const scripts=source.map(s=>'<script>\n'+s.replace(/<\\?\/script/gi,'<\\/script')+'\n</script>').join('\n');
fs.writeFileSync(path.join(root,'Djinn.html'),read('Djinn/viewer.html').replace('<!--SCRIPTS-->',()=>scripts));
console.log('Wrote self-contained offline Djinn.html');
