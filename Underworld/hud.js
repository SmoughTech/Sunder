'use strict';
window.DeepHUD=(()=>{
  const $=n=>document.getElementById('d-'+n),root=document.getElementById('ridge');
  const icon=(id,tint)=>'<svg style="color:'+tint+'"><use href="#d-'+id+'"/></svg>';
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
  const label=(name,str)=>{if($(name).textContent!==str)$(name).textContent=str};
  const modeIds=['level','down','up','pick','fire'];
  const names=['Level','Down','Up','Sculpt','Torch'];
  const hues=['#efa35e','#c8d2df','#a7a29c','#d7896c','#9fd5eb','#72ebce','#c9a2fc'];
  const goods=['copper','tin','coal','iron','titanium','mythril','star'];
  const help=['Cut a level passage into a wall','Cut a ramp downward','Cut a ramp upward through rock','Carve the ground or a wall under the cursor','Place or collect a torch nearby'];
  const heading=$('heading').getContext('2d');
  const state={paused:false,mode:0,hide:false};
  let pending,lastYaw=null;
  function compass(yaw){
    if(lastYaw!==null&&Math.abs(lastYaw-yaw)<.001)return;
    const c=heading;lastYaw=yaw;
    const a=-yaw*180/Math.PI;
    c.save();c.clearRect(0,0,640,92);c.translate(320,0);
    c.font='600 24px Segoe UI';c.textAlign='center';
    c.fillStyle='#f4c579';c.beginPath();c.moveTo(-8,5);c.lineTo(8,5);c.lineTo(0,15);c.closePath();c.fill();
    for(let i=Math.floor(a/5)*5-60;i<a+61;i+=5){
      const x=(i-a)*5.25;c.globalAlpha=Math.max(0,Math.min(1,1.7-Math.abs(x)/175));
      c.fillStyle=i%90===0?'#ffde99':'#f5eddb';c.fillRect(x-1,24,2,i%15===0?14:7);
      if(i%45===0)c.fillText(['N','NE','E','SE','S','SW','W','NW'][((i/45)%8+8)%8],x,70)
    }
    c.restore()
  }
  function notify(str,duration=2300){
    clearTimeout(pending);$('notice').textContent=str;$('notice').style.opacity='1';
    pending=setTimeout(()=>$('notice').style.opacity='0',duration)
  }
  function mode(i){
    state.mode=i;
    for(const [idx,el] of [...$('tools').children].entries())if(idx<4)press(el,idx===i);
    notify(help[i],1450)
  }
  function toggle(open=!state.paused){
    satchel(false);
    state.paused=open;$('veil').hidden=!open;$('warn').hidden=true;
    label('new','New ridge');
    root.classList.toggle('quiet',state.hide&&!open);
    if(!open&&document.activeElement)document.activeElement.blur()
  }
  function satchel(open=$('bag-list').hidden){
    $('bag-list').hidden=!open;
    $('stock').setAttribute('aria-expanded',String(open));
    $('stock').blur()
  }
  function attach(actions){
    modeIds.forEach((n,i)=>{
      const b=document.createElement('button');
      b.title=help[i];b.dataset.key=i<4?i+1:'T';
      b.innerHTML=icon(n,'inherit')+names[i];
      b.onclick=()=>{b.blur();if(i===4)actions.lamp();else actions.mode(i)};
      if(i!==4)press(b,i===0);
      $('tools').append(b)
    });
    $('stock').onclick=()=>satchel();
    $('bag-list').innerHTML=goods.map((g,i)=>'<span>'+icon(i>3?'crystal':'stone',hues[i])+
      SH.ORES[g].name+'<b id="d-count-'+g+'">0</b></span>').join('');
    for(const r of DeepMiner.races){
      if(!SH.RACES[r])continue;
      $('race').add(new Option(SH.RACES[r].name,r))
    }
    $('race').onchange=e=>{actions.race(e.target.value);e.target.blur()};
    $('sound').onchange=e=>actions.mute(!e.target.checked);
    $('new').onclick=()=>{
      if($('warn').hidden){$('warn').hidden=false;label('new','Archive & start');return}
      actions.fresh()
    };
    $('resume').onclick=$('pause').onclick=actions.toggle;
    $('return').onclick=()=>{actions.home();actions.toggle()};
    $('exit').onclick=actions.quit
  }
  function stock(save){
    const counts={};let total=0;
    for(const piece of Object.values(save.ore))if(piece.collected){
      counts[piece.item]=(counts[piece.item]||0)+1;total++
    }
    for(const g of goods){
      const n=counts[SH.ORES[g].item]||0;
      label('count-'+g,String(n));$('count-'+g).classList.toggle('empty',!n)
    }
    label('total',String(total));
    label('seed','Seed '+save.seed.toString(16).toUpperCase()+'   ·   '+save.cuts.length+' edits');
    $('race').value=save.race;$('sound').checked=!save.muted
  }
  function update(p,a,lighting,save,locked,loose){
    compass(G.camYaw||0);
    const d=lighting.depth,underground=lighting.roof||d>2;
    root.style.setProperty('--shade',(.13+lighting.shade*.54).toFixed(2));
    const geode=Math.hypot(p.x,p.z+7)<4.8&&underground&&p.y>-2&&p.y<2;
    label('zone',geode?'Crystal gallery':underground?p.y< -14?'The Long Dark':p.y< -5?'Iron galleries':'Upper workings':'Hollow Ridge');
    label('depth',(d>.35?d.toFixed(1)+' m down':'Surface')+(locked?'  ·  Cutaway':''));
    let text='';
    if(loose)text='F   ·   Collect '+SH.ORES[SH.ORE_OF_ITEM[loose]].name;
    else if(a.ore)text=SH.ORES[a.ore.kind].name+'   ·   Left click to chip';
    else if(Math.abs(p.x)>30.6||Math.abs(p.z)>30.6)text='Edge of the survey';
    else if(!save.cuts.length&&!a.ok&&p.z>2&&state.mode===0)text='Walk north to the ridge  ·  WASD';
    else if(!save.cuts.length&&a.ok&&state.mode===0)text='Hold left click to tunnel  ·  W to advance';
    else if(a.ok)text=(a.edit.fill?'Backfill':a.kind[0].toUpperCase()+a.kind.slice(1))+'   ·   '+Math.hypot(p.x-a.point.x,p.z-a.point.z).toFixed(1)+' m';
    else if(a.msg&&a.msg!=='No wall in reach'&&p.grounded)text=a.msg;
    label('context',text)
  }
  function saveLabel(str){label('save',str)}
  function load(str=''){label('progress',str);$('loading').hidden=!str}
  function hide(){state.hide=!state.hide;root.classList.toggle('quiet',state.hide)}
  return {attach,state,toggle,stock,mode,notify,load,saveLabel,update,hide,satchel}
})();
