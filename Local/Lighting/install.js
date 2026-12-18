const pref = 'sunder.local.light.1';
const stockDay = applyDayNight, stockWorld = renderWorld;
const modes = ['off','sky','full'];
let state = {enabled:true, choice:'full', atmosphere:true, amount:1, response:true}, active=false, refresh=false, tipTimer;
try {
  const s=JSON.parse(localStorage.getItem(pref));
  if(typeof s?.enabled==='boolean' && ['sky','full'].includes(s.choice)){
    state.enabled=s.enabled;state.choice=s.choice;
    if(typeof s.atmosphere==='boolean')state.atmosphere=s.atmosphere;
    if(typeof s.response==='boolean')state.response=s.response;
    if(Number.isFinite(s.amount))state.amount=clamp(s.amount,.25,1.25);
  }
} catch {}
const mode=()=>state.enabled?state.choice:'off';
const depth=()=>mode()==='full' && DepthLight.available();
function changeActive(on) {
  if(active===on)return;
  active=on;
  if(!on){
    ShadowRig.reset();
    renderer.toneMappingExposure=GFX.exposure;
  }
  refresh=true;
}
// Run the original path first to retain the clock, night threshold, material
// uniforms and special events. Its weather routine only mixes into lighting,
// so it can also attenuate the new inputs without another simulation step.
applyDayNight = function() {
  const h=stockDay();
  changeActive(state.enabled && Number.isFinite(h) && Sky.allowed());
  if(active) {
    Sky.update(h);
    Weather.light();
    Sky.atmosphere();
    Air.update(h,state.atmosphere && depth(),state.amount);
    ShadowRig.update();
  } else Air.frame.active=false;
  ResponseFX.update(active && depth() && state.response);
  return h;
};
renderWorld = function() {
  globalThis.PlayEnvironment?.prepare?.();
  if(refresh && !PerfTest.noShadow){
    renderer.shadowMap.needsUpdate=true;refresh=false;
  }
  if(!active)return stockWorld();
  ShadowRig.beforeRender();
  const rim=GFX.uRim.value, env=scene.environment;
  scene.environment=SkyProbe.tint(env);
  GFX.uRim.value=.235*clamp(hemi.intensity,.06,1);
  try {
    if(!depth())return stockWorld();
    const result=DepthLight.draw(stockWorld);
    if(!DepthLight.available()){
      state.choice='sky';
      select.value='sky';
      select.lastElementChild.disabled=true;
      updatePanel();
    }
    return result;
  } finally { GFX.uRim.value=rim;scene.environment=env; }
};
const row=document.createElement('div');
row.className='row';
row.innerHTML='<label for="localLighting">Lighting</label>'+
  '<select id="localLighting"><option value="off">Original</option><option value="sky">Sun &amp; sky</option>'+
  '<option value="full">Full lighting</option></select>';
const select=row.querySelector('select');
select.title='Sun & sky adjusts sunlight, fill, exposure, shadows and haze. Full lighting adds contact shadows, ambient occlusion and color grading.';
if(!DepthLight.available()){select.lastElementChild.disabled=true;state.choice='sky'}
const locationRow=document.getElementById('localLandscape')?.parentNode.parentNode || document.getElementById('sScale')?.closest('.row');
locationRow?.after(row);
const airRow=document.createElement('div');
airRow.className='row';
airRow.innerHTML='<label style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="localAtmosphere" style="accent-color:var(--gold2);margin:0">Atmosphere</label>'+
  '<input type="range" min="25" max="125" step="5" aria-label="Atmosphere strength" style="accent-color:var(--gold2)" id="airAmount"><output for="airAmount"></output>';
row.after(airRow);
const effectRow=document.createElement('div');
effectRow.className='row';
effectRow.innerHTML='<label style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="localResponse" style="accent-color:var(--gold2);margin:0">World effects</label>'+
  '<small style="color:var(--dim)">Wet surfaces, tracks &amp; wakes</small>';
