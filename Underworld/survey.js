'use strict';
// A trail stores at most one entry per visited cubic metre. Both maps slice
// the edited density itself. Rock outside the miner's survey remains unknown.
window.DeepSurvey=(()=>{
  const {max,min,round,floor,abs,sqrt,hypot,sin,cos,PI}=Math;
  const panel=document.createElement('div');
  panel.id='d-survey';panel.hidden=true;
  panel.innerHTML='<section class="d-plate"><div class="d-maphead"><div><div class="d-over">Hollow Ridge</div><h2>Mine survey</h2></div><div class="d-controls"><button id="d-lower" aria-label="Lower layer">−</button><output id="d-layer"></output><button id="d-higher" aria-label="Raise layer">+</button><button id="d-center">My level</button><button id="d-close-map">Close</button></div></div><canvas width="1720" height="870" aria-label="Horizontal slice and vertical section of explored rock"></canvas></section>';
  (document.getElementById('ridge')||document.body).append(panel);
  const el=n=>panel.querySelector('#d-'+n),cv=panel.querySelector('canvas'),ctx=cv.getContext('2d');
  const cream='#f9ebcf',sand='#dcb67c',muted='#9eafb1',mint='#8de4d2',slate='#273944',ink='#0b131a';
  const N=256,base=32,S=6.25;
  const pic=document.createElement('canvas'),profile=document.createElement('canvas');
  pic.width=profile.width=N;pic.height=N;profile.height=144;
  const signs=[0x111c24,0x544638,0xecd49e,0x3b958c,0x354f61];
  let model,save,player,trail,level=0,meridian=0,angle=0,close;
  const packed=p=>(round(p.x)+32)+64*(round(p.z)+32)+4096*(round(p.y)+28);
  const decode=k=>[(k&63)-32,(k>>12)-28,((k>>6)&63)-32];
  function init(world,data,onClose){
    model=world;save=data;close=onClose;
    panel.querySelector('.d-over').textContent=data.key?'Mine workings  ·  '+data.key:'Hollow Ridge';
    trail=new Set(Array.isArray(save.trail)?save.trail.filter(Number.isInteger):[]);
    if(!Array.isArray(save.trail))save.trail=[];
  }
  function record(p){
    const k=packed(p);
    if(!trail.has(k)){trail.add(k);save.trail.push(k)}
  }
  function mapPixels(section){
    const canvas=section?profile:pic,g=canvas.getContext('2d'),H=canvas.height;
    const img=g.createImageData(N,H),c=img.data,fog=new Uint8Array(N*H),tone=new Uint8Array(N*H);
    for(const entry of trail){
      const [x,y,z]=decode(entry);
      const diff=section?x-meridian:y+1-level;
      if(abs(diff)>4.85)continue;
      const radius=4*sqrt(4.85*4.85-diff*diff),u=(section?base-z:x+base)*4,v=(section?12-y:z+base)*4;
      for(let a=max(0,floor(v-radius));a<min(H,v+radius);a++){
        const r=sqrt(max(0,radius**2-(a-v)**2));
        fog.fill(1,a*N+max(0,round(u-r)),a*N+min(N,round(u+r)))
      }
    }
    const skyline=section?Array.from({length:N},(_,i)=>model.surface(meridian,base-(i+.5)/4)):null;
    for(let j=0,k=0;j<H;j++)for(let i=0;i<N;i++,k++){
      const x=section?meridian:(i+.5)/4-base,y=section?12-(j+.5)/4:level,z=section?base-(i+.5)/4:(j+.5)/4-base;
      const surface=section?skyline[i]:model.surface(x,z);
      if(fog[k]){
        tone[k]=model.density(x,y,z)>0?1:y>surface+.12?4:3
      }else if(section&&y>surface)tone[k]=5;
    }
    for(let j=0,k=0;j<H;j++)for(let i=0;i<N;i++,k++){
      let v=tone[k];
      if(v===1&&[tone[k-1],tone[k+1],tone[k-N],tone[k+N]].some(b=>b===3||b===4))v=2;
      const rgb=v===5?0x0b141b:signs[v],h=v===1&&((i+j)%7<2)?-10:0;
      c[k*4]=(rgb>>16)+h;c[k*4+1]=((rgb>>8)&255)+h;c[k*4+2]=(rgb&255)+h;c[k*4+3]=255
    }
    g.putImageData(img,0,0)
  }
  function line(x,y,a,b,col,width=1,dash=[]){
    ctx.setLineDash(dash);ctx.lineWidth=width;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();ctx.setLineDash([])
  }
  function text(str,x,y,col=cream,size=13,align='left'){
    ctx.textAlign=align;ctx.fillStyle=col;ctx.font='500 '+size+'px "Segoe UI"';ctx.fillText(str,x,y)
  }
  function dot(x,y,c,r=3){
    ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=ink;ctx.stroke()
  }
  function draw(){
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,860,435);
    el('layer').textContent=(level>0?'+':'')+level+' m';
    text('PLAN',6,16,sand,12);text('N ↑',405,16,cream,13,'right');
    text('VERTICAL SECTION',454,16,sand,12);text('Easting  '+meridian.toFixed(1)+' m',854,16,muted,12,'right');
    ctx.drawImage(pic,6,28,400,400);ctx.drawImage(profile,454,28,400,225);
    for(let i=0;i<=8;i++){
      line(6+i*50,28,6+i*50,428,'#b6c7cb26');line(6,28+i*50,406,28+i*50,'#b6c7cb26');
      line(454+i*50,28,454+i*50,253,'#b6c7cb26')
    }
    for(let i=-20;i<=8;i+=4){
      const y=28+(12-i)*S;line(454,y,854,y,i===0?'#e8dcc55c':'#b6c7cb22');text(i+'',446,y+3,muted,10,'right')
    }
    const cursorX=206+S*meridian;
    line(cursorX,28,cursorX,428,'#f8d592cb',1.2,[5,4]);
    line(454,28+(12-level)*S,854,28+(12-level)*S,'#f8d592cb',1.1,[5,4]);
    for(const v of trail){
      const [x,y,z]=decode(v);
      if(abs(level-y-1)<1.6)dot(206+x*S,228+z*S,'#c2f1df',1.27);
      if(abs(meridian-x)<1.3)dot(654-z*S,28+(12-y)*S,'#c2f1df',1.27)
    }
    for(const o of save.lamps){
      if(abs(level-o.y-1)<2.2)dot(206+o.x*S,228+o.z*S,'#f8a455',4);
      if(abs(meridian-o.x)<2.2)dot(654-o.z*S,28+(11-o.y)*S,'#f8a455',4)
    }
    if(save.key&&abs(level-1)<1.6){
      ctx.strokeStyle=sand;ctx.lineWidth=2;ctx.strokeRect(200,222+6*S,12,12)
    }
    const x=206+player.x*S,y=228+player.z*S;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle=cream;ctx.strokeStyle=ink;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(0,3);ctx.lineTo(-6,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    if(abs(meridian-player.x)<1.7)dot(654-player.z*S,28+(11-player.y)*S,cream,5);
    text('S',458,270,muted,11);text('N',852,270,muted,11,'right');
    const count=(save.seen||[]).length;
    text(count+' / '+model.rooms.length+' chambers',454,304,cream,18);
    text(save.cuts.length+' terrain edits',852,304,muted,13,'right');
    const kinds=[['Passage','#3b958c'],save.key?['Lift',sand]:['Surface','#466981'],['Rock','#866a4e'],['Torch','#f8a455'],['Miner',cream]];
    kinds.forEach(([name,c],i)=>{const x=[460,551,642,719,791][i];dot(x,332,c,5);text(name,x+11,336,muted,12)});
    text('Move across the plan to inspect a north–south slice.',454,373,cream,13);
    text('Scroll to change the height of the horizontal slice.',454,395,muted,13);
    text('Grid spacing 8 m    ·    '+(save.key?'Lift':'Camp')+' elevation 0 m',454,417,sand,12)
  }
  function change(v){
    level=max(-23,min(10,round(v)));mapPixels(false);draw()
  }
  function open(p,yaw){
    player=p;angle=yaw;panel.hidden=false;meridian=round(p.x*4)/4;mapPixels(true);change(p.y+1)
  }
  cv.addEventListener('mousemove',evt=>{
    const r=cv.getBoundingClientRect(),x=(evt.clientX-r.left)*860/r.width;
    if(x<6||x>406)return;
    const next=round(((x-206)/S)*4)/4;
    if(next!==meridian){meridian=next;mapPixels(true);draw()}
  });
  panel.addEventListener('wheel',e=>{e.preventDefault();change(level-Math.sign(e.deltaY))},{passive:false});
  el('close-map').onclick=()=>close();
  el('lower').onclick=()=>change(level-1);el('higher').onclick=()=>change(level+1);
  el('center').onclick=()=>open(player,angle);
  function release(){panel.hidden=true;model=save=player=trail=close=null}
  return {init,record,open,release,hide(){panel.hidden=true},get active(){return !panel.hidden}}
})();
