'use strict';
// The moving spine supplies the hip frame. The shoulder girdle counterturns
// against the coil, and the head keeps a separate target through each action.
window.Gorgon=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,{PI,sin,cos,min,max,pow,abs}=Math,tau=PI*2;
 const {ball,patch,paint,curve,merge,loops,star,gleam}=Celestial,{loft,band,leaf,path,pin}=HDKit;
 const clamp=x=>min(1,max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c));
 const node=(p,name)=>{const o=new T.Group();o.name=name;p.add(o);return o};
 function build(g){
   const root=new T.Group();root.name='Gorgon';
   const segs={},c={segs,sc:1,weaponObj:g.main?node(root,'Main hand'):null,offObj:g.off?node(root,'Off hand'):null};
   for(const name of ['torso','head','uArmR','fArmR','uArmL','fArmL'])segs[name]=node(root,name);
   const head=segs.head,torso=segs.torso;
   const normal=!g.torso,toga=paint(0x462759,.67,.08),silk=paint(0x7d416e,.47,.17),dark=paint(0x162435,.41,.34),
   verdigris=paint(0x126159,.36,.49),jade=paint(0x317d6e,.45,.11),skin=paint(0x65ac90,.578,.043),
   gold=paint(0xebae4c,.315,.78),glint=paint(0xffda86,.26,.723),bronze=paint(0x8e4525,.364,.61),
   gem=paint(0x903db1,.23,.345,0x6811a9,.345),pearl=paint(0xffffc4,.258,.12);
   for(const a of [toga,silk,dark,verdigris,jade,skin,gold,glint,bronze])a.side=T.DoubleSide;
   const form=loft([[-.073,.203,.193],[.025,.197,.189],[.082,.182,.163],[.133,.149,.121],[.192,.122,.105],[.262,.133,.11],[.324,.16,.133,.01],[.393,.178,.148,.012],[.427,.19,.131,.006],[.474,.196,.112],[.496,.184,.102],[.52,.123,.086],[.543,.081,.072],[.59,.065,.063,.001],[.646,.071,.069,.009],[.697,.078,.078,.01]]);
   const shell=(p,col,shape,lo,hi,d=0,n=40,h=12)=>patch(p,col,n,h,(u,t)=>shape(tau*u,lo+t*(hi-lo),d),true);
   // These surfaces are cut under plate so no second cuirass shows through.
   shell(torso,skin,form,.416,.69,0,44,20);
   if(!normal)shell(torso,toga,form,-.033,.438,.002,48,30);
   if(normal){
    shell(torso,toga,form,.027,.443,.002,48,30);
    for(const y of [.001,.087])patch(torso,bronze,48,2,(u,t)=>form(u*tau,y,.028-t*.067),true);
    const flute=(a,u,d=0)=>{
     const y=.158+.161*u+.016*u*cos(2*a);
     return form(a,y,.008+.011*sin(u*PI)+d)
    };
    patch(torso,dark,56,14,(u,t)=>flute(u*tau,t),true);
    for(let i=0;i<16;i++){
      const a=(i+.5)*PI/8;
      patch(torso,i%2?verdigris:jade,7,12,(v,t)=>flute(a+(v-.5)*(.373-.107*sin(t*PI))+.112*sin(PI*t),t,.003+.006*sin(v*PI)));
      path(torso,bronze,t=>flute(a+.174+.112*sin(PI*t),t,.007),.0025,13)
    }
    for(const t of [0,.082,.94,1])path(torso,t===0||t===1?glint:gold,u=>flute(u*tau,t,.005),.0045,56);
    // Crossed and finely pleated mantle with mirrored swept hems.
    for(const s of [-1,1]){
      const wrap=(u,v,d=0)=>{
        const a=s*(u*3.86-.658),edge=pow(max(0,cos(a)),4);
        const high=.465-.092*edge+.053*sin(a*s),low=.283+.036*cos(a*2)-.02*edge;
        const y=low+(high-low)*v;
        return form(a,y,.008+(s>0?.005:0)+.006*sin(PI*v)+.006*cos(32*v+3*u)*sin(PI*v)+d)
      };
      patch(torso,s>0?silk:toga,45,24,wrap);
      for(const v of [.02,.95,1])path(torso,v===1?glint:gold,t=>wrap(t,v,.002),.003,43);
      const drape=(u,t,d=0)=>{
        const a=s*(.3+u*1.253+.159*t),y=.127-t*(.17-.088*u+.028*cos(u*PI*3));
        return form(a,y,.035+.008*sin(21*u)+.014*t+d)
      };
      patch(torso,toga,34,10,drape);
      for(const t of [1,.925])path(torso,t===1?gold:bronze,u=>drape(u,t,.003),.0039,37)
    }
    // High pectoral collar, lotus lames, trailing gold drops and center stone.
    const collar=(a,t,d=0)=>form(a,.565-t*(.068+.097*max(0,cos(a))**4),.014+.012*sin(t*PI)+d);
    patch(torso,bronze,72,16,(u,t)=>collar(u*tau,t),true);
    for(let j=-14;j<=14;j++){
      const a=j*tau/29;
      patch(torso,j%3===0?verdigris:gold,7,12,(u,t)=>collar(a+(u-.5)*.193,.111+t*.809,.003*sin(PI*u)+.002));
      pin(torso,j%3===0?pearl:bronze,collar(a,.836,.009),.0043)
    }
    for(const u of [0,.073,.952,1])path(torso,u>.08?gold:glint,t=>collar(t*tau,u,.003),.0035,70);
    for(const s of [-1,1])for(let j=0;j<4;j++){
       const a=s*(.282+j*.187),p=collar(a,.987,.003),q=form(a,p[1]-.048+.005*j,.029);
       curve(torso,gold,[p,form(a,p[1]-.013,.036),q],.0019,6,4);
       ball(torso,glint,q,[.006,.011,.006],8)
    }
    for(const [y,w] of [[.042,.083],[.122,.054]]){
      band(torso,bronze,form,y,w,.026);band(torso,dark,form,y,w*.74,.029);
      for(const i of [-1,1])band(torso,gold,form,y+w*i*.42,.008,.032);
      for(let j=0;j<28;j++){
       const a=(j+.5)*tau/28;
       if(y>.1)pin(torso,gold,form(a,y,.034),.006);
       else{
        const f=t=>form(a+.084*sin(t*tau),y+.018*cos(t*tau),.034);
        path(torso,gold,f,.0023,12);pin(torso,glint,form(a,y,.034),.006)
       }
      }
    }
    for(const [y,r,d] of [[.44,.044,.043],[.084,.064,.047]]){
      const at=form(0,y,d),z=at[2];
      ball(torso,bronze,at,[r,r,.02],18);star(torso,gold,[0,y,z+.009],r*1.31,.621,.008,8);
      loops(torso,glint,[0,y,z+.018],r*.746,.004);
      ball(torso,gem,[0,y,z+.017],[r*.405,r*.673,r*.379],12);
      pin(torso,pearl,[-r*.091,y+r*.31,z+.017+r*.329],.0041)
    }
    for(const s of [-1,1])for(let k=0;k<2;k++){
      const fn=t=>{const a=s*(.115+1.34*t),y=.056-(.095+k*.052)*sin(PI*t)-.023*t;
       const pt=form(a,y,.071);pt[1]=y;return pt};
      path(torso,gold,fn,.0026,29);for(let j=1;j<15;j++)pin(torso,j%3?gold:gem,fn(j/15),.0048)
    }
   }
   merge(torso);
   for(const s of [-1,1]){
    const side=s>0?'L':'R';
    for(const fore of [false,true]){
      const group=segs[(fore?'fArm':'uArm')+side];
      const shape=loft(fore?[[0,.046,.046],[.056,.055,.051],[.112,.05,.046],[.209,.033,.033],[.28,.029,.026]]:
      [[-.023,.056,.056],[.02,.073,.069],[.075,.065,.066],[.147,.058,.052],[.211,.049,.047],[.281,.044,.044]]);
      shell(group,skin,shape,0,.28,0,24,18);
      const r=fore?.045:.068;ball(group,skin,[0,.008,0],[r,r,r],19);
      if(!fore)ball(group,skin,[0,.274,0],[.046,.048,.047],15);
      if(!g.arms){
       for(let j=0;j<4;j++)for(let i=0;i<3;i++){
        const a=s*(1.46+.43*(i-1)+.16*(j%2)),y=.024+.019*j;
        leaf(group,i===1?jade:j%2?verdigris:gold,shape(a,y,.001),shape(a,y+.031,.005),.009,[sin(a),0,cos(a)],.0045)
       }
       if(fore){
        shell(group,dark,shape,.108,.24,.005);
        for(const t of [.111,.128,.223,.239])band(group,gold,shape,t,.012,.009);
        for(let j=0;j<8;j++){
         const a=tau*j/8;
         path(group,gold,t=>shape(a+.273*sin(t*tau),.127+t*.095,.009),.0026,17);
         pin(group,glint,shape(a,.174,.012),.0053)
        }
       }else{
        for(let j=0;j<2;j++)path(group,gold,t=>shape(t*tau,.115+.061*t+.027*j,.005),.007,38);
        band(group,bronze,shape,.187,.021,.004);
        band(group,glint,shape,.187,.008,.008)
       }
      }
      merge(group)
    }
   }
   const expression=GorgonFace.build(head),serpents=Serpents.build(head),coil=GorgonCoil.build(root);
   return {root,id:'gorgon',gear:g,c,serpents,coil,expression}
 }


 const up=new V(0,1,0),pt=new V(),dir=new V();
 function sample(m,clip,t,seconds,dt){
   const {hip,yaw,pitch,roll}=m.coil.pose(clip,t,seconds,dt);
   const a=t*tau,step=clip==='walk'||clip==='run',rush=clip==='run',air=clip==='jump'?pulse(t,.14,.38,.575,.88):0;
   const tension=clip==='attack'?pulse(t,.014,.271,.29,.493):0,thrust=clip==='attack'?pulse(t,.296,.498,.54,.979):0;
   const stare=clip==='cast'?pulse(t,.043,.369,.614,.97):0,hold=clip==='guard'?pulse(t,0,.274,.748,.993):0;
   const call=clip==='wave'?pulse(t,.04,.289,.748,.97):0;
   const {c}=m,{torso,head}=c.segs;
   torso.position.copy(hip);
   // The torso turns as the leading coil loads. The head counterturns to
   // keep the gaze steady while the moving crown trails the change.
   const twist=yaw+(step?(rush?.108:.052)*sin(a+.37):.058*sin(a-.4))+.341*tension-.27*thrust-.21*hold+.112*call;
   torso.rotation.set(pitch+.047*thrust,twist,roll,'YXZ');
   const move=(dest,x,y,z)=>dest.set(x,y,z).applyQuaternion(torso.quaternion).add(hip);
   move(head.position,step?.016*sin(a-.24):0,.742+(step?-.009*cos(2*a-.832):.007*sin(a)),step&&rush?.071:.029);
   const seek=clip==='idle'?.236*(pulse(t,.06,.217,.373,.49)-.83*pulse(t,.556,.728,.809,.983)):0;
   head.rotation.set(.034*sin(2*a-.3)+.04*hold+.114*stare-.064*tension+.072*thrust,
     .319*twist+.063*sin(a+.5)+seek-.109*call,.4*roll+.055*sin(a-.553)+.086*call,'YXZ');
   if(step){
    head.rotation.set((rush?.074:.009)+.018*cos(2*a-.86),.374*yaw+.021*cos(a+2.47),.265*roll-.027*sin(a-.26),'YXZ')
   }
   m.expression(clip,t,seconds,dt);
   for(const sign of [-1,1]){
     const s=sign>0?'L':'R',U=c.segs['uArm'+s],F=c.segs['fArm'+s],left=s==='L';
     const gesture=left?call:0,hurl=left?.27*thrust:thrust;
     const flow=sin(a-.58+sign*1.271),sweep=.023*flow;
     move(U.position,sign*.198,.457,.002);
     const ux=.123+.02*flow+.099*air+.118*stare+.077*gesture+.065*hold,
      uy=-.248+.163*gesture+.122*stare+.171*hurl+.078*hold,
      uz=-.055+sweep+.13*hold+.116*stare+.347*hurl-.156*tension;
     // A loose, lateral balance gesture at a slither becomes a tucked
     // elbow and forward forearm at speed. The wrist follows the elbow.
     const reach=-sign*cos(a+.683),trail=-sign*cos(a+.189);
     if(step)dir.set(sign*((rush?.098:.136)+.026*trail),
       (rush?-.209:-.249)+.024*reach,(rush?-.106:-.038)+(rush?.116:.083)*reach);
     else dir.set(sign*ux,uy,uz);
     dir.setLength(.28).applyQuaternion(torso.quaternion);
     U.quaternion.setFromUnitVectors(up,pt.copy(dir).normalize());
     F.position.copy(U.position).add(dir);
     const vx=.069+.024*cos(a+sign)+.104*stare-.156*gesture+.109*gesture*sin(a*3)-.094*hold-.142*hurl;
     const vy=-.187+.056*flow+.19*air+.42*gesture+.296*stare+.373*hold+.148*hurl+.23*tension;
     const vz=.154+sweep*.41+.17*hurl+hold*.075+.058*stare;
     if(step)dir.set(sign*((rush?.005:.059)-.073*trail),
       (rush?-.021:-.152)+(rush?.092:.072)*trail,(rush?.269:.22)+.029*reach);
     else dir.set(sign*vx,vy,vz);
     dir.normalize().applyQuaternion(torso.quaternion);
     F.quaternion.setFromUnitVectors(up,dir);
     if(left&&m.gearFX.focus&&c.offObj)c.offObj.position.copy(F.position).addScaledVector(dir,.297);
   }
 }
 return {build,sample}
})();
