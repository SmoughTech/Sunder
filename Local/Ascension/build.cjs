'use strict';
const fs=require('fs'), path=require('path'),vm=require('vm');
const root=path.join(__dirname,'../..'),src=path.join(root,'client');
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const local=p=>read(path.join(__dirname,p));
function build(){
 const version=require('../../package.json').version;
 const modules=read(path.join(src,'build.sh')).match(/src\/[\w]+\.js/g);
 if (modules.length!==21||new Set(modules).size!==modules.length) throw Error('Unexpected client build order: '+modules);
 const shared=['lexicon','cards','magic','galaxy'].map(name=>local(name+'.js')).join('\n;\n');
 const load=';(()=>{const S=window.SHARED;('+require('../Races/traits.cjs').install.toString()+')(S);\n'+shared+
   '\n;installLexicon(S);installCards(S);installMagic(S);installGalaxy(S);})();\n';
 const pages=['creation','level-ui','card-ui','spellbook'];
 const css=pages.map(name=>local(name+'.css')).join('\n');
 const head=read(path.join(src,'head.html')).replace('</head>',()=>'<style>\n'+css+'\n</style>\n</head>');
 if(!head.includes(css))throw Error('Missing game CSS');
 const base=modules.map(f=>read(path.join(src,f))).join('\n');
 const extra=['spiral',...pages].map(name=>local(name+'.js')).join('\n;\n');
 const code='var APP_VERSION = '+JSON.stringify(version)+';\n'+load+base+'\n;'+extra;
 new vm.Script(code,{filename:'ascension-client.js'});
 if(/<\/script/i.test(code))throw Error('Unescaped closing script tag in client');
 const out=path.join(root,'game/index.html');
 const live=require('../live-client.cjs');
 fs.writeFileSync(out,head+code+'\n</script>\n'+live.layers()+'</body>\n</html>\n');
 // the launcher gets the character model picker the dev launcher used to add
 const lp=path.join(root,'launcher/index.html'),mark='<script>\n/* sunder-models-picker */';let lh=fs.readFileSync(lp,'utf8');
 const at=lh.indexOf(mark);if(at>=0)lh=lh.slice(0,at)+lh.slice(lh.indexOf('</script>\n',at)+10);
 const end=lh.lastIndexOf('</body>');if(end<0)throw Error('launcher page has no body end');
 fs.writeFileSync(lp,lh.slice(0,end)+live.launcher()+lh.slice(end));
 return out;
}
module.exports=build;
if(require.main===module)console.log(build());
