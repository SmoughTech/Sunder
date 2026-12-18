'use strict';
const FrogViewer=(()=>{
 const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('button[data-mode]')], views=[...document.querySelectorAll('button[data-view]')], panels=$('panels'), canvases=[...panels.querySelectorAll('canvas')];
 let which='all',params={angle:.095,pitch:.155,zoom:1,look:.701},moving=false,drag=null,last=0,requested=false;
 const ids=()=>which==='all'?[0,1,2,3]:which==='bare'?[0,1]:[2,3];
 const setActive=(buttons,key,value)=>buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset[key]===value)));
 function frame(i,w,h,p=params){
   const o={...p};
   if(p.zoom>2.3&&p.look>1.1) o.minWidth=1.64;
   else if(which==='all'&&p.zoom<=1.05&&w/h<.71)o.minWidth=1.32;
   const side=Math.abs(Math.sin(o.angle));
   if(i>=2&&o.zoom<=1.05) o.x=-.08*Math.sin(o.angle)*Math.cos(o.angle)+.02*Math.cos(o.angle);
   if(o.zoom<=1.05&&i>=2) o.zoom*=Math.min(1,1.38/(1.35+.13*side));
   return Studio.draw(i,w,h,o)
 }
 function redraw(){
   const list=ids(), rect=canvases[list[0]].getBoundingClientRect();
   const scale=moving||drag?Math.min(1,590/rect.height):Math.min(2,Math.max(1.35,devicePixelRatio),1480/rect.height);
   const w=Math.max(4,Math.floor(rect.width*scale)),h=Math.max(4,Math.floor(rect.height*scale));
   for(const i of list){
    const can=canvases[i];
    if(can.width!==w||can.height!==h){can.width=w;can.height=h}
    can.getContext('2d',{alpha:false}).drawImage(frame(i,w,h),0,0)
   }
   $('loading').hidden=true;
 }
 function schedule(){
  if(requested)return;requested=true;requestAnimationFrame(when=>{
    requested=false;
    if(moving){params.angle+=Math.min(110,when-last)*.00058;last=when}
    redraw();
    if(moving)schedule();
  })
 }
 function spin(on){moving=on;$('spin').setAttribute('aria-pressed',on);$('spin').textContent=on?'Pause':'Rotate';last=performance.now();if(on)setActive(views,'view','');schedule()}
 function mode(value){which=value;panels.dataset.mode=value;setActive(tabs,'mode',value);schedule()}
 function changeZoom(z){
   const before=params.zoom;params.zoom=Math.min(4,Math.max(.65,z));
   if(params.zoom<=1.05)params.look=.701;
   else if(before>1.1&&params.look>.82)params.look=.701+(params.look-.701)*Math.min(1,(params.zoom-1)/(before-1));
   $('zoom').value=params.zoom;setActive(views,'view','');schedule()
 }
 function view(value){
  spin(false);
  params={angle:.095,pitch:.155,zoom:1,look:.701};
  if(value==='face')Object.assign(params,{angle:.21,pitch:.085,zoom:3.2,look:1.224});
  if(value==='back')params.angle=Math.PI+.12;
  if(value==='high')Object.assign(params,{angle:.035,pitch:Math.atan2(12.9,8.6),look:.61,zoom:1});
  $('zoom').value=params.zoom;setActive(views,'view',value);schedule()
 }
 tabs.forEach(b=>b.onclick=()=>mode(b.dataset.mode));views.forEach(b=>b.onclick=()=>view(b.dataset.view));
 $('home').onclick=()=>view('front');$('spin').onclick=()=>spin(!moving);
 $('zoom').oninput=e=>changeZoom(+e.target.value);
 $('out').onclick=()=>changeZoom(params.zoom/1.18);$('in').onclick=()=>changeZoom(params.zoom*1.18);
 panels.onpointerdown=e=>{
   spin(false);drag={x:e.clientX,y:e.clientY,pitch:params.pitch,angle:params.angle,look:params.look};panels.setPointerCapture(e.pointerId)
 };
 panels.onpointermove=e=>{
  if(!drag)return;
  params.angle=drag.angle-(e.clientX-drag.x)*.009;
  if(params.zoom>1.15)params.look=Math.max(.06,Math.min(1.42,drag.look+(e.clientY-drag.y)*.0025/params.zoom));
  else params.pitch=Math.max(-.06,Math.min(1.46,drag.pitch+(e.clientY-drag.y)*.005));
  setActive(views,'view','');schedule();
 };
 panels.onpointercancel=panels.onlostpointercapture=panels.onpointerup=()=>{drag=null;schedule()};
 panels.ondblclick=()=>view('front');
 panels.onwheel=e=>{
   e.preventDefault();const before=params.zoom;
   const under=e.target.getBoundingClientRect();
   const offset=(.5-(e.clientY-under.top)/under.height)*1.76;
   changeZoom(before*Math.exp(-Math.sign(e.deltaY)*.115));
   if(params.zoom>1.05)params.look=Math.max(.10,Math.min(1.35,params.look+offset*(1/before-1/params.zoom)));
 };
 window.addEventListener('resize',schedule);
 function sheet(list=ids(),cfg=params,panelWidth=760,fh=940){
  const n=list.length,w=panelWidth*n,h=fh+196,cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d'),ink='#091517',gold='#eac77f',white='#e1e8e2';
  const type=(text,x,y,font,col,align='left',tracking=0)=>{
   g.font=font;g.fillStyle=col;g.textAlign=align;g.letterSpacing=tracking+'px';g.fillText(text,x,y);g.letterSpacing='0px'
  };
  g.fillStyle=ink;g.fillRect(0,0,w,h);
  type('SUNDER',40,68,'40px Georgia',gold,'left',9);
  g.fillStyle='#445044';g.fillRect(287,31,2,44);
  type('Frogman',320,70,'52px Georgia',white);
  const group=n>2?'CHARACTER STUDY':list[0]===2?'PLATE  /  SWORD  /  SHIELD':'UNEQUIPPED';
  type(group,w-36,64,'600 24px Segoe UI',gold,'right',4);
  for(let j=0;j<n;j++){
    const i=list[j],x=j*panelWidth;
    g.drawImage(frame(i,panelWidth,fh,cfg),x,104);
    g.fillStyle='#927546';g.fillRect(x,103,panelWidth,2);
    if(j){g.fillStyle=j===2?'#917750':'#2e4545';g.fillRect(x-1,104,j===2?3:1,h-126)}
    g.fillStyle=i%2?'#132826':'#0c1c1e';g.fillRect(x+1,h-92,panelWidth-2,92);
    type(i%2?'After':'Before',x+32,h-31,'44px Georgia',i%2?gold:white);
    type(i>1?'EQUIPPED':'UNEQUIPPED',x+panelWidth-32,h-34,'600 22px Segoe UI','#a8bab7','right',3);
  }
  return cv;
 }
 $('save').onclick=()=>{
   spin(false);
   const a=document.createElement('a');a.download='Sunder-Frogman-'+which+'.png';
   sheet().toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)},'image/png');
 };
 mode('all');redraw();
 return {view,mode,sheet,redraw,get params(){return params}};
})();
