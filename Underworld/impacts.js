// The prospecting range. Shards collide with the freshly cut volume, including
// overhead rock. A small number of the actual contacts trigger the loose stones.
window.DeepImpact = (() => {
  'use strict';
  const T = THREE;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function random(seed) {
    let s = seed | 0 || 28577;
    return (a = 0, b = 1) => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return a + (b - a) * ((s >>> 0) / 4294967296);
    };
  }

  // Fracture, vein, dust, hot chips, dominant resonance of the pick.
  const ores = {
    grass:   [0x594832, 0x739247, 0xb9a575, 0, 0],
    soil:    [0x6a4631, 0x956642, 0xc79769, 0, 0],
    stone:   [0x726c65, 0xb1a498, 0xc7bfb1, 0xffad5e, 1130],
    copper:  [0x785548, 0xf29359, 0xd69b70, 0xff823c, 1480],
    iron:    [0x514e51, 0xb97a52, 0xab9280, 0xffcf77, 1890],
    crystal: [0x237c83, 0x72eedb, 0x88d5cc, 0x65fff1, 2210],
    bedrock: [0x4c4853, 0x837c8f, 0x9c95a8, 0xffc468, 2420]
  };
  const ore = key => Object.hasOwnProperty.call(ores, key) ? ores[key] : ores.stone;

  // A single noisy, feathered mask, rotated and scaled independently on each puff.
  function makeCloud() {
    const w = 64, data = new Uint8Array(w * w * 4);
    for (let i = 0; i < w*w; ++i) {
      const x = (i%w+.5)/32-1, y = ((i>>6)+.5)/32-1;
      const d = Math.hypot(x, y), t = Math.atan2(y,x);
      const swirl = .86 + .07*Math.cos(5*t+.7) + .045*Math.sin(7*t+d*4);
      const mist = .82 + .1*Math.sin(x*11+y*4) * Math.cos(y*17-x*4)
                       + .08*Math.sin(x*24-y*9) * Math.cos(y*32+x*8);
      const a = clamp(1 - d/swirl, 0, 1);
      data.set([255,255,255,255 * a*a*(3-2*a) * mist], i*4);
    }
    const tex = new T.DataTexture(data,w,w);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function create(scene, rock, seed) {
    const range = random(seed ^ 0x9b5213), audio = sound(seed);
    const tex = makeCloud();
    const puffs = new T.ShaderMaterial({
      uniforms: {puff:{value:tex}},
      transparent:true, depthWrite:false, clipping:true,
      vertexShader:`
        #include <clipping_planes_pars_vertex>
        varying vec2 st;
        varying vec4 tint;
        void main(){
          vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz,1.);
          vec3 a = instanceMatrix[0].xyz;
          mvPosition.xy += mat2(a.x,a.y,-a.y,a.x)*position.xy;
          gl_Position = projectionMatrix * mvPosition;
          tint = vec4(instanceMatrix[1].rgb,a.z);
          st = uv;
          #include <clipping_planes_vertex>
        }`,
      fragmentShader:`
        #include <clipping_planes_pars_fragment>
        uniform sampler2D puff;
        varying vec2 st;
        varying vec4 tint;
        void main(){
          #include <clipping_planes_fragment>
          gl_FragColor = texture2D(puff,st)*tint;
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    const root = new T.Group();
    root.name = 'Pick impacts';
    scene.add(root);
    function pool(count, geo, mat, name, colors = true) {
      const mesh = new T.InstancedMesh(geo,mat,count);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (colors) {
        mesh.setColorAt(0, new T.Color());
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      }
      mesh.count = 0;
      mesh.visible = false;
      root.add(mesh);
      const items = Array.from({length:count}, () => ({
        p:new T.Vector3(), v:new T.Vector3(), color:new T.Color(), life:0
      }));
      let slot = 0;
      return {mesh, items, take(pos, life, color) {
        const b = items[slot++ % count];
        b.p.copy(pos); b.color.setHex(color);
        b.life = b.duration = life;
        b.a = range(-3,3); b.spin = range(-10,10);
        return b;
      }};
    }
    const flake = new T.IcosahedronGeometry(1,0), attr = flake.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
      const k = .92 + .22*Math.sin(17*x + 6*y + z*9);
      attr.setXYZ(i, k*x + y*.33, k*y, k*z*.73);
    }
    flake.computeVertexNormals();
    const chips = pool(96,flake,new T.MeshLambertMaterial(),'Fresh chips');
    const dust = pool(48,new T.PlaneGeometry(2,2),puffs,'Rock flour',false);
    const glow = pool(64,new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }),'Hot flecks');
    dust.mesh.renderOrder = 2;
    glow.mesh.renderOrder = 3;
    const n = new T.Vector3(), m = new T.Matrix4(), tmp = new T.Object3D();
    const up = new T.Vector3(0,1,0), dir = new T.Vector3(), tint = new T.Color();
    const listener = new T.Vector3();
    let under = 0, disposed = false, clink = 0;

    function hit(point, normal, material, fill) {
      if (disposed) return;
      const [base, accent, dustHue, spark, ring] = ore(material);
      const hard = !!ring && !fill, rich = hard && material !== 'stone';
      const locked = material === 'bedrock' && !fill;
      n.copy(normal);
      if (n.lengthSq() < .0001) n.copy(up); else n.normalize();
      const count = locked ? 3 : fill ? 9 : hard ? 18 : 14;
      for (let i = 0; i < count; ++i) {
        const b = chips.take(point,range(.61,1.42),range() < .63 ? base : accent);
        b.color.multiplyScalar(range(.73,1.17));
        b.r = range(.023, i < 4 ? .153 : .072) * (locked ? .42 : 1);
        b.slim = range(.32,.84);
        b.spin *= 2.5;
        b.bounces = 0; b.quiet = false; b.sound = hard && i < 5;
        b.v.set(range(-2.8,2.8),range(.5,3.8),range(-2.8,2.8));
        b.v.addScaledVector(n,range(1.4,4)-Math.min(0,b.v.dot(n)));
        b.v.multiplyScalar(fill ? .56 : 1);
        b.p.addScaledVector(n,.1).addScaledVector(b.v,.045);
      }
      for (let i = 0; i < (locked ? 2 : hard ? 7 : 10); ++i) {
        const b = dust.take(point,range(.54,1.16),dustHue);
        b.color.multiplyScalar(range(.78,1.06)*(1-under*.47));
        b.r = range(.46,1.04);
        b.alpha = hard ? .32 : .46;
        b.spin *= .16;
        b.v.set(range(-1.5,1.5),range(.17,1.6),range(-1.5,1.5)).addScaledVector(n,range(.3,1.6));
        b.p.addScaledVector(n,.08).addScaledVector(b.v,.14);
      }
      if (hard) {
        for (let i = 0; i < (rich ? 17 : 8); i++) {
          const b = glow.take(point, i ? range(.14,.39) : .09,spark);
          b.v.set(range(-4,4),range(-1,4),range(-4,4));
          b.v.addScaledVector(n,range(.8,3.6)-Math.min(0,b.v.dot(n)));
          b.r = i ? range(.011,.025) : .125;
          b.p.addScaledVector(n,.062);
        }
      }
      audio.strike(side(point),ring,fill,material);
    }

    // Use the screen's right vector so a rotated camera keeps sound in place.
    function side(p) {
      const x = p.x-listener.x, z = p.z-listener.z;
      const e = typeof camera !== 'undefined' && camera?.matrixWorld?.elements;
      return clamp((e ? x*e[0]+z*e[2] : x)*.28,-.84,.84);
    }
    function bounce(b,dt) {
      if (b.quiet) return;
      b.a += b.spin * dt;
      b.v.y -= 14*dt;
      b.p.addScaledVector(b.v,dt);
      const {x,y,z} = b.p;
      if (rock.density(x,y,z) <= 0) return;
      b.p.addScaledVector(b.v,-dt);
      const h = .055;
      n.set(rock.density(x-h,y,z)-rock.density(x+h,y,z),
            rock.density(x,y-h,z)-rock.density(x,y+h,z),
            rock.density(x,y,z-h)-rock.density(x,y,z+h)).normalize();
      const speed = -b.v.dot(n);
      if (speed <= 0) { b.life = 0; return; }
      if (clink <= 0 && b.sound && speed > 2) {
        audio.tick(side(b.p),b.r);
        clink = range(.045,.09);
      }
      b.sound = false;
      b.v.addScaledVector(n,speed*1.38).multiplyScalar(.62);
      b.spin *= .48;
      if (++b.bounces >= 3 || b.v.lengthSq() < .36) b.quiet = true;
    }
    function flush(mesh,count) {
      mesh.visible = count > 0;
      mesh.count = count;
      if (count) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    function update(dt, player, depth) {
      if (disposed) return;
      dt = clamp(dt,0,.075);
      clink -= dt;
      under += (clamp((depth-.4)/3,0,1)-under)*(1-Math.exp(-3*dt));
      listener.copy(player);
      audio.step(dt, player, under, rock);
      let count = 0;
      for (const b of chips.items) {
        if (b.life <= 0 || (b.life -= dt) <= 0) continue;
        bounce(b,dt);
        if (b.life <= 0) continue;
        const size = b.r * Math.min(1,b.life*4);
        tmp.position.copy(b.p);
        tmp.rotation.set(b.a,b.a*1.5,b.a*.59);
        tmp.scale.set(size,size*b.slim,size*.73);
        tmp.updateMatrix();
        chips.mesh.setMatrixAt(count,tmp.matrix);
        chips.mesh.setColorAt(count++,b.color);
      }
      flush(chips.mesh,count);
      count = 0;
      for (const b of dust.items) {
        if (b.life <= 0 || (b.life -= dt) <= 0) continue;
        const f = b.life / b.duration, size = b.r*(1.28-f*f);
        b.v.multiplyScalar(Math.exp(-2.4*dt));
        b.p.addScaledVector(b.v,dt); b.p.y += .19*dt;
        b.a += b.spin*dt;
        // Pack billboard axes, opacity, color, and world center in the instance.
        m.set(size*Math.cos(b.a),b.color.r,0,b.p.x,
              size*Math.sin(b.a),b.color.g,0,b.p.y,
              f*f*b.alpha,b.color.b,1,b.p.z,
              0,0,0,1);
        dust.mesh.setMatrixAt(count++,m);
      }
      flush(dust.mesh,count);
      count = 0;
      for (const b of glow.items) {
        if (b.life <= 0 || (b.life -= dt) <= 0) continue;
        const f = b.life/b.duration, size = b.r*Math.sqrt(f);
        b.v.y -= 11*dt;
        b.p.addScaledVector(b.v,dt);
        tmp.position.copy(b.p);
        tmp.quaternion.setFromUnitVectors(up, dir.copy(b.v).normalize());
        tmp.scale.set(size,b.r>.1 ? size : size*(2.2+b.v.length()*.7),size);
        tmp.updateMatrix();
        glow.mesh.setMatrixAt(count,tmp.matrix);
        tint.copy(b.color).lerp(upWhite,f*f*.78).multiplyScalar(f*1.48);
        glow.mesh.setColorAt(count++,tint);
      }
      flush(glow.mesh,count);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      scene.remove(root);
      for (const o of root.children) {
        o.dispose?.(); o.geometry.dispose(); o.material.dispose();
      }
      tex.dispose();
      audio.dispose();
    }
    const upWhite = new T.Color(0xffffff);
    return {wake:audio.wake,mute:audio.mute,hit,update,dispose};
  }

  // One spatial mix per event. Only the user gesture constructs the audio graph.
  function sound(seed) {
    const rand = random(seed ^ 0x327ec8);
    let ctx, master, dry, wet, noise, wind, cave, muted = false, gone = false;
    let stride = 0, airborne = 0, foot = 1, drip = 3, elapsed = 0, tickAt = 0;
    const run = () => !gone && !muted && ctx && ctx.state === 'running';
    function filter(type,hz,q) {
      const node = ctx.createBiquadFilter();
      node.type = type; node.frequency.value = hz; node.Q.value = q;
      return node;
    }
    function ambience(hz,q,offset) {
      const s = ctx.createBufferSource(), f = filter('bandpass',hz,q), gain = ctx.createGain();
      gain.gain.value = 0; s.loop = true; s.buffer = noise;
      s.connect(f); f.connect(gain); gain.connect(master); s.start(0,offset);
      return gain.gain;
    }
    function setup() {
      ctx = new AudioContext({latencyHint:'interactive'});
      master = ctx.createGain(); master.gain.value = .67;
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -10; limit.ratio.value = 6; limit.knee.value = 6;
      limit.attack.value = .003; limit.release.value = .12;
      master.connect(limit); limit.connect(ctx.destination);
      dry = ctx.createGain(); dry.connect(master);
      const sr = ctx.sampleRate;
      noise = ctx.createBuffer(1,sr*3,sr);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = rand(-1,1);
      // Early reflections precede a damp stone tail, different for each ear.
      const room = ctx.createConvolver(), ir = ctx.createBuffer(2,Math.floor(1.42*sr),sr);
      for (let ear = 0; ear < 2; ear++) {
        const pcm = ir.getChannelData(ear);
        let v = 0;
        for (let i = Math.floor(.033*sr); i < pcm.length; i++) {
          v = v*.72 + rand(-.28,.28);
          pcm[i] = v*Math.exp(-4.35*i/sr)*.041;
        }
        for (const t of [.027,.047,.086,.117,.172]) pcm[Math.floor((t+rand(-.004,.004))*sr)] += .46*Math.exp(-6*t);
      }
      room.normalize = false; room.buffer = ir;
      wet = ctx.createGain(); wet.gain.value = .06;
      dry.connect(room); room.connect(wet); wet.connect(master);
      wind = ambience(535,.73,.5);
      cave = ambience(132,1.43,1.76);
    }
    function wake() {
      if (gone || muted) return;
      if (!ctx) {
        try { setup(); }
        catch { gone = true; ctx?.close().catch(()=>{}); return; }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
    }
    function mute(value) {
      muted = !!value;
      if (ctx && !gone) master.gain.setTargetAtTime(muted ? 0 : .67,ctx.currentTime,.012);
    }
    function voice(pan) {
      const bus = ctx.createStereoPanner(), t0 = ctx.currentTime;
      bus.pan.value = pan; bus.connect(dry);
      let pending = 0;
      function play(s,out,at,volume,length) {
        const env = ctx.createGain();
        env.gain.setValueAtTime(0,at);
        env.gain.linearRampToValueAtTime(volume,at+.002);
        env.gain.exponentialRampToValueAtTime(.00002,at+length);
        out.connect(env); env.connect(bus);
        pending++;
        s.onended = () => {
          s.disconnect(); out.disconnect(); env.disconnect();
          if (!--pending) bus.disconnect();
        };
        s.stop(at+length+.005);
      }
      return {
        grit(delay,hz,q,volume,length) {
          const s = ctx.createBufferSource(), f = filter('bandpass',hz,q);
          s.buffer = noise; s.connect(f); s.start(t0+delay,rand(0,2));
          play(s,f,t0+delay,volume,length);
        },
        ring(delay,hz,volume,length,bend=1) {
          const s = ctx.createOscillator(), at = t0+delay;
          s.frequency.setValueAtTime(hz,at);
          s.frequency.exponentialRampToValueAtTime(hz*bend,at+length*.38);
          s.start(at); play(s,s,at,volume,length);
        }
      };
    }
    function strike(pan,hz,fill,key) {
      if (!run()) return;
      const v = voice(pan), k = rand(.93,1.06);
      const hard = !fill && hz;
      v.ring(0,(hard ? 193 : 142)*k,hard ? .28 : .24,.23,.44);
      v.grit(.004,hard ? 720 : 400,.81,.64,.28);
      v.grit(0,hard ? 4560 : 1850,1.17,hard ? .68 : .34,.13);
      if (hard) {
        const tail = key === 'crystal' ? .91 : key === 'stone' ? .29 : .48;
        v.ring(.002,hz*k,.112,tail,.993);
        v.ring(.004,hz*2.31*k,.048,tail*.52);
        v.ring(.003,574*k,.114,.15,.94);
        if (key === 'crystal') v.ring(.057,hz*1.51*k,.06,1.07);
      }
      for (let i = 0; i < 4; i++) {
        v.grit(rand(.02,.065)+i*.052,rand(720,2920),rand(.7,2.2),.22-i*.04,rand(.09,.25));
      }
    }
    function tick(pan,size) {
      if (!run()) return;
      const v = voice(pan);
      v.grit(0,rand(1500,3600),1.2,.18,.09);
      v.ring(0,rand(1240,1720)-size*5000,.032,.115,.97);
    }
    function step(dt,p,under,rock) {
      if (!run()) return;
      elapsed += dt;
      if (elapsed >= tickAt) {
        tickAt = elapsed+.125;
        wind.setTargetAtTime((.026+.009*Math.sin(elapsed*.49))*(1-under),ctx.currentTime,.26);
        cave.setTargetAtTime(.047*under,ctx.currentTime,.24);
        wet.gain.setTargetAtTime(.058+.39*under,ctx.currentTime,.12);
      }
      if (under>.6 && (drip-=dt) < 0) {
        drip = rand(4,11);
        const h = rand(560,950), v = voice(rand(-.9,.9));
        v.ring(0,h,.025,.099,1.42); v.ring(.029,h*.96,.015,.19,1.24);
      }
      if (!p.grounded) { airborne += dt; return; }
      const speed = Math.hypot(p.vx,p.vz), landing = airborne>.26;
      airborne = 0;
      if (speed<.28 && !landing) { stride = 0; return; }
      stride += speed*dt;
      if (!landing && stride < (p.sprint ? 1.5 : 1.16)) return;
      stride = 0;
      const hard = ore(rock.material(p.x,p.y-.1,p.z))[4] > 0;
      const k = landing ? 1.65 : p.sprint ? 1.1 : .79;
      const v = voice((foot = -foot)*.135);
      v.ring(0,rand(108,142),.071*k,.18,.48);
      v.grit(0,hard ? 810 : 485,1,.22*k,.17);
      v.grit(.025,hard ? rand(1650,2240) : rand(2400,3280),.96,.105*k,hard ? .11 : .235);
    }
    function dispose() {
      if (gone) return;
      gone = true;
      if (ctx) ctx.close().catch(()=>{});
    }
    return {wake,mute,strike,tick,step,dispose};
  }
  return {create};
})();
