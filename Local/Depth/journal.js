// Mine journal. The trail belongs to this local player. The host continues
// to own the actual floor, lights, ore and edits drawn in the survey.
const mineJournal=(()=>{
  const panel=document.getElementById('d-survey'),css=document.createElement('style');
  css.textContent=`
    #d-survey[hidden]{display:none!important}
    #d-survey{position:fixed;inset:0;display:grid;place-items:center;z-index:2000;pointer-events:auto;
      background:#060707af;color:#efe4cd;cursor:default;font:14px Georgia,serif}
    #d-survey section{background:linear-gradient(125deg,#172529,#10191d);border:1px solid #99825c;
      box-shadow:0 20px 90px #000a,inset 0 0 0 3px #101416;padding:16px 22px 20px;width:min(92vw,141vh,1020px);box-sizing:border-box}
    #d-survey .d-maphead,#d-survey .d-controls{display:flex;align-items:center;justify-content:space-between;gap:10px}
    #d-survey .d-maphead{margin:0 5px 12px;padding-bottom:11px;border-bottom:1px solid #715a3e}
    #d-survey .d-over{color:#e7bd7e;text-transform:uppercase;font:11px Georgia,serif;letter-spacing:1.6px}
    #d-survey h2{color:#f2e1be;letter-spacing:0;font:25px Georgia,serif;margin:2px 0;text-transform:none}
    #d-survey canvas{width:100%;height:auto;display:block;position:static;cursor:crosshair}
    #d-survey output{min-width:52px;text-align:center}
    #d-survey button{color:#f5e6ce;border:1px solid #8e7450;background:#1e2020;
      padding:6px 12px;cursor:pointer;font:14px Georgia,serif}
    #d-survey button:hover{color:#fff5df;background:#483722}
  `;
  document.head.appendChild(css);
  for(const e of ['wheel','mousemove','mousedown','mouseup','click','contextmenu']){
    panel.addEventListener(e,ev=>ev.stopPropagation())
  }
  function hide(){
    if(!DeepSurvey.active)return;
    DeepSurvey.hide();UI.focus();
    if(panel.contains(document.activeElement))document.activeElement.blur()
  }
  function open(s,p,yaw){
    G.uiFocus=true;Net.auto=null;Input.keys={};Input.pressed={};
    Input.lPress=Input.rPress=Input.lDown=Input.rDown=false;
    s.notes.lamps=s.data.lights;
    DeepSurvey.open(p,yaw+Math.PI)
  }
  function enter(s){
    s.memo='sunder.mine.journal.'+s.data.seed+'.'+s.data.key;
    let saved;
    try{saved=JSON.parse(localStorage.getItem(s.memo))}catch{}
    s.notes={key:s.data.key,cuts:s.data.cuts,lamps:s.data.lights,
      trail:Array.isArray(saved?.trail)?saved.trail:[],seen:Array.isArray(saved?.seen)?saved.seen:[]};
    s.written=s.notes.trail.length;
    DeepSurvey.init(s.rock,s.notes,hide)
  }
  function save(s){
    if(!s.notes)return;
    const {seen,trail}=s.notes;
    try{localStorage.setItem(s.memo,JSON.stringify({seen,trail}))}catch{}
    s.written=trail.length
  }
  function record(s,p){
    if(!p.grounded||DeepSurvey.active)return;
    DeepSurvey.record(p);
    const {trail,seen}=s.notes;
    if(s.last===trail.length)return;
    s.last=trail.length;
    for(let i=0;i<s.rock.rooms.length;i++){
      const r=s.rock.rooms[i];
      if(Math.abs(p.y-r.y)<2&&Math.hypot((p.x-r.x)/r.rx,(p.z-r.z)/r.rz)<.89&&!seen.includes(i))seen.push(i)
    }
    if(trail.length-s.written>12)save(s)
  }
  function leave(s){save(s);hide();DeepSurvey.release()}
  return {enter,open,record,hide,leave}
})();
