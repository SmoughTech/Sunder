'use strict';
function makeRenderer(canvas){
  const gl = canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance'});
  if(!gl)throw Error('This machine could not start WebGL. Enable hardware acceleration and reopen the viewer.');
  const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>0?'highp':'mediump';
  const program=(vertex,fragment)=>{
    const p=gl.createProgram();
    function compile(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'precision '+precision+' float;\n'+source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);gl.deleteShader(shader)
    }
    compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);
    gl.bindAttribLocation(p,0,'aPosition');gl.bindAttribLocation(p,1,'aNormal');gl.bindAttribLocation(p,2,'aColor');
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const locations={};
    return {p,at:n=>locations[n]??(locations[n]=gl.getUniformLocation(p,n))};
  };
  const common=`
    uniform vec3 eye,side,up,front,light;
    uniform float scale,aspect,tanFov;
  `;
  const body=program(common+`
    attribute vec3 aPosition,aColor,aNormal;
    varying vec3 vPosition,vColor,vNormal;
    void main() {
      vec3 d=aPosition-eye;
      float depth=dot(front,d);
      gl_Position=vec4(dot(side,d)/(tanFov*aspect),dot(up,d)/tanFov,depth*1.0005-0.06,depth);
      vPosition=aPosition;
      vColor=aColor;
      vNormal=aNormal;
    }`,common+`
    uniform vec3 keyColor,rimColor,fillColor;
    uniform float ghost,wire,lines;
    varying vec3 vPosition,vColor,vNormal;
    void main(){
      if(lines>.5){gl_FragColor=vec4(.79,.92,1.,.66);return;}
      vec3 view=normalize(eye-vPosition);
      vec3 n=normalize(vNormal+vec3(.00001));
      if(dot(n,view)<0.) n=-n;
      float wrap=clamp((dot(n,light)+.18)/1.18,0.,1.);
      float edge=pow(clamp(1.-dot(n,view),0.,1.),3.);
      vec3 rim=normalize(.9*side+.65*up+.76*front);
      float back=max(dot(n,rim),0.);
      float spec=pow(max(dot(n,normalize(view+light)),0.),30.);
      float gloss=clamp(dot(vColor,vec3(.33)),.0,1.);
      float occ=.68+.32*smoothstep(.01,.23,vPosition.y/scale);
      vec3 fill=fillColor*(.72+.28*n.y);
      vec3 lit=(vColor*(fill+keyColor*wrap+rimColor*(.55*back))+
                keyColor*spec*(.024+.075*gloss)+rimColor*(.27*edge+.15*back*back*back))*occ;
      lit=mix(lit,lit*.48+vec3(.015,.019,.023),wire);
      lit+=ghost*vec3(.07,.24,.31)*(.3+edge);
      vec3 tone=lit/(vec3(.91)+lit*.54);
      vec3 color=pow(max(vec3(0.),tone),vec3(.4545));
      gl_FragColor=vec4(color,mix(1.,.68,ghost));
    }`);
  // Project the current geometry along the key light into a small local atlas.
  const shade=program(`
    attribute vec3 aPosition;
    uniform vec3 light;
    uniform float scale;
    varying float opacity;
    void main(){
      vec3 p=aPosition/scale;
      vec2 projected=p.xz-light.xz*p.y/max(light.y,.23);
      gl_Position=vec4(projected/2.,clamp(p.y*.4,-1.,1.),1.);
      opacity=.68-.41*clamp(p.y,0.,1.);
    }`,`
    varying float opacity;
    void main(){gl_FragColor=vec4(opacity,0.,0.,1.);}
  `);
  const stage=program(`
    attribute vec2 aPosition;
    varying vec2 coord;
    void main(){coord=aPosition;gl_Position=vec4(aPosition,0.,1.);}
  `,common+`
    varying vec2 coord;
    uniform sampler2D field;
    uniform vec3 skyTint,stoneTint;
    uniform float pixels,ghost;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    float noise(vec2 p){
      vec2 a=floor(p), f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.)),f.x),f.y);
    }
    float stroke(float d,float w,float aa){return 1.-smoothstep(max(.0,w-aa),w+aa,abs(d));}
    float shadeAt(vec2 p){
      vec2 uv=.5+p*.25;
      float v=texture2D(field,uv,1.3).r*2.;
      vec2 k=vec2(.004,0.);
      v+=texture2D(field,uv+k.xy,1.6).r+texture2D(field,uv-k.xy,1.6).r;
      v+=texture2D(field,uv+k.yx,1.6).r+texture2D(field,uv-k.yx,1.6).r;
      return v/6.;
    }
    void main(){
      vec2 uv=vec2(coord.x*aspect,coord.y);
      vec3 ray=normalize(front+tanFov*(uv.x*side+uv.y*up));
      float mist=clamp(.83-.42*length((uv+vec2(.17,-.05))*vec2(.93,1.18)),0.,1.);
      float shafts=noise(vec2((uv.x-.54*uv.y)*3.,.1))*.25+noise(uv*2.8)*.13;
      vec3 sky=skyTint*(.21+mist*(.77+shafts));
      vec3 p=eye/scale;
      float dist=p.y/max(-ray.y,.0001);
      if(ray.y<-.001 && dist>0. && dist<12.){
        vec2 ground=p.xz+ray.xz*dist;
        float r=length(ground);
        float px=max(.0005,dist*2.*tanFov/pixels);
        float aa=min(.022,px/max(-ray.y,.15));
        float ring=smoothstep(.75-aa,.75+aa,r);
        float angle=atan(ground.y,ground.x);
        float grit=noise(ground*13.)*.12+noise(ground*76.)*.10+noise(ground*290.)*.09;
        float vein=abs(noise(ground*6.+noise(ground*18.)*.12)-.49);
        float cracks=stroke(vein,.008,.02)*.049;
        vec3 stone=stoneTint*(.63+grit-cracks);
        float gap=abs(fract(angle*3.8197186+.5)-.5)*max(r,.001)*.26;
        float cuts=stroke(gap,.0011,px*1.2)*smoothstep(.50,.51,r);
        stone*=1.-.31*cuts;
        float track=stroke(r-.502,.002,aa)+stroke(r-.548,.001,aa)+stroke(r-.702,.002,aa);
        float inlay=stroke(r-.567,.0018,aa)+stroke(r-.679,.0018,aa);
        float diamond=abs(r-.623)+gap*.74;
        inlay+=.80*stroke(diamond-.032,.0017,aa);
        inlay+=.68*stroke(abs(r-.623)+gap*.59,.008,aa);
        stone*=1.-.36*min(1.,track);
        stone+=vec3(.36,.255,.12)*min(1.,inlay)*(.66+.34*noise(ground*60.));
        stone+=stoneTint*.22*stroke(r-.731,.003,aa);
        stone*=1.-.42*ring;
        stone*=1.-.38*stroke(r-.758,.006,aa);
        stone*=1.-.39*exp(-r*r*13.);
        if(r<1.95)stone*=1.-shadeAt(ground)*(1.-ghost*.53);
        float fog=smoothstep(.73,4.2,r);
        sky=mix(stone,sky,fog);
      }
      float vignette=1.-.46*smoothstep(.48,1.66,length(coord));
      gl_FragColor=vec4(sky*vignette+(hash(gl_FragCoord.xy)-.5)*.013,1.);
    }`);
  function upload(target,data,usage){
    const b=gl.createBuffer();
    gl.bindBuffer(target,b);gl.bufferData(target,data,usage);return b
  }
  const quad=upload(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const map=gl.createTexture(),fb=gl.createFramebuffer(),z=gl.createRenderbuffer(),R=512;
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,R,R,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,z);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,R,R);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('The shadow buffer could not be initialized.');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.enableVertexAttribArray(0);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const palettes=[
    [[1.34,1.16,.98],[.41,.65,.98],[.31,.37,.45],[.16,.222,.28],[.21,.242,.26]],
    [[1.88,.76,.22],[1.32,.48,.11],[.33,.26,.25],[.31,.153,.091],[.29,.21,.15]],
    [[.54,.79,1.42],[.44,.84,1.53],[.14,.19,.31],[.108,.18,.28],[.155,.21,.29]]
  ];
  let attrs=[],index,lineIndex,lineCount=0;
  function prepare(m){
    for(const b of [...attrs,index,lineIndex])if(b)gl.deleteBuffer(b);
    attrs=[m.pos,m.normal,m.color].map(a=>upload(gl.ARRAY_BUFFER,a,gl.DYNAMIC_DRAW));
    index=upload(gl.ELEMENT_ARRAY_BUFFER,m.index,gl.STATIC_DRAW);
    const lines=[],seen=new Set(),I=m.index;
    for(let i=0;i<I.length;i+=3) for(let j=0;j<3;j++){
      const u=I[i+j],v=I[i+(j+1)%3],key=Math.min(u,v)*65536+Math.max(u,v);
      if(!seen.has(key)){lines.push(u,v);seen.add(key)}
    }
    lineIndex=upload(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(lines),gl.STATIC_DRAW);lineCount=lines.length;
  }
  function attr(location,b,n=3){
    gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.vertexAttribPointer(location,n,gl.FLOAT,false,0,0)
  }
  function draw(m,camera,style,ghost,wire,animated){
    const width=canvas.width,height=canvas.height;
    const {eye,side,up,front,scale,tanFov}=camera;
    const light=[-side[0]*.64-front[0]*.35,.76,-side[2]*.64-front[2]*.35];
    const [key,rim,fill,sky,stone]=palettes[style];
    const view=(program)=>{
      gl.useProgram(program.p);
      for(const [name,v] of Object.entries({eye,side,up,front,light}))gl.uniform3fv(program.at(name),v);
      gl.uniform1f(program.at('scale'),scale);
      gl.uniform1f(program.at('aspect'),width/height);
      gl.uniform1f(program.at('tanFov'),tanFov);
      gl.uniform1f(program.at('ghost'),ghost?1:0);
    };
    if(animated)[m.pos,m.normal,m.color].forEach((data,i)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,attrs[i]);gl.bufferSubData(gl.ARRAY_BUFFER,0,data)
    });
    function triangles(){gl.drawElements(gl.TRIANGLES,m.index.length,gl.UNSIGNED_SHORT,0)}
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,R,R);
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shade.p);gl.uniform1f(shade.at('scale'),scale);gl.uniform3fv(shade.at('light'),light);
    attr(0,attrs[0]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);triangles();
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
    gl.bindTexture(gl.TEXTURE_2D,map);gl.generateMipmap(gl.TEXTURE_2D);
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
    view(stage);gl.uniform3fv(stage.at('stoneTint'),stone);gl.uniform3fv(stage.at('skyTint'),sky);
    gl.uniform1f(stage.at('pixels'),height);gl.uniform1i(stage.at('field'),0);
    attr(0,quad,2);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
    gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);
    view(body);
    gl.uniform3fv(body.at('keyColor'),key);gl.uniform3fv(body.at('rimColor'),rim);gl.uniform3fv(body.at('fillColor'),fill);
    gl.uniform1f(body.at('wire'),wire?1:0);gl.uniform1f(body.at('lines'),0);
    attr(0,attrs[0]);attr(1,attrs[1]);attr(2,attrs[2]);
    if(wire){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2)}
    if(ghost){
      gl.colorMask(false,false,false,false);triangles();gl.colorMask(true,true,true,true);
      gl.enable(gl.BLEND);
    }
    triangles();
    if(wire){
      gl.disable(gl.POLYGON_OFFSET_FILL);gl.enable(gl.BLEND);
      gl.uniform1f(body.at('lines'),1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lineIndex);
      gl.drawElements(gl.LINES,lineCount,gl.UNSIGNED_SHORT,0)
    }
    gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
  }
  return {draw,prepare};
}
(function mountStudio(){
  const $=id=>document.getElementById(id);
  const stage=$('scene');
  const entries=[
    ['ogre','Ogre',3,'M15 17 7 13l3 12 5 2m26-10 8-4-3 12-5 2M14 15Q18 6 28 6t14 9l-1 20-3 10-10 5-10-5-3-10zM17 20l8 2m14-2-8 2m-6 2-3 6 6 2 6-2-3-6M14 31l3 11 5-4-2-2zm28 0-3 11-5-4 2-2zM22 38q6-4 12 0m-11 4h10'],
    ['abomination','Abomination',3.2,'M12 15 7 5l14 6 11-3 12 9 2 18-10 13-8-3-9 6-7-12-4-13zM14 14l11 5-8 5-7-3m29-1-10 4 8 3 4-4zM15 34l8-3 6 2 11-1-7 8-5-2-7 4zm7-2 1 5m5-3v4m6-5-1 4M27 7l-2 9 5 6-6 8m-5-17 10 1m-3 12 5 1M43 17l6-8v18'],
    ['skeleton','Skeleton',2.1,'M12 25Q7 7 28 7t16 18l-1 10-6 2v7l-9 5-9-5v-7l-6-2zM16 21q3-2 10 2l-3 6-6-1zm24 0q-3-2-10 2l3 6 6-1zM28 29l-3 6h6zM19 39h18m-13-2v7m4-7v8m4-8v7'],
    ['zombie','Zombie',2.1,'M10 19Q15 3 30 7l5 5 4-2 6 10-1 12-5 3-1 10-14 4-9-8 2-6-5-4zM14 19l10-1-1 6-7 2zm17 1 10 1-5 5-5-2zM27 25l-5 5 6 1M20 36l15-3-4 8-8 1zM26 36l1 5m3-6v5M28 7l1 6-5 1 2 6M38 24l1 5 4 1'],
    ['ghost','Ghost',2.1,'M8 46l4-21Q13 10 28 5q15 5 16 20l4 21-10-7-3 10-7-6-7 6-3-10zM17 25l5-10 6-4 6 4 5 10-4 10-7 4-7-4zM20 22l6 3-3 3zm16 0-6 3 3 3zM28 30l-2 4h4z'],
    ['boss','The Crowned One',2.8,'M10 20 6 6l11 8L16 4l8 8 4-10 4 10 8-8-1 10L50 6l-4 14-18 5zM11 25l13 5-3 4-8-4 4 12 7 4V31m21-6-13 5 3 4 8-4-4 12-7 4V31M28 25v26M28 12l-4 5 4 5 4-5z']
  ];
  const crown=entries[5][3],skull=entries[2][3],veil=entries[4][3];
  entries.push(
    ['minotaur','Minotaur',3.5,'M17 13 5 5l1 12 10 8 2 13 5 10h10l5-10 2-13 10-8 1-12-12 8-11-4zM15 20l9 4m17-4-9 4M18 38l6-6h8l6 6M24 39l1 1m7-1-1 1M25 43a4 4 0 1 0 6 0'],
    ['giant','Hill Giant',5.15,'M9 18 19 6h18l10 12-3 17-8 14H20l-8-14zM11 19l14 5-8 2zm34 0-14 5 8 2zM26 26l-4 7h12l-4-7M18 39l4-2 11 2 5-3M19 11l13 4 4-3'],
    ['centaur','Centaur Warlord',3.1,'M10 47l9-9 2-10-6 5-9-5 4-9 9-7-1-9 8 5 9-1 9 6-5 2 9 8-7 1 7 11-7-1 3 9-11 4zM19 12l8 4 7 16-5 11M16 20l4-2M10 27l2-1'],
    ['eye','Watching Eye',3,'M4 25Q28-2 52 25 28 52 4 25ZM17 25a11 11 0 1 0 22 0 11 11 0 1 0-22 0m11-8 3 8-3 8-3-8zM13 34q2 8-5 11m14-6q0 7-5 12m25-17q-2 8 5 11m-14-6q0 7 5 12'],
    ['treant','Elder Treant',6.6,'M18 47 16 25 6 19 4 8l7 7 7 2-1-12 9 11h4l9-11-1 12 7-2 7-7-2 11-10 6-2 22-6-6-4 10-4-10zM19 26l7 3-4 2zm18 0-7 3 4 2zM28 31v7'],
    ['king_crab','King Crab',2.5,'M13 25l7-6h16l7 6-6 14H19zM9 18 4 14 7 4l4 7 7-4-3 10-6 1 4 7M47 18l5-4-3-10-4 7-7-4 3 10 6 1-4 7M15 30 6 33 4 40m13-6-7 6v7m11-8-4 9m24-18 9 3 2 7m-13-6 7 6v7m-11-8 4 9M20 25l5 2m11-2-5 2'],
    ['boss','Black Knight',2.8,crown,'black_knight'],
    ['captain','Pirate Captain',2.1,'M5 18 16 14l5-8h14l5 8 11 4-4 5-5 2v9L30 49h-5L14 34v-9l-5-2zM10 22h36M15 23l23 14M17 28l6 2m7-3h9l-4 6-5-2zM21 39l7-3 7 3'],
    ['boss','Warden of the Deep',2.8,crown,'warden'],
    ['ghost','Pale Warden',2.4,veil,'warden_pale'],
    ['skeleton','Hollow Warden',2.1,skull,'warden_hollow'],
    ['boss','Hungering Warden',2.8,crown,'warden_hunger'],
    ['ogre','Bloated Warden',3,entries[0][3],'warden_bloat'],
    ['ghost','Spectre',2.1,veil,'spectre'],
    ['ghost','Wraith',2.1,veil,'wraith'],
    ['skeleton','Ash Cultist',2.1,skull,'ash_cultist'],
    ['skeleton','Cinder Knight',2.1,skull,'ash_knight']
  );
  const pages=[0,6,14,19,entries.length];
  let page=0;
  const clips={idle:5,walk:1.2,attack:2.4,hurt:1.2,death:3};
  const ns='http://www.w3.org/2000/svg';
  const creatureButtons=entries.map(([id,title,,icon],i)=>{
    const b=document.createElement('button'),svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    p.setAttribute('d',icon);svg.setAttribute('viewBox','0 0 56 56');svg.setAttribute('aria-hidden','true');svg.append(p);
    b.append(svg,document.createTextNode(title));
    b.onclick=()=>select(i);$('creatures').append(b);return b
  });
  function collection(){
    page=Number($('collection').value);
    const first=pages[page],end=pages[page+1];
    $('count').textContent=String(end-first).padStart(2,'0');
    $('creatures').classList.toggle('dense',end-first>6);
    creatureButtons.forEach((b,i)=>{
      b.hidden=i<first||i>=end;
      if(!b.hidden)b.title=entries[i][1]+' ('+(1+i-first)+')'
    });
    document.querySelector('aside').scrollTop=0;
    return first
  }
  $('collection').onchange=()=>{select(collection());$('collection').blur()};
  collection();
  const clipButtons=Object.keys(clips).map(key=>{
    const b=document.createElement('button');
    b.textContent=key[0].toUpperCase()+key.slice(1);
    b.onclick=()=>change(key);$('actions').append(b);return b
  });
  const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const blend=(a,b,k)=>a+(b-a)*k;
  const seconds=t=>t.toFixed(2)+'s';
  const format=n=>n.toLocaleString('en-US');
  const view={yaw:.39,pitch:.167,zoom:1,panX:0,panY:0};
  let engine,model,rigSize,selected=0,action='idle',time=0,lastTime=0,playing=true,animated=true,
      dirty=true,turning=false,wire=false,gesture=null,scheduled=0,contextLost=false;
  function range(id,value,max){
    const element=$(id);
    element.value=String(value);
    element.style.setProperty('--p',clamp(100*value/max,0,100)+'%');
    element.setAttribute('aria-valuetext',id==='scrub'?seconds(value):value+'%')
  }
  function pause(paused){
    playing=!paused;
    $('transportIcon').setAttribute('href',playing?'#i-pause':'#i-play');
    $('play').setAttribute('aria-label',playing?'Pause':'Play');
    if(playing&&time>=clips[action])time=0;
    lastTime=0;wake()
  }
  function scrub(t){
    time=clamp(t,0,clips[action]);range('scrub',time,clips[action]);
    $('current').textContent=seconds(time);animated=true;dirty=true
  }
  function change(next){
    action=next;
    clipButtons.forEach((b,i)=>pressed(b,Object.keys(clips)[i]===next));
    $('scrub').max=String(clips[action]);$('length').textContent=seconds(clips[action]);
    scrub(0);pause(false)
  }
  function reset(){
    Object.assign(view,{yaw:.39,pitch:.167,zoom:1,panX:0,panY:0});
    spin(false);dirty=true;wake()
  }
  function spin(on){
    turning=on;pressed($('spin'),on);wake()
  }
  function report(err){
    $('message').textContent='Could not display this model. '+(err?.message||String(err));
    $('notice').hidden=false;console.error(err);
    playing=false;turning=false;pressed($('spin'),false)
  }
  function select(i){
    if(!engine||contextLost)return;
    try{
      const [key,label,approx]=entries[i],next=BestiaryPose.make(key,entries[i][4]);
      BestiaryPose.demo(next,'idle',0,0);
      if(!next.pos?.length||next.pos.length!==next.normal?.length||next.pos.length!==next.color?.length||
        !(next.index instanceof Uint16Array)||!next.index.length||next.index.length%3)
        throw Error('The local '+label+' mesh is not ready.');
      for(const attr of [next.pos,next.color,next.normal])if(!attr.every(Number.isFinite))throw Error('The mesh has invalid vertices.');
      if(next.index.some(q=>q>=next.pos.length/3))throw Error('The mesh index is out of range.');
      rigSize=bounds(next.pos);
      rigSize.h=clamp(rigSize.y1,approx*.65,approx*1.55);
      engine.prepare(next);model?.dispose?.();model=next;selected=i;
      range('damage',0,100);$('amount').textContent='0%';
      $('title').textContent=label;$('entry').textContent='Plate '+String(i+1).padStart(2,'0');
      $('tris').textContent=format(model.index.length/3);$('verts').textContent=format(model.pos.length/3);
      creatureButtons.forEach((b,n)=>pressed(b,i===n));
      $('notice').hidden=true;reset();change(action)
    }catch(err){report(err)}
  }
  function bounds(p){
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y1=-Infinity;
    for(let i=0;i<p.length;i+=3){
      x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y1=Math.max(y1,p[i+1]);
      z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2])
    }
    return {x0,x1,y1,z0,z1}
  }
  function camera(){
    const scale=rigSize.h,tanFov=Math.tan(17*Math.PI/180);
    const k=action==='death'?clamp((time-.13)/1.6,0,1):0;
    const lying=k*k*(3-2*k);
    const pitch=clamp(view.pitch+lying*.39,-.13,1.38);
    const sin=Math.sin(view.yaw),cos=Math.cos(view.yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    const front=[-sin*cp,-sp,-cos*cp],side=[cos,0,-sin],up=[-sin*sp,cp,-cos*sp];
    const span=Math.max(.57*scale,rigSize.x1-rigSize.x0,rigSize.z1-rigSize.z0);
    const aspect=stage.width/stage.height;
    const framing=action==='attack'?.824:.65;
    const dist=(Math.max(scale*framing,(span+lying*.44*scale)*framing/aspect)/tanFov+span*.2)*view.zoom;
    const b=lying?bounds(model.pos):rigSize;
    const center=[(b.x1+b.x0)*(.26+.24*lying),blend((action==='attack'?.554:.462)*scale,.46*b.y1,lying),(b.z1+b.z0)*(.26+.24*lying)];
    const eye=center.map((v,n)=>v-dist*front[n]+scale*(side[n]*view.panX+up[n]*view.panY));
    eye[1]=Math.max(.045*scale,eye[1]);
    return {front,side,up,eye,scale,tanFov}
  }
  function size(){
    const dpr=Math.min(devicePixelRatio,1.7);
    const w=Math.max(1,Math.round(stage.clientWidth*dpr)),h=Math.max(1,Math.round(stage.clientHeight*dpr));
    if(stage.width!==w||stage.height!==h){stage.width=w;stage.height=h;dirty=true}
  }
  function wake(){
    if(!scheduled&&!document.hidden&&!contextLost&&model)scheduled=requestAnimationFrame(tick)
  }
  function tick(now){
    scheduled=0;
    if(document.hidden||contextLost||!model)return;
    try{
      const dt=lastTime?clamp((now-lastTime)/1000,0,.08):0;lastTime=now;
      if(playing){
        let t=time+dt*Number($('rate').value);
        if(t>=clips[action]){
          if(action==='death'){t=clips.death;pause(true)}
          else t%=clips[action]
        }
        scrub(t)
      }
      if(turning){view.yaw+=.31*dt;dirty=true}
      if(animated)BestiaryPose.demo(model,action,time,Number($('damage').value)/100);
      if(dirty||animated){
        size();engine.draw(model,camera(),Number($('lighting').value),entries[selected][0]==='ghost',wire,animated);
        animated=false;dirty=false
      }
      if(playing||turning)wake();else lastTime=0
    }catch(err){report(err)}
  }
  function rerender(){dirty=true;wake()}
  $('damage').oninput=e=>{
    const x=Number(e.target.value);
    $('amount').textContent=x+'%';range('damage',x,100);animated=true;wake()
  };
  $('scrub').oninput=e=>{pause(true);scrub(Number(e.target.value));wake()};
  function step(delta){pause(true);scrub(time+delta/30);wake()}
  $('back').onclick=()=>step(-1);
  $('forward').onclick=()=>step(1);
  $('play').onclick=()=>pause(playing);
  $('restart').onclick=()=>change(action);
  $('fit').onclick=reset;
  $('mesh').onclick=()=>{wire=!wire;pressed($('mesh'),wire);rerender()};
  $('spin').onclick=()=>spin(!turning);
  $('lighting').onchange=rerender;
  $('full').onclick=async ()=>{
    if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()
  };
  stage.oncontextmenu=e=>e.preventDefault();
  stage.onpointerdown=e=>{
    if(gesture||!model)return;
    stage.setPointerCapture(e.pointerId);spin(false);
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button!==0,...view}
  };
  stage.onpointermove=e=>{
    if(e.pointerId!==gesture?.id)return;
    const dx=(e.clientX-gesture.x)/Math.max(stage.clientHeight,1),dy=(e.clientY-gesture.y)/Math.max(stage.clientHeight,1);
    if(gesture.pan){
      view.panX=clamp(gesture.panX-dx*1.36*view.zoom,-.9,.9);
      view.panY=clamp(gesture.panY+dy*1.36*view.zoom,-.65,.72)
    }else{
      view.yaw=gesture.yaw-dx*4.8;view.pitch=clamp(gesture.pitch+dy*2.65,-.13,1.37)
    }
    rerender()
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
    if(gesture?.id===e.pointerId)gesture=null
  };
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    view.zoom=clamp(view.zoom*Math.exp(e.deltaY*(e.deltaMode===0?.0011:.034)),.23,2.3);
    rerender()
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.target?.matches('select'))return;
    const id={KeyF:'fit',KeyT:'spin',KeyR:'restart',KeyW:'mesh',Space:'play',Comma:'back',Period:'forward'}[e.code];
    if(id){e.preventDefault();if(!e.repeat||id==='back'||id==='forward')$(id).click()}
    else if(/^[1-8]$/.test(e.key)){
      const i=pages[page]+Number(e.key)-1;
      if(i<pages[page+1])select(i)
    }
  });
  document.addEventListener('visibilitychange',()=>{lastTime=0;if(!document.hidden)rerender()});
  window.addEventListener('resize',rerender);
  stage.addEventListener('webglcontextlost',event=>{
    event.preventDefault();contextLost=true;
    $('notice').hidden=false;$('message').textContent='Waiting for the graphics device…'
  });
  function boot(){
    try{
      contextLost=false;engine=makeRenderer(stage);
      if(typeof DreadForge==='undefined'||typeof DreadRig==='undefined')throw Error('The local creature art or rig could not be loaded.');
      select(selected)
    }catch(err){report(err)}
  }
  stage.addEventListener('webglcontextrestored',boot);
  boot()
})();
