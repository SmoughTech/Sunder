// Enhance the existing character form. Its account buttons, create request,
// profile, class selection and saved appearances remain owned by Sunder.
(()=>{
 'use strict';
 const get=id=>document.getElementById(id);
 const panel=get('charsel'),form=get('csNew'),race=get('cRace'),classes=get('cClass');
 if(!panel||!form||!race||!classes||get('csPortrait'))return;
 const grid=form.querySelector('.csgrid'),card=panel.querySelector('.card');
 const [left,right]=grid.children,profile=UI.prof;
 const custom=new Set(['djinn','rat-king','arachnid','gorgon']);
 const known=[...race.querySelectorAll('[data-race]')],proxy=known[0];
 if(!profile||!proxy||!proxy.onclick)return;
 const node=(tag,cls='',label='')=>{
   const el=document.createElement(tag);el.className=cls;el.textContent=label;return el
 };
 // UI.init closes over its palette updater. When the shared roster loads
 // after UI.init, pass each additional id through the same native handler.
 for(const [id,R] of Object.entries(SH.RACES)){
   if(known.some(c=>c.dataset.race===id))continue;
   const chip=node('span','chip',R.name);chip.dataset.race=id;
   chip.onclick=()=>{
     const old=proxy.dataset.race;
     try{proxy.dataset.race=id;proxy.onclick()}
     finally{proxy.dataset.race=old;proxy.classList.toggle('on',old===profile.race)}
   };
   race.append(chip)
 }
 const title=card.querySelector('h1'),originalTitle=title.textContent;
 const portrait=node('section');portrait.id='csPortrait';
 const view=node('div','csView'),caption=node('h2'),tip=node('div','csTurn','Drag to rotate');
 portrait.append(caption,view,tip);grid.prepend(portrait);
 const look=node('section','csLook');
 const label=get('cSkin').parentElement.previousElementSibling;
 for(let part=label;part;){const next=part.nextElementSibling;look.append(part);part=next}
 left.append(look);
 const abilityPanel=node('section','csRacial');right.append(abilityPanel);
 const attrBox=node('div','csAttrs');get('cRaceInfo').after(attrBox);
 const buttons=get('csCreate').parentElement;
 buttons.className='csActions';buttons.prepend(node('span','csRule','Each character keeps its chosen race.'));
 const naming=get('cName').parentElement;naming.querySelector('label').htmlFor='cName';
 const newGroup=node('div','csFeatured');
 for(const id of custom){
   const chip=race.querySelector('[data-race="'+id+'"]');if(chip)newGroup.append(chip)
 }
 race.prepend(newGroup);
 const style=node('style');
 style.textContent=`
 #charsel>.card{overflow:auto;scrollbar-color:#927542 #171411;scrollbar-width:thin}
 #charsel #csSlots{grid-template-columns:repeat(3,minmax(0,1fr))}
 #charsel .cslot{min-height:clamp(122px,19vh,172px)}
 #charsel .cslot.empty{min-height:90px}
 #charsel .cslot .nm{overflow-wrap:anywhere}
 #charsel>.csEditing{width:min(1220px,97vw)!important;padding:18px 22px 15px!important;background:linear-gradient(110deg,#211e18fc,#151411fd 54%,#1d1914fc);border-color:#80663e}
 #charsel .csEditing #csTag{display:none}
 #charsel .csEditing h1{font-size:22px!important;letter-spacing:.11em;margin-bottom:14px!important}
 #charsel .csEditing .csgrid{grid-template-columns:1fr 1.17fr 1fr;gap:clamp(14px,1.8vw,26px)}
 #charsel .csgrid>*{min-width:0}
 #charsel .csgrid .cssec{margin:16px 0 8px;letter-spacing:.17em;color:#e1c790;display:flex;align-items:center;gap:10px}
 #charsel .csgrid .cssec:after{content:"";height:1px;flex:auto;background:linear-gradient(90deg,#d9b25f55,#d9b25f09)}
 #charsel .csgrid>div>.cssec:first-child,#charsel .csgrid .row:first-child{margin-top:0}
 #charsel #cName{min-width:0}
 #charsel #cName:focus{border-color:#c4a267}
 #charsel label{width:56px;font-size:11px}
 #charsel .sw{width:23px;height:23px;box-shadow:0 1px 3px #080707}
 #charsel #cRace,#charsel .csFeatured{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 #charsel .csFeatured{grid-column:1/-1}
 #charsel .csFeatured .chip{background:#26312f;border-color:#536863;color:#d2ece1}
 #charsel #cRace .chip{display:grid;place-items:center;text-align:center;padding:6px 1px;font-size:clamp(11px,1vw,13px);font-weight:500}
 #charsel #cRace .chip:hover,#charsel #cClass .cc:hover{border-color:#ceaf77;color:#ffe3a5}
 #charsel #cRace .chip.on,#charsel #cClass .cc.on{color:#ffdda3;border-color:#dab86f;background:linear-gradient(#4c3c23,#312615);box-shadow:inset 0 0 15px #dfbb7410}
 #charsel .csgrid [tabindex]:focus-visible,#csPortrait:focus-visible{outline:2px solid #f3d998;outline-offset:1px}
 #charsel #cRaceInfo,#charsel #cClassInfo{font:13px/1.42 system-ui;color:#e1dac9;margin-top:10px;padding:0;border:none;background:none}
 #charsel #cClassInfo b,#charsel .csAb b{font:600 15px Georgia;color:#f1d69b}
 #charsel #cClass .cc{display:grid;align-content:center;gap:2px;padding:8px}
 #charsel #cClass .cc b{font-size:15px;font-weight:500}
 #charsel #cClass .cc span{font-size:11px;color:#c6bca4}
 #charsel .csLook .cssec,#charsel .csRacial .cssec{margin-top:14px}
 #charsel .csMods{font-size:12px;color:#c8dcc5;margin-top:5px}
 #charsel .csAttrs{display:grid;grid-template-columns:repeat(6,1fr);margin-top:12px;border:1px solid #d0ab612e;border-radius:3px;padding:6px 0;background:#100f0dc9}
 #charsel .csAttrs span{display:grid;justify-items:center;gap:1px;font-size:10px;color:#baa98e;letter-spacing:.07em}
 #charsel .csAttrs span+span{border-left:1px solid #b892582c}
 #charsel .csAttrs b{font:20px Georgia;color:#f5e4c6}
 #charsel .csAb{margin-top:10px;padding-top:9px;border-top:1px solid #ebce9229;color:#d0c8b6;font:13px/1.4 system-ui}
 #charsel .cssec+.csAb{border-top:none;margin-top:0;padding-top:0}
 #charsel .csAb>div{display:flex;align-items:center;gap:9px;margin-bottom:5px}
 #charsel .csAb small{font-size:11px;color:#bdaf92;margin-left:auto}
 #charsel .csAb kbd{display:inline-block;min-width:24px;padding:3px 5px;border:1px solid #806b47;border-radius:3px;background:#2f281d;color:#f5d795;font:600 12px system-ui;text-align:center}
 #csPortrait{position:relative;display:flex;flex-direction:column;isolation:isolate;min-height:clamp(380px,55vh,560px);border:1px solid #84694085;border-radius:3px;overflow:hidden;background:radial-gradient(ellipse at 52% 44%,#475454 0,#233235 37%,#162024 66%,#101417 100%)}
 #csPortrait:before{content:"";position:absolute;inset:5px;border:1px solid #f7d48c1f;z-index:-1}
 #csPortrait h2{text-align:center;color:#ffe4ad;font:normal 26px Georgia,serif;letter-spacing:.06em;line-height:36px;margin:14px 0 0}
 #csPortrait h2:after{content:"";display:block;height:1px;width:54%;margin:7px auto 0;background:linear-gradient(90deg,transparent,#c49d60,transparent)}
 #csPortrait .csView{flex:auto;position:relative;cursor:grab;touch-action:none}
 #csPortrait .csView:active{cursor:grabbing}
 #csPortrait .csView canvas{width:100%;height:100%;display:block;position:absolute;inset:0}
 #csPortrait .csTurn{text-align:center;font-size:11px;color:#c3bcae;letter-spacing:.08em;margin:3px 0 14px}
 #csPortrait .csTurn:before{content:"‹";margin-right:12px;color:#deb874}
 #csPortrait .csTurn:after{content:"›";margin-left:12px;color:#deb874}
 #charsel .csActions{gap:16px!important;margin-top:14px!important}
 #charsel .csActions .csRule{flex:1;color:#b8ad96;font-size:12px}
 #charsel #csCreate{order:2;padding:11px 26px}
 #charsel .csEditing>div:last-child{margin-top:6px!important}
 @media(max-height:760px),(max-width:1100px){
   #charsel>.csEditing{padding:12px 15px 10px!important}
   #charsel .csEditing h1{margin-bottom:9px!important;font-size:20px!important}
   #charsel .csgrid .cssec{margin:10px 0 6px}
   #charsel .csAb,#charsel #cRaceInfo,#charsel #cClassInfo{font-size:12px;margin-top:6px}
   #charsel #cRace .chip{font-size:11px;padding:4px 0}
   #charsel .chip{font-size:11px;padding:4px 6px}
   #charsel .row{gap:6px;margin:6px 0}
   #charsel .swatches{gap:4px}
   #charsel #cClass .cc{padding:6px 4px}
   #charsel #cClass .cc b{font-size:13px}
   #charsel #cClass .cc span{font-size:10px}
   #charsel .csAttrs{margin-top:8px;padding:4px 0}
   #charsel .csAttrs b{font-size:17px}
   #charsel .csActions{margin-top:9px!important}
   #charsel #csCreate{padding:8px 20px}
 }
 @media(max-width:900px){
   #charsel .csEditing .csgrid{grid-template-columns:.9fr 1.1fr}
   #charsel .csgrid>div:last-child{grid-column:1/-1}
   #charsel #csSlots{grid-template-columns:repeat(2,minmax(0,1fr))}
 }
 @media(max-width:630px){
   #charsel .csEditing .csgrid,#charsel #csSlots{grid-template-columns:minmax(0,1fr)}
   #csPortrait{min-height:340px}
 }`;
 document.head.append(style);

 function describe(target,entry){
   const noteStart=entry.desc.search(/\+\d/);
   const inline=target===get('cRaceInfo')&&noteStart>=0;
   target.textContent=inline?entry.desc.slice(0,noteStart).trim():entry.desc;
   const notes=inline?entry.desc.slice(noteStart):SH.describeMods(entry.mods);
   if(notes)target.append(node('div','csMods',notes))
 }
 function action(id,index){
   const a=SH.ABIL[id],box=node('div','csAb'),head=node('div');
   head.append(node('kbd','',Keys.label('ab'+index)),node('b','',a.name),node('small','',a.cd+' s'));
   box.append(head,document.createTextNode(a.desc));return box
 }
 function detail(){
   const id=profile.race,r=SH.RACES[id],cl=profile.cls;
   caption.textContent=r.name;
   look.classList.toggle('hidden',custom.has(id));
   describe(get('cRaceInfo'),r);
   attrBox.replaceChildren();
   for(const [k,v] of Object.entries(SH.ATTRS)){
     const attr=node('span','',v.short);attr.title=v.name+' — '+v.desc;
     attr.append(node('b','',r.attrs[k]));attrBox.append(attr)
   }
   describe(get('cClassInfo'),SH.CLASSES[cl]);
   get('cClassInfo').append(action(SH.CLASS_ABIL[cl],1));
   abilityPanel.replaceChildren(node('div','cssec','RACIAL ABILITIES'),...r.abil.map((v,i)=>action(v,i+2)));
   for(const el of grid.querySelectorAll('.chip,.cc,.sw')){
     el.tabIndex=0;el.setAttribute('role','button');
     el.setAttribute('aria-pressed',el.classList.contains('on'));
     if(el.classList.contains('sw'))el.setAttribute('aria-label',el.parentNode.previousElementSibling.textContent+' '+(1+[...el.parentNode.children].indexOf(el)))
   }
 }
 let scene,cam,gpu,shadow,stand,subject,signature='',angle=-.32,spin=null,frame=0,last=0,clock=0,box;
 function setup(){
   const T=THREE;
   gpu=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   gfxRenderer(gpu);gpu.setClearColor(0,0);gpu.setPixelRatio(Math.min(2,Math.max(1.25,devicePixelRatio)));
   scene=new T.Scene();scene.environment=makeEnv(gpu);
   scene.add(new T.HemisphereLight(0xfff6e2,0x786865,1.02));
   for(const [rgb,str,x,y,z] of [[0xffe2bf,1.5,3,4,3],[0xb1dbff,1.1,-4,2,2],[0xffca7a,2,-1,2,-3]]){
     const lamp=new T.DirectionalLight(rgb,str);lamp.position.set(x,y,z);scene.add(lamp)
   }
   cam=new T.OrthographicCamera(-1,1,1,-1,.02,60);
   shadow=new T.Group();scene.add(shadow);
   const cv=node('canvas');cv.width=cv.height=128;
   const ctx=cv.getContext('2d'),gr=ctx.createRadialGradient(64,64,1,64,64,64);
   gr.addColorStop(0,'#060909e3');gr.addColorStop(.54,'#090e0e9a');gr.addColorStop(1,'#06090900');ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
   const circle=new T.Mesh(new T.PlaneGeometry(2.2,2.2),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false}));
   circle.rotation.x=-Math.PI/2;shadow.add(circle);
   for(const radius of [.78,.82]){
     const ring=new T.Mesh(new T.RingGeometry(radius,radius+.004,96),new T.MeshBasicMaterial({color:0xf2cb8e,transparent:true,opacity:radius===.78?.42:.18,depthWrite:false}));
     ring.rotation.x=-Math.PI/2;shadow.add(ring)
   }
   stand=new T.Group();scene.add(stand);
   view.append(gpu.domElement)
 }
 function clear(){
   if(subject){stand.remove(subject.root);subject.release();subject=null}
   gpu?.renderLists.dispose();signature=''
 }
 function resize(){
   if(!subject||!view.clientHeight||!view.clientWidth)return;
   const aspect=view.clientWidth/view.clientHeight;
   gpu.setSize(view.clientWidth,view.clientHeight,false);
   const ctr=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
   const spider=profile.race==='arachnid';
   const y=ctr.y,dim=Math.max(size.x,size.z);
   const tilt=spider?.38:.17;
   const h=Math.max((size.y+dim*tilt*.5)*.541,dim*.572/aspect,.25);
   cam.left=-h*aspect;cam.right=h*aspect;cam.top=h;cam.bottom=-h;
   cam.position.set(0,y+8*tilt,8);cam.lookAt(0,y,0);cam.updateProjectionMatrix();
   shadow.scale.setScalar(Math.min(h*aspect,Math.max(size.y*.36,dim*.54)));
   shadow.position.y=box.min.y+.007
 }
 function visible(){return !panel.classList.contains('hidden')&&!form.classList.contains('hidden')}
 function render(now){
   frame=0;
   if(!visible()){clear();return}
   if(!subject)return;
   try{
     if(now-last>=30||spin!==null){
       const dt=Math.min(.066,Math.max(0,(now-last)/1000));last=now;clock+=dt;
       subject.sample('idle',clock/4%1,dt);stand.rotation.y=angle;
       gpu.render(scene,cam)
     }
     frame=requestAnimationFrame(render)
   }catch(err){console.warn('Character portrait',err.message);clear();tip.textContent='Preview unavailable'}
 }
 function refresh(){
   const on=visible();
   card.classList.toggle('csEditing',on);title.textContent=on?'CREATE CHARACTER':originalTitle;
   if(!on){
     cancelAnimationFrame(frame);frame=0;clear();return
   }
   detail();
   const id=profile.race,key=[id,profile.skin,profile.hair,profile.hairStyle,profile.beard].join('/');
   if(signature===key)return;
   clear();
   try{
     if(!gpu)setup();
     subject=globalThis.PlayHD.createRaceModel(id,profile);
     if(!subject)throw new Error('No model for '+id);
     signature=key;clock=0;last=performance.now();tip.textContent='Drag to rotate';
     angle=id==='arachnid'?-.45:id==='centaur'?-.69:-.32;
     subject.sample('idle',0,.016);
     stand.rotation.y=0;stand.add(subject.root);stand.updateMatrixWorld(true);
     box=new THREE.Box3().setFromObject(subject.root);
     resize();
     if(frame)cancelAnimationFrame(frame);
     render(last+32)
   }catch(err){console.warn('Character preview',err.message);clear();gpu?.clear();tip.textContent='Preview unavailable'}
 }
 new ResizeObserver(resize).observe(view);
 view.addEventListener('pointerdown',e=>{spin=e.clientX;view.setPointerCapture(e.pointerId)});
 view.addEventListener('pointermove',e=>{if(spin!==null){angle+=(e.clientX-spin)*.016;spin=e.clientX}});
 view.addEventListener('lostpointercapture',()=>{spin=null});
 portrait.tabIndex=0;portrait.setAttribute('aria-label','Rotate character with arrow keys');
 portrait.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){angle+=e.key==='ArrowLeft'?-.3:.3;e.preventDefault();e.stopPropagation()}};
 grid.addEventListener('keydown',e=>{
   if((e.key==='Enter'||e.key===' ')&&e.target.matches('.chip,.sw,.cc')){e.preventDefault();e.stopPropagation();e.target.click()}
 });
 grid.addEventListener('click',e=>{if(e.target.closest('.chip,.sw,.cc'))refresh()});
 const observer=new MutationObserver(refresh);
 for(const section of [panel,form])observer.observe(section,{attributes:true,attributeFilter:['class']});
 refresh()
})();