airRow.after(effectRow);
const effectBox=effectRow.querySelector('input');
function response(on){
  state.response=!!on;
  updatePanel();applyDayNight();save();
}
effectBox.onchange=()=>response(effectBox.checked);
const airBox=airRow.querySelector('input'), strength=airRow.querySelector('input[type=range]'), percent=airRow.querySelector('output');
function updatePanel(){
  effectBox.checked=state.response;
  effectBox.disabled=!depth();
  effectRow.style.opacity=depth()?'1':'.56';
  effectRow.title=depth()?'Wet surfaces, reflections, snow, footprints, moving grass, wakes and firelight':'Select Full lighting to enable world effects';
  airBox.checked=state.atmosphere;
  airBox.disabled=!depth();
  strength.disabled=airBox.disabled || !airBox.checked;
  strength.value=Math.round(100*state.amount);
  percent.value=strength.value+'%';
  airRow.style.opacity=depth()?'1':'.56';
  airRow.title=depth()?'Cloud shadows, sun shafts, mist, moonlight and weather':'Select Full lighting to enable atmosphere';
}
function atmosphere(on) {
  state.atmosphere=!!on;
  updatePanel();applyDayNight();
  save();
}
function save(){try{localStorage.setItem(pref,JSON.stringify(state))}catch{}}
airBox.onchange=()=>atmosphere(airBox.checked);
strength.oninput=()=>{state.amount=Number(strength.value)/100;updatePanel();applyDayNight()};
strength.onchange=save;
updatePanel();
// Keep Resume and the server controls in view on smaller launcher windows.
const fit=document.createElement('style');
fit.textContent=`
  #menu .card {scrollbar-color:#856b44 #171510;scrollbar-width:thin}
  @media (max-height:870px) {
    #menu #mPageSet .row {margin:5px 0}
    #menu #mPageSet h4 {margin-top:11px}
  }
  @media (max-height:788px) {
    #menu .card {padding-top:14px;padding-bottom:14px;max-height:95vh}
    #menu #mPageSet .row {margin:3px 0}
    #menu #mPageSet h4 {margin-top:7px;margin-bottom:4px}
    #menu .btns {margin-top:11px}
  }
`;
document.head.appendChild(fit);
select.value=mode();
function setMode(value) {
  if(!modes.includes(value))return;
  state.enabled=value!=='off';
  if(state.enabled)state.choice=value==='full'&&!DepthLight.available()?'sky':value;
  select.value=mode();
  if(!depth()){DepthLight.release();Air.release()}
  updatePanel();
  applyDayNight();
  save();
}
function enable(value) {setMode(value?state.choice:'off')}
select.onchange=()=>setMode(select.value);
const note=document.createElement('div');
note.style.cssText='position:fixed;top:18%;left:50%;transform:translateX(-50%);background:#19140dec;color:var(--gold2);border:1px solid #887049;padding:7px 18px;border-radius:5px;pointer-events:none;z-index:29;font:15px Georgia,serif;opacity:0;transition:opacity .16s';
document.body.appendChild(note);
(()=>{})(e=>{   // F6, F9 and F10 comparison keys: removed for release
  if((e.code!=='F6'&&e.code!=='F9'&&e.code!=='F10')||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
    Keys.capture||Object.values(Keys.bind).includes(e.code)||e.target?.isContentEditable||
    e.target?.matches?.('input:not([type=checkbox]):not([type=range]),textarea'))return;
  e.preventDefault();
  if(e.repeat)return;
  if(e.code==='F10'){
    if(depth())response(!state.response);
    note.textContent=depth()?'World effects  ·  '+(state.response?'On':'Off'):'World effects require Full lighting';
  }else if(e.code==='F9'){
    if(depth())atmosphere(!state.atmosphere);
    note.textContent=depth()?'Atmosphere  ·  '+(state.atmosphere?percent.value:'Off'):'Atmosphere requires Full lighting';
  }else{
    enable(!state.enabled);
    note.textContent='Lighting  ·  '+select.selectedOptions[0].text;
  }
  note.style.opacity='1';clearTimeout(tipTimer);
  tipTimer=setTimeout(()=>{note.style.opacity='0'},1300);
},true);
globalThis.PlayLighting=Object.freeze({enable,setMode,atmosphere,response,contactPose:Tracks.contactPose,status:()=>({
  enabled:state.enabled,mode:mode(),active,depth:depth()&&active,
  response:state.response,responseActive:ResponseFX.frame.active,wet:ResponseFX.frame.wet,pool:ResponseFX.frame.pool,
  atmosphere:state.atmosphere,amount:state.amount,airActive:Air.frame.active && active && depth()
})});
