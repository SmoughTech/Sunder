// Town.build runs before the desktop window is ready. Subsequent islands are
// generated on join. Keep additions in the same lifetime as the base town.
const storageKey = 'sunder.local.environment.1';
const settings = {enabled:true, paving:true, houses:true, rivers:true, settlements:true, trails:true, ocean:true, strongholds:true, wildlife:true};
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  for (const k of Object.keys(settings)) if (typeof saved[k] === 'boolean') settings[k] = saved[k];
} catch {}
const places = new Set();
function register(place, roots) {
  if (!place || places.has(place)) return;
  places.add(place);
  Paving.town(place, roots);
  Masonry.town(place, roots);
  const style=Districts[place.id];
  Houses.town(place, roots, style);
  Gateworks.town(place,roots,style);
  Inlay.town(place,roots,style);
  Landmarks.town(place,roots,style);
}
const syncIsle = Town.syncIsle;
Town.syncIsle = function(seed) {
  if (seed === this.isleSeed) return syncIsle.apply(this, arguments);
  const previous = FORTS_C.find(f => f.id === 'isle');
  if (previous) {
    Landmarks.remove(previous);
    Gateworks.remove(previous);
    Inlay.remove(previous);
    Paving.remove(previous);
    Houses.remove(previous);
    places.delete(previous);
  }
  const result = syncIsle.apply(this, arguments);
  const next = FORTS_C.find(f => f.id === 'isle');
  if (next && this.built) {
    const n = scene.children.length;
    register(next, this.isleObjs);
    this.isleObjs.push(...scene.children.slice(n));
  }
  return result;
};
{
  const all = [...scene.children,...Park.children];
  for (const p of [TOWN, ...FORTS_C]) {
    register(p, all.filter(o => Math.abs(o.position.x-p.cx)<p.half*1.65 && Math.abs(o.position.z-p.cz)<p.half*1.65));
  }
}
const panel = document.createElement('div');
panel.innerHTML =
  '<div class="row"><label for="localLandscape">Environment</label>' +
  '<select id="localLandscape"><option value="on">Enhanced</option><option value="off">Original</option></select></div>' +
  '<div class="row" style="display:grid;grid-template-columns:1fr 1fr 1.29fr 1fr;gap:5px;font-size:12px;color:var(--ink)">' +
  [['paving','Paving'],['houses','Houses'],['rivers','Rivers'],['settlements','Towns'],['trails','Trails'],['ocean','Ocean'],['strongholds','Strongholds'],['wildlife','Wildlife']].map(([key,title]) =>
  '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" style="accent-color:var(--gold2)" name="'+key+'">'+title+'</label>').join('')+'</div>';
