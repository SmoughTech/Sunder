// Rainfall is driven by the local client's interpolated precipitation. Keep
// absorption and standing water separate so the shallows drain before the
// last dark patches of timber dry out. Nothing goes into a world save.
const ResponseFX = (() => {
  const frame={active:false,seed:null,actor:null,day:1,time:0,dt:0,
    wet:0,pool:0,rain:0,snow:0};
  let previous=NaN,shown=false;
  function update(enabled) {
    const f=frame, now=Sea.t(), first=f.seed!==World.seed || !Number.isFinite(previous);
    f.dt=first?0:clamp(now-previous,0,.10);
    f.time=previous=now;
    f.actor=me();
    f.day=Sky.phase.day;
    f.active=!!(enabled && Net.deck?.lvl!==1 && !(Net.dive>=.25));
    if(first){ f.seed=World.seed;f.wet=f.pool=0; }
    f.snow=clamp(Weather.cover||0,0,1);
    f.rain=clamp(Weather.rain||0,0,1);
    const heat=.58+.42*f.day+.14*Sky.phase.noon;
    const rain=f.rain*(1-ease(f.snow/.52));
    // Wet in seconds, then darken and drain at different rates in shade,
    // night and sunshine. The comparison switch never resets the weather.
    const drying=(1-rain)*heat;
    f.wet=clamp(f.wet+f.dt*(.34*rain*(1-f.wet)-.012*drying-.052*f.snow),0,1);
    const supply=rain*ease((f.wet-.28)/.52);
    f.pool=clamp(f.pool+f.dt*(.14*supply*(1-f.pool)-.026*drying-.08*f.snow),0,1);
    // Interior shelter also applies with Sun & sky or World effects off.
    if(f.snow>=.001||Weather.snowM?.visible||Weather.rainM?.visible||(f.active&&(f.wet>=.001||f.rain>=.01)))Catchment.update(f);
    Catchment.clip(Weather.snowM,3);
    if(!f.active)Catchment.clip(Weather.rainM,6);
    if(!f.active)hide();
  }
  function prepare(){
    if(!frame.active)return;
    shown=true;
    Breeze.update(frame);
    Tracks.update(frame);
    Wakes.update(frame);
    Surface.prepare(frame);
  }
  function restore(){
    if(!shown)return;
    Surface.restore();
    Wakes.restore();
    Breeze.restore();
  }
  function hide(){
    if(!shown)return;
    restore();
    shown=false;
    Surface.hide();
    Hearth.hide();
    Tracks.hide();
    Wakes.hide();
    Breeze.hide();
  }
  return {update,prepare,restore,hide,frame};
})();
