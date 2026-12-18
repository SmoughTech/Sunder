'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.dirname(__dirname),read=s=>fs.readFileSync(path.join(root,s),'utf8').replace(/^\uFEFF/,'');
const game=n=>read('client/src/'+n+'.js');
let core=game('c1_core');
const start=core.indexOf("addEventListener('keydown', e =>"),end=core.indexOf("/* ================= ITEMS",start);
if(start<0||end<start)throw Error('Unexpected client bindings');
core=core.slice(0,start)+'const cvs=renderer.domElement;\n'+core.slice(end);
core=core.replace("addEventListener('keydown', fix, true); addEventListener('keyup', fix, true);",'');
const source=[
'/*'+read('node_modules/three/LICENSE')+'*/\n'+read('node_modules/three/build/three.min.js'),
read('shared/shared.js'),
'var APP_VERSION="0.99.63"; const SH=window.SHARED;',
'window.LabFaces='+read('Studio/portraits.json')+';',
core,...['c1b_gfx','c2_fx','c3_char','c3b_beast'].map(game),
...['body','armor','props','face'].map(n=>read('Frogman/'+n+'.js')),
...['forms','body','armor','props','face','vortex'].map(n=>read('Djinn/'+n+'.js')),
...['blades','hafts','arcana','ranged','forge'].map(n=>read('Local/HD/'+n+'.js')),
...['foot-hair','hand-art','hand-mesh','hands','tails','groom','hd-court','hd-hearth','hd-feral','hd-beasts','hd-equine','hd-heirlooms','hd-kit','pelt','heritage','cloth','grip-fit','armory','wardrobe','roster','gait','motion','spirit','rat-head','rat-robe','rat-regalia','rat-swarm','rat-king','arachnid','skitter','arachnid-gear','gorgon-face','serpents','gorgon-coil','gorgon','creatures','helms','wild-helms','royal-helms','slots','hat-fit','arms','lower','back','scene','rig','icons','app'].map(n=>read('Studio/'+n+'.js'))
];
const scripts=source.map(s=>'<script>\n'+s.replace(/<\\?\/script/gi,'<\\/script')+'\n</script>').join('\n');
const css=read('Studio/studio.css');
const html=read('Studio/studio.html').replace('/*STYLE*/',()=>css).replace('<!--SCRIPTS-->',()=>scripts);
fs.writeFileSync(path.join(root,process.argv.includes('--slots')?'work/slots':process.argv.includes('--helms')?'work/helm':process.argv.includes('--creatures')?'work/creatures':process.argv.includes('--fitting')?'work/fitting':process.argv.includes('--hands')?'work/hands':process.argv.includes('--wardrobe')?'work/wardrobe':process.argv.includes('--races')?'work/races':process.argv.includes('--check')?'work/rat-test':'','Sunder-Studio.html'),html);
console.log('Built offline Sunder-Studio.html',Buffer.byteLength(html),'bytes');