const select = panel.querySelector('select'), flags = panel.querySelectorAll('input');
const waterSelect = document.getElementById('sWater');
const riverLabel = panel.querySelector('[name=rivers]').parentNode;
const districtLabel=panel.querySelector('[name=settlements]').parentNode;
panel.querySelector('[name=paving]').parentNode.title='Stone paving, brickwork and plaza mosaics';
panel.querySelector('[name=trails]').parentNode.title='Roads, signs, ruins, riverbanks, waystones and docks. Walkable bridges always remain visible.';
panel.querySelector('[name=ocean]').parentNode.title='Ships, harbors and reefs. Select Full water for ocean swells, spray and deck motion.';
const strongholdLabel=panel.querySelector('[name=strongholds]').parentNode;
panel.querySelector('[name=wildlife]').parentNode.title='Animal models, terrain-aware movement and riding.';
strongholdLabel.title='Player buildings, workshops, fortifications and siege effects.';
districtLabel.title='Show local gatehouses and landmarks. The Houses and Paving options control matching roofs and plaza mosaics.';
for(const input of flags)input.style.margin='0';
function showWaterMode() {
  const simple = waterSelect?.value === 'simple';
  riverLabel.lastChild.textContent = 'Rivers';
  riverLabel.title = 'Select Full water to see moving river currents';
  riverLabel.style.opacity = simple ? '.7' : '1';
}
waterSelect?.addEventListener('change',showWaterMode);
document.getElementById('sScale')?.closest('.row')?.after(panel);
function apply(save = true) {
  const on = settings.enabled;
  Paving.enable(on && settings.paving);
  Masonry.enable(on && settings.paving);
  Houses.identity(on && settings.settlements);
  Houses.enable(on && settings.houses);
  Gateworks.enable(on && settings.settlements);
  Inlay.enable(on && settings.settlements && settings.paving);
  Landmarks.enable(on && settings.settlements && settings.houses);
  Watercourse.enable(on && settings.rivers);
  Roads.enable(on && settings.trails);
  Riverbanks.enable(on && settings.trails);
  TrailSites.enable(on && settings.trails);
  for(const system of marineSystems)system.enable(on&&settings.ocean);
  Strongholds.enable(on&&settings.strongholds);
  Wildlife.enable(on&&settings.wildlife);
  select.value = on ? 'on' : 'off';
  for (const input of flags) {
    input.checked = settings[input.name];
    input.disabled = !on;
  }
  panel.lastElementChild.style.opacity = on ? '1' : '.58';
  showWaterMode();
  renderer.shadowMap.needsUpdate = true;
  if (save) try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch {}
}
function enable(on) { settings.enabled = !!on; apply(); }
function settlements(on) { settings.settlements=!!on;apply(); }
function trails(on){settings.trails=!!on;apply()}
const marineSystems=[OceanSurface,Buoyancy,DeckCrew,Sailmaker,Shipwright,Coasts,Reefs,Spindrift];
function ocean(on){settings.ocean=!!on;apply()}
function strongholds(on){settings.strongholds=!!on;apply()}
function wildlife(on){settings.wildlife=!!on;apply()}
function resetOcean(){for(const system of marineSystems)system.reset?.()}
function prepare(){
  Strongholds.update();
  Wildlife.update();
  if(settings.enabled&&settings.ocean){
    OceanSurface.update();
    Coasts.update();
    Reefs.update();
    Spindrift.update();
  }
  Roads.update();
  if(settings.enabled&&settings.trails){ Riverbanks.update(); TrailSites.update(); }
  if(!settings.enabled||!settings.settlements)return;
  Gateworks.update();
  Landmarks.update();
}
// Lighting prepares the animated roofs before its temporary rain materials.
// The environment can also run alone in the standalone renderer.
const priorDraw=renderWorld;
renderWorld=function(){
  if(!globalThis.PlayLighting)prepare();
  const towns=settings.enabled&&settings.settlements,classic=!globalThis.PlayHD;
  try{if(classic)DeckCrew.begin();if(towns)Outposts.prepare();return priorDraw()}
  finally{if(towns)Outposts.restore();if(classic)DeckCrew.end()}
};
select.onchange = () => enable(select.value === 'on');
for (const input of flags) input.onchange = () => { settings[input.name] = input.checked; apply(); };
const tip = document.createElement('div');
tip.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);background:#19140dec;color:var(--gold2);border:1px solid #887049;padding:7px 18px;border-radius:5px;pointer-events:none;z-index:29;font:15px Georgia,serif;opacity:0;transition:opacity .16s';
document.body.appendChild(tip);
let timer;
(() => {})(e => {   // F1-F5 and F7 comparison keys: removed for release
  if (!['F7','F5','F4','F3','F2','F1'].includes(e.code) || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey ||
      Keys.capture || Object.values(Keys.bind).includes(e.code) || e.target?.isContentEditable ||
      e.target?.matches?.('input:not([type=checkbox]):not([type=range]),textarea')) return;
  e.preventDefault();
  if (e.repeat) return;
  if(e.code==='F1'){
    if(settings.enabled)wildlife(!settings.wildlife);
    tip.textContent=settings.enabled?'Wildlife  ·  '+(settings.wildlife?'Enhanced':'Original'):'Wildlife requires Enhanced environment';
  }else if(e.code==='F2'){
    if(settings.enabled)strongholds(!settings.strongholds);
    tip.textContent=settings.enabled?'Strongholds  ·  '+(settings.strongholds?'Enhanced':'Original'):'Strongholds require Enhanced environment';
  }else if(e.code==='F3'){
    if(settings.enabled)ocean(!settings.ocean);
    tip.textContent=settings.enabled?'Ocean  ·  '+(settings.ocean?'Enhanced':'Original'):'Ocean requires Enhanced environment';
  }else if(e.code==='F4'){
    if(settings.enabled)trails(!settings.trails);
    tip.textContent=settings.enabled?'Trails  ·  '+(settings.trails?'Enhanced':'Off'):'Trails require Enhanced environment';
  }else if(e.code==='F5'){
    if(settings.enabled)settlements(!settings.settlements);
    tip.textContent=settings.enabled?'Settlements  ·  '+(settings.settlements?'Regional':'Original'):'Settlements require Enhanced environment';
  }else{
    enable(!settings.enabled);
    tip.textContent = 'Environment  ·  ' + select.selectedOptions[0].text;
  }
  tip.style.opacity = '1';
  clearTimeout(timer);
  timer = setTimeout(() => {tip.style.opacity = '0'}, 1300);
}, true);
apply(false);
globalThis.PlayEnvironment = Object.freeze({ enable, settlements, trails, ocean, resetOcean, prepare,
  strongholds,resetStrongholds:Strongholds.reset,hit:Strongholds.hit,fortStatus:Strongholds.status,
  wildlife,resetWildlife:Wildlife.reset,wildStatus:Wildlife.status,animalFrame:Wildlife.frame,
  reef:Reefs,crew:DeckCrew,routes:SH.trails.routes, weather:Roads.weather,
  status: () => ({...settings, places:places.size, streets:Paving.count()}) });

