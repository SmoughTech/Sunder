'use strict';
const {app,session,protocol,BrowserWindow,ipcMain,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const read=name=>fs.readFileSync(path.resolve(__dirname,name),'utf8').replace(/^\uFEFF/,'').replace(/\r/g,'');
function once(text,marker,value){
  if(text.split(marker).length!==2)throw Error('The local engine has changed near '+marker.slice(0,55));
  return text.replace(marker,()=>value)
}
// Load the same HUD-free camera, actors and rig code as the desktop client.
// The upstream client never joins a world or runs a network game frame.
function assets(){
  const html=read('../game/index.html');
  const list=['three','shared','sfx','client','models','rock','motion','miner','landscape','vault','impacts','tools','ore','sight','view','hud','survey','run'];
  const routes=new Map();
  routes.set('three.js',read('../node_modules/three/build/three.min.js'));
  routes.set('shared.js',read('../shared/shared.js'));
  routes.set('sfx.js',read('../game/sfx.js'));
  let client=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
  client=once(client,'World.build();\nUI.init(); BuildMode.init();\nSettings.load(); Menu.init(); Hotbar.load(); Hotbar.build();\ncamera.position.set(0, 14, 9); camera.lookAt(0, 0, 0);\nrequestAnimationFrame(frame);','// Underworld supplies the map and the frame loop.');
  client=once(client,'setInterval(() => Social.step(), 50);','');
  routes.set('client.js',client);
  routes.set('models.js',once(require('../Local/HD/index.cjs').build('hd'),
    'if(!a)a=anim?sample(s,rest,wind,middle,end):rest;',
    'if(!a)a=s.minePose?.(B,rest)||(anim?sample(s,rest,wind,middle,end):rest);'));
  for(const n of list.slice(5))routes.set(n+'.js',read(n+'.js'));
  const head=html.slice(0,html.indexOf('<script src=')).replace('<title>Sunder</title>','<title>Sunder · Underworld</title>');
  routes.set('index.html',head+'<style>'+read('screen.css')+'</style>'+read('screen.html')+
    list.map(n=>'<script src="'+n+'.js"></script>').join('\n')+'</body></html>');
  return routes
}
module.exports=function start({data,inspect,fail}){
  const root='underworld://ridge/',profile=path.join(data,'Profile');
  const storage=require('./storage.cjs')(data);
  fs.mkdirSync(profile,{recursive:true});
  app.setPath('userData',profile);app.setPath('sessionData',profile);
  app.setName('Sunder Underworld');
  protocol.registerSchemesAsPrivileged([{scheme:'underworld',privileges:{standard:true,secure:true}}]);
  for(const flag of ['disable-background-networking','disable-component-update','no-first-run','no-proxy-server'])app.commandLine.appendSwitch(flag);
  let win,closing=false,done=false;
  const log=(...a)=>fs.appendFileSync(path.join(data,'underworld.log'),new Date().toISOString()+' '+a.join(' ')+'\n');
  function problem(err){
    log(err.stack||err);
    if(fail)return fail(err);
    dialog.showErrorBox('Sunder Underworld',err.message||String(err));
    app.exit(1)
  }
  if(!app.requestSingleInstanceLock()){app.quit();return}
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
  app.on('window-all-closed',()=>app.quit());
  app.whenReady().then(async()=>{
    const routes=assets(),ses=session.defaultSession;
    ses.protocol.handle('underworld',r=>{
      const key=r.url.slice(root.length);
      if(!r.url.startsWith(root)||!routes.has(key))return new Response(null,{status:404});
      return new Response(routes.get(key),{headers:{
        'Content-Type':(key==='index.html'?'text/html':'text/javascript')+'; charset=utf-8',
        'Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src data: blob:; object-src 'none'; base-uri 'none'; connect-src 'none'; form-action 'none'"
      }})
    });
    ses.webRequest.onBeforeRequest((r,cb)=>cb({cancel:!(r.url.startsWith(root)||/^(data|blob):/.test(r.url))}));
    ses.setPermissionRequestHandler((wc,p,cb)=>cb(false));ses.setPermissionCheckHandler(()=>false);
    win=new BrowserWindow({
      title:'Sunder · Underworld',backgroundColor:'#0c161a',autoHideMenuBar:true,show:false,
      width:inspect?1280:1536,height:inspect?720:936,minWidth:880,minHeight:570,
      webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,
        preload:path.join(__dirname,'preload.cjs'),spellcheck:false,offscreen:!!inspect,backgroundThrottling:!inspect}
    });
    win.removeMenu();
    const wc=win.webContents;
    wc.on('will-navigate',e=>e.preventDefault());wc.setWindowOpenHandler(()=>({action:'deny'}));
    wc.on('console-message',(_,level,message,n,url)=>{if(level>=2||inspect)log(url,n,message.slice(0,1400))});
    wc.on('render-process-gone',(_,info)=>{if(!done)problem(Error('Renderer stopped. '+info.reason+' '+info.exitCode))});
    for(const cmd of ['open','write','fresh'])ipcMain.handle('mine:'+cmd,(e,arg)=>{
      if(e.sender!==wc||e.senderFrame.url!==root+'index.html')throw Error('Wrong expedition window');
      return storage[cmd](arg)
    });
    ipcMain.on('mine:quit',e=>{if(e.sender===wc){done=true;win.close()}});
    win.on('close',event=>{
      if(done||!wc||wc.isDestroyed()||!ready)return;
      event.preventDefault();
      if(closing)return;
      closing=true;wc.send('mine:closing');
      setTimeout(()=>{if(!done){done=true;win.destroy()}},4500).unref()
    });
    let ready=false;
    if(!inspect){
      wc.on('before-input-event',(event,key)=>{
        if(key.type==='keyDown'&&key.key==='F11'){event.preventDefault();win.setFullScreen(!win.isFullScreen())}
      });
      win.once('ready-to-show',()=>{win.maximize();win.show()})
    }
    await win.loadURL(root+'index.html');ready=true;
    if(inspect)await inspect(win)
  }).catch(problem)
};
