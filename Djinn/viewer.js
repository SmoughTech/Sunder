'use strict';
const DjinnViewer=(()=>{
 const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('button[data-mode]')], views=[...document.querySelectorAll('button[data-view]')], panels=$('panels'), canvases=[...panels.querySelectorAll('canvas')];
 const home=()=>({angle:.115,pitch:.095,zoom:1,look:1.055});
 let which='all',params=home(),rotating=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,drag=null,last=0,requested=false,time=1.35,dirty=true;
 const ids=()=>which==='all'?[0,1]:which==='bare'?[0]:[1];
 const setActive=(buttons,key,value)=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===value)));
 function frame(i,w,h,p=params){
   const o={time,...p};
   if(o.zoom>2&&o.look>1.42)o.minWidth=1.65;
   if(h<490&&o.zoom<=1.05)o.zoom*=.93;
   return Studio.draw(i,w,h,o)
 }
 function redraw(){
   const list=ids(), rect=canvases[list[0]].getBoundingClientRect();
   const scale=rotating||drag||playing?Math.min(1.35,Math.max(1.1,devicePixelRatio),1080/rect.height,1960/rect.width):Math.min(2.25,Math.max(1.66,devicePixelRatio),1620/rect.height,2900/rect.width);
   const w=Math.max(4,Math.round(rect.width*scale)),h=Math.max(4,Math.round(rect.height*scale));
   for(const i of list){
    const can=canvases[i];
    if(can.width!==w||can.height!==h){can.width=w;can.height=h}
    can.getContext('2d',{alpha:false}).drawImage(frame(i,w,h),0,0)
   }
   $('loading').hidden=true;
 }
 function schedule(repaint=true){
  dirty=dirty||repaint;
  if(requested||document.hidden)return;
  requested=true;
  requestAnimationFrame(when=>{
    requested=false;
    if(document.hidden)return;
    const dt=Math.max(0,when-last);
    if(dirty||dt>=32){
     if(rotating)params.angle+=Math.min(115,dt)*.00055;
     if(playing)time+=Math.min(115,dt)*.001;
     last=when;dirty=false;redraw()
    }
    if(rotating||playing)schedule(false);
  })
 }
 function spin(on){rotating=on;$('spin').setAttribute('aria-pressed',on);$('spin').textContent=on?'Stop rotation':'Rotate';if(on)setActive(views,'view','');schedule()}
 function motion(on){playing=on;$('motion').setAttribute('aria-pressed',on);$('motion').textContent=on?'Pause':'Play';schedule()}
 function mode(value){which=value;panels.dataset.mode=value;setActive(tabs,'mode',value);schedule()}
 function changeZoom(z,offset=0){
   const before=params.zoom;params.zoom=Math.min(4,Math.max(.65,z));
   if(params.zoom<=1.05)params.look=home().look;
   else{
    if(before>1.1)params.look=1.055+(params.look-1.055)*Math.min(1,(params.zoom-1)/(before-1));
    params.look=Math.max(.12,Math.min(1.99,params.look+offset*(1/before-1/params.zoom)));
   }
   $('zoom').value=params.zoom;setActive(views,'view','');schedule()
 }
 function view(value){
  spin(false);params=home();
  if(value==='face')Object.assign(params,{angle:.215,pitch:.058,zoom:2.82,look:1.784});
  if(value==='back')params.angle=Math.PI+.16;
  if(value==='high')Object.assign(params,{angle:.035,pitch:Math.atan2(12.9,8.6),look:.976,zoom:1.14});
  $('zoom').value=params.zoom;setActive(views,'view',value);schedule()
 }
 tabs.forEach(b=>b.onclick=()=>mode(b.dataset.mode));views.forEach(b=>b.onclick=()=>view(b.dataset.view));
 $('home').onclick=()=>{view('front');time=1.35};$('spin').onclick=()=>spin(!rotating);$('motion').onclick=()=>motion(!playing);
 $('zoom').oninput=e=>changeZoom(+e.target.value);
 $('out').onclick=()=>changeZoom(params.zoom/1.18);$('in').onclick=()=>changeZoom(params.zoom*1.18);
 panels.onpointerdown=e=>{
   if(!e.isPrimary)return;
   spin(false);drag={x:e.clientX,y:e.clientY,pitch:params.pitch,angle:params.angle,look:params.look,h:canvases[ids()[0]].clientHeight};panels.setPointerCapture(e.pointerId)
 };
 panels.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  params.angle=drag.angle-(e.clientX-drag.x)*.009;
  if(params.zoom>1.15)params.look=Math.max(.08,Math.min(1.99,drag.look+(e.clientY-drag.y)*2.43/drag.h/params.zoom));
  else params.pitch=Math.max(-.06,Math.min(1.46,drag.pitch+(e.clientY-drag.y)*.005));
  setActive(views,'view','');schedule();
 };
 panels.onpointercancel=panels.onlostpointercapture=panels.onpointerup=e=>{if(e.isPrimary){drag=null;schedule()}};
 panels.ondblclick=()=>view('front');
 panels.onwheel=e=>{
   e.preventDefault();
   const under=(e.target.closest('figure')||canvases[ids()[0]]).getBoundingClientRect();
   const offset=(.5-(e.clientY-under.top)/under.height)*2.43;
   changeZoom(params.zoom*Math.exp(-Math.sign(e.deltaY)*.115),offset);
 };
 window.addEventListener('resize',()=>schedule());
 document.addEventListener('visibilitychange',()=>{last=performance.now();schedule()});
 function sheet(list=ids(),cfg=params,panelWidth=1100,fh=1360){
  const n=list.length,w=panelWidth*n,h=fh+200,cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d'),ink='#090c1e',gold='#edca84',white='#f2eee4';
  const type=(text,x,y,font,col,align='left',tracking=0)=>{
   g.font=font;g.fillStyle=col;g.textAlign=align;g.letterSpacing=tracking+'px';g.fillText(text,x,y);g.letterSpacing='0px'
  };
  g.fillStyle=ink;g.fillRect(0,0,w,h);
  type('SUNDER',43,69,'40px Georgia',gold,'left',9);
  g.fillStyle='#635575';g.fillRect(287,31,2,44);
  type('Djinn',321,71,'52px Georgia',white);
  type('CHARACTER STUDY',w-40,66,'600 23px Segoe UI','#b7bdde','right',4);
  for(let j=0;j<n;j++){
    const i=list[j],x=j*panelWidth;
    g.drawImage(frame(i,panelWidth,fh,cfg),x,104);
    g.fillStyle='#927546';g.fillRect(x,102,panelWidth,2);
    g.fillStyle=i?'#191329':'#10142b';g.fillRect(x,h-96,panelWidth,96);
    if(j){g.fillStyle='#746483';g.fillRect(x-1,104,2,h-104)}
    type(i?'Armored':'Unarmored',x+43,h-35,'44px Georgia',i?gold:white);
    type(i?'CRESCENT BLADE  /  SUN ORB':'STORM FORM',x+panelWidth-40,h-38,'600 21px Segoe UI',i?'#e4be88':'#aabde7','right',3);
  }
  return cv;
 }
 $('save').onclick=()=>{
   const a=document.createElement('a');a.download='Sunder-Djinn-'+which+'.png';
   sheet().toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)},'image/png');
 };
 mode('all');motion(playing);redraw();last=performance.now();
 return {view,mode,sheet,redraw,motion,spin,get params(){return params},get time(){return time}};
})();
