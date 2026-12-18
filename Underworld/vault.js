// The mineral garden. A room's stone, ore, fungi and carved markers share a draw
// call. Each outcrop keeps its own attachment point for terrain edits.
window.DeepVault = (() => {
  'use strict';
  const T = THREE, PI = Math.PI, tau = PI * 2;
  const { sin, cos, min, max, abs, sqrt } = Math;
  const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const up = v(0, 1, 0);
  const clamp = n => max(0, min(1, n));
  const ease = n => { n = clamp(n); return n * n * (3 - 2 * n); };
  function random(seed) {
    let a = seed | 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let b = Math.imul(a ^ (a >>> 15), 1 | a);
      b ^= b + Math.imul(b ^ (b >>> 7), 61 | b);
      return ((b ^ (b >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A different mineral family grows in each gallery. Body, prism, tip, core,
  // reflected light and neighbouring fungi use the same reduced palette.
  const palettes = [
    [0x104957, 0x1397ae, 0x4af5e1, 0xc3fff2, 0x36e4ee, 0xff9a4c],
    [0x34315a, 0x6652b4, 0xcc9fff, 0xf6ddff, 0xa795ff, 0x50f5e6],
    [0x4f301e, 0xb15730, 0xffad49, 0xffeda6, 0xff913f, 0x75dbeb],
    [0x16393e, 0x278468, 0x8be794, 0xe7ffba, 0x6eefab, 0x80bdff]
  ];

  function glowTexture() {
    const n = 48, map = new Uint8Array(n * n * 4);
    for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x + .5) / (n * .5) - 1, w = (y + .5) / (n * .5) - 1;
      const t = max(0, 1 - sqrt(u * u + w * w));
      map[k++] = map[k++] = map[k++] = 255;
      map[k++] = Math.round(255 * t * t * (1 + t) * .5);
    }
    const mapT = new T.DataTexture(map, n, n, T.RGBAFormat);
    mapT.magFilter = mapT.minFilter = T.LinearFilter;
    mapT.needsUpdate = true;
    return mapT;
  }

  function materials() {
    const texture = glowTexture();
    const solid = new T.MeshPhongMaterial({
      vertexColors: true, specular: 0x485363, shininess: 32
    });
    // Preserve the native lighting, fog and cutaway shader. Only the bright
    // crystalline inclusions emit light, independently of the host rock.
    solid.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec3 vein; varying vec3 vVein;\n' +
        sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vVein = vein;');
      sh.fragmentShader = 'varying vec3 vVein;\n' + sh.fragmentShader.replace(
        '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vVein;');
    };
    function points(size, opacity) {
      return new T.PointsMaterial({map: texture, size, opacity, vertexColors: true,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending});
    }
    const shade = new T.MeshBasicMaterial({color:0x080d13, map:texture, transparent:true,
      opacity:.96, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1});
    return {solid, texture, shade, mist: points(1.8, .42), motes: points(.118, .88)};
  }

  function batch() {
    const xyz = [], colors = [], vein = [], palette = new Map();
    function vertex(p, hex, glow, shade) {
      let c = palette.get(hex);
      if (!c) { c = new T.Color(hex); palette.set(hex, c); }
      xyz.push(p.x, p.y, p.z);
      colors.push(c.r * shade, c.g * shade, c.b * shade);
      const a = glow * shade;
      vein.push(c.r * a, c.g * a, c.b * a);
    }
    // A faceted lathe around an arbitrary growth axis. Each profile entry
    // carries axial distance, radius, pigment and intrinsic brightness.
    function profile(base, axis, rings, sides, phase, rand, rough = .1, anisotropy = 1, polish = 0) {
      const dir = axis.clone().normalize();
      const X = abs(dir.y) < .94 ? v().crossVectors(dir, up).normalize() : v().crossVectors(dir, v(0, 0, 1)).normalize();
      const Z = v().crossVectors(dir, X);
      const ray = [], facet = [];
      for (let i = 0; i < sides; i++) {
        const a = phase + tau * (i + (rand() - .5) * rough) / sides;
        ray.push(v().addScaledVector(X, cos(a)).addScaledVector(Z, sin(a) * anisotropy)
          .multiplyScalar(1 + rough * (rand() - .5)));
        const spec = .45 * cos(2.6 * a + phase) + .4 * sin(3 * a - .8);
        facet.push((.76 + .3 * rand()) * (1 + polish * spec));
      }
      let prev;
      for (let j = 0; j < rings.length; j++) {
        const [d, r, c, l = 0] = rings[j];
        const pole = base.clone().addScaledVector(dir, d);
        const next = ray.map(a => pole.clone().addScaledVector(a, r));
        if (prev) {
          const [, r0, c0, l0 = 0] = rings[j - 1];
          for (let i = 0; i < sides; i++) {
            const n = (i + 1) % sides, f = facet[i];
            if (r0 > 0) {
              vertex(prev[i], c0, l0, f); vertex(prev[n], c0, l0, f); vertex(next[i], c, l, f);
            }
            if (r > 0) {
              vertex(next[i], c, l, f); vertex(prev[n], c0, l0, f); vertex(next[n], c, l, f);
            }
          }
        }
        prev = next;
      }
    }
    function rock(p, r, h, color, rand, axis = up) {
      profile(p, axis, [[-h * .4, .65*r, 0x1f2028], [h * .22, r, color],
        [.8*h, .63*r, color], [h, 0, color]], 5, rand()*tau, rand, .68, .58 + .4*rand());
    }
    function finish() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.setAttribute('vein', new T.Float32BufferAttribute(vein, 3));
      g.computeVertexNormals();
      g.setIndex(new T.BufferAttribute(xyz.length / 3 >= 65536
        ? new Uint32Array(xyz.length / 3) : new Uint16Array(xyz.length / 3), 1));
      xyz.length = colors.length = vein.length = 0;
      palette.clear();
      return g;
    }
    return {profile, rock, finish, count: () => xyz.length / 3};
  }

  function quartz(b, p, normal, reach, pal, rand) {
    const scale = reach / 1.65;
    b.rock(p, scale * .62, scale * .36, 0x314956, rand, normal);
    const tangent = Math.abs(normal.y)<.94 ? v().crossVectors(normal,up).normalize() : v().crossVectors(normal,v(0,0,1)).normalize();
    const bitangent = v().crossVectors(normal,tangent);
    for (let i=0;i<12;i++) {
      const a=i*2.39996, d=scale*(.43+.27*rand());
      const origin=p.clone().addScaledVector(tangent,cos(a)*d).addScaledVector(bitangent,sin(a)*d);
      const r=scale*(.06+rand()*.26);
      b.rock(origin,r,.54*r,i%3===0 ? 0x344d60 : 0x252934,rand,normal);
    }
    const n = reach > .95 ? 11 : 6;
    for (let i = 0; i < n; i++) {
      const a = 2.39996 * i + .8 * rand(), u = i / n;
      const lean = .14 + u * 1.16;
      const outward = v().addScaledVector(tangent,cos(a)).addScaledVector(bitangent,sin(a));
      const axis = normal.clone().addScaledVector(outward, lean).normalize();
      const h = i ? reach * (.78 - .48*u) * (.7 + .34*rand()) : reach;
      const r = h * (.11 + .064 * rand());
      const o = p.clone().addScaledVector(outward, scale * u * .47);
      // Hidden in the basalt at the bottom, more translucent toward the crown.
      b.profile(o, axis, [
        [-.11*scale, .73*r, pal[0]], [.15*h, r, pal[0], .1],
        [.69*h, .92*r, pal[1], .56], [.82*h, .85*r, pal[2], .86],
        [h, 0, pal[3], 2.2]
      ], 6, a, rand, .16, .86, .86);
      if (h > .65) {
        // A sliver of reflected light along the frontmost facet.
        const glint = v().crossVectors(axis, v(1, 0, 0)).normalize().multiplyScalar(-1);
        const origin = o.clone().addScaledVector(glint, r*.80).addScaledVector(axis, h*.43);
        b.profile(origin, axis, [[0, 0, pal[1], .45], [.31*h, r*.042, pal[2], 1.35],
          [.38*h, 0, pal[3], 1.5]], 3, a, rand, 0);
      }
    }
    return p.clone().addScaledVector(normal, reach*.66);
  }

  function fungi(b, p, size, pal, rand) {
    const hue = pal[5];
    b.rock(p, .22*size, .105*size, 0x232f35, rand);
    const n = 3 + Math.floor(4*rand());
    for (let i = 0; i < n; i++) {
      const a = i*2.4, u = i / n, k = size * (1 - .5*u) * (.72+.44*rand());
      const axis = v(cos(a)*u*.5, 1, sin(a)*u*.5).normalize();
      const o = p.clone().addScaledVector(v(cos(a), 0, sin(a)), .267*size*u);
      const h = (.28 + .13*rand())*k, r = (.105 + .082*rand())*k;
      b.profile(o, axis, [[-.045, .031*k, 0x52414a], [h, .019*k, 0xffc79c, .23]], 5, a, rand);
      b.profile(o, axis, [[h*.95, 0, 0xffe4c4, .45], [h, r, hue, 1.45],
        [h+.28*r, .94*r, hue, .87], [h+.68*r, .58*r, hue, .48],
        [h+.82*r, 0, hue, .35]], 8, a, rand, .19);
    }
  }

  // Half-buried survey steles. Their brass bands and diamond inlays are a
  // second point of interest between the brighter, rougher mineral fans.
  function stele(b, p, size, pal, rand, tilt) {
    const axis = v(tilt, 1, -.12).normalize();
    const c = 0x52606a, d = 0x303441, gold = 0xba8352, bronze = 0x78513a;
    const levels = [[-.2,.4,d],[.2,.4,c],[.27,.32,c],[.32,.31,bronze],[.36,.31,gold],
      [.37,.26,d],[1.21,.235,c],[1.23,.256,bronze],[1.26,.266,gold],[1.32,.28,d],
      [1.41,.33,c],[1.46,.31,c],[1.47,.23,d],[1.6,.14,c],[1.61,0,c]];
    b.profile(p, axis, levels.map(([y,r,k]) => [y*size,r*size,k]), 4, PI*.25, rand, .04, 1);
    const face = v(0, .12, 1).normalize(), horizontal = v().crossVectors(axis, face).normalize();
    const center = p.clone().addScaledVector(axis, .85*size).addScaledVector(face, .176*size);
    const glyph = [[0,.225],[-.11,0],[0,-.225],[.11,0],[0,.225]];
    const point = a => center.clone().addScaledVector(horizontal, a[0]*size).addScaledVector(axis, a[1]*size);
    for (let i = 1; i < glyph.length; i++) {
      const a = point(glyph[i-1]), dir = point(glyph[i]).sub(a);
      b.profile(a, dir, [[-.005,.017*size,gold,.25],[dir.length(),.017*size,gold,.25]], 4, 0, rand);
    }
    b.profile(center, axis, [[-.10*size,0,pal[1],.65],[0,.044*size,pal[2],.85],
      [.1*size,0,pal[3],1.1]], 4, 0, rand);
    for (let i = 0; i < 5; i++) {
      const o = p.clone().addScaledVector(v(cos(2.4*i), 0, sin(2.4*i)), (.22 + rand()*.2)*size);
      b.rock(o, (.09+.13*rand())*size, (.06+.12*rand())*size, i%2?c:d, rand);
    }
  }

  function scree(b, p, size, pal, rand) {
    const n = 3 + Math.floor(4*rand());
    for (let i = 0; i < n; i++) {
      const r = (.035 + .145 * (1 - i/n)**2) * size;
      const a = rand()*tau, o = p.clone().addScaledVector(v(cos(a),0,sin(a)), i*.052*size);
      b.rock(o, r, r*(.36 + rand()*.56), i===1 ? 0x9b6440 : i%2 ? 0x333946 : 0x536072, rand);
    }
  }

  // Place attachments against the actual density field, rather than the
  // approximate chamber ellipse, so carved openings stay open.
  function floorAt(rock, x, y, z, limit = .55) {
    let low = y-min(limit,2.6), high = low+.82;
    while (high < y+limit && rock.density(x,high,z)>0) { low=high; high+=.82; }
    high=min(y+limit,high);
    if (rock.density(x, low, z) < 0 || rock.density(x, high, z) > 0) return null;
    for (let j=0;j<8;j++) {
      const mid = (low + high)/2;
      if (rock.density(x, mid, z) > 0) low = mid;
      else high = mid;
    }
    return v(x, (low+high)/2-.025, z);
  }

  // Shelves and small exposed seams grow from the actual wall. On a branch
  // leading to another room the probe finds air all the way through and skips it.
  function wallAt(rock,room,theta,rise) {
    const {x,y,z,rx,rz} = room;
    const dx = cos(theta)*rx, dz = sin(theta)*rz, py=y+rise;
    const sample = u=>rock.density(x+u*dx,py,z+u*dz);
    let a=.6,b=1.18;
    if (sample(a)>0 || sample(b)<0) return null;
    for (let i=0;i<9;i++) {
      const t=(a+b)/2;
      if (sample(t)>0)b=t;else a=t;
    }
    const p=v(x+dx*b,py,z+dz*b);
    const field=(u,w,t)=>rock.density(p.x+u,p.y+w,p.z+t);
    const axis=v(field(-.12,0,0)-field(.12,0,0),field(0,-.12,0)-field(0,.12,0),
      field(0,0,-.12)-field(0,0,.12)).normalize();
    if (abs(axis.y)>.68) return null;
    return {p,axis};
  }

  function pointCloud(group, material, n, name) {
    const geometry = new T.BufferGeometry();
    for (const key of ['position','color']) geometry.setAttribute(key,
      new T.BufferAttribute(new Float32Array(n*3), 3));
    const cloud = new T.Points(geometry, material);
    cloud.frustumCulled = false;
    cloud.name = name;
    group.add(cloud);
    return geometry;
  }

  // Soft contact under each of the ground clusters. Project the patches onto
  // the local tangent so a descending gallery doesn't cut them in half.
  function groundShade(group, mats, props, rock) {
    const geo=new T.BufferGeometry(), pos=[], uv=[], corners=[[1,1],[1,-1],[-1,-1],[-1,1]];
    for(const prop of props) if(prop.footprint) {
      const {p,footprint}=prop;
      const field=(x,z)=>rock.density(p.x+x,p.y,p.z+z);
      const dx=(field(.13,0)-field(-.13,0))/.26;
      const dz=(field(0,.13)-field(0,-.13))/.26;
      prop.shadow=pos.length/3;
      for(const [u,w] of corners) {
        pos.push(p.x+u*footprint,p.y+.042+(dx*u+dz*w)*footprint,p.z+w*footprint);
        uv.push(.5+.5*u,.5+.5*w);
      }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(pos.length/2),1));
    const shadow=new T.Mesh(geo,mats.shade);
    shadow.name='Contact on stone';
    group.add(shadow);
    return geo;
  }

  function makeRoom(room, i, seed, rock, pristine, mats) {
    const {x,y,z,rx,rz,h} = room, prng = random(seed ^ Math.imul(i+1, 143729));
    const pal = palettes[i ? 1+((i-1)%3) : 0];
    const group = new T.Group(), mesh = batch(), props = [], lamps = [];
    const garden = i===0;
    group.name = garden ? 'Mineral garden' : 'Crystal gallery '+i;
    const k = min(1, min(rx,rz)/4, h/3.1);
    const light = new T.Color(pal[4]);
    function plan(type, u, w, size, angle = 0) {
      const r = random(Math.floor(prng()*4294967296));
      const ox = x+rx*u, oz = z+rz*w;
      if (garden && abs(ox) < 1.64 && type!==scree) return;
      const p = floorAt(pristine, ox, y, oz, garden ? .55 : min(3.5,h-.32));
      if (!p) return;
      const scale = size*k;
      const high = type===quartz ? scale : type===stele ? 1.62*scale : type===fungi ? .45*scale : .15*scale;
      if (high > .55 && pristine.density(ox, p.y + high*.81, oz) > .1) return;
      const start = mesh.count();
      let center = null;
      if (type === quartz) {
        const normal = v(-.32*u + .08*sin(angle), 1, -.25*w + .03*cos(angle)).normalize();
        center = quartz(mesh, p, normal, scale, pal, r);
      } else type(mesh, p, scale, pal, r, angle);
      const footprint=scale*(type===quartz?.81:type===stele?.87:type===fungi?.58:.34);
      const prop = {start,end:mesh.count(),p,high,center,footprint,shown:false};
      props.push(prop);
      if (center && size >= .9) lamps.push(prop);
    }

    if (garden) {
      // Two diagonals leave the central excavation axis and both branching
      // galleries open. The larger crystals lean away from the rock face.
      plan(quartz,-.57,-.54,1.92);
      plan(quartz,.59,-.49,1.51);
      plan(quartz,-.47,.57,.97);
      plan(quartz,.52,.51,1.25);
      plan(quartz,-.75,-.34,.60);
      plan(quartz,.44,-.67,.71);
      plan(stele,-.742,.294,.81,-.32);
      plan(stele,.74,-.286,.95,.13);
      plan(fungi,-.46,-.37,1.17);
      plan(fungi,.50,-.34,1.31);
      plan(fungi,-.63,.425,1.20);
      plan(fungi,.62,.29,.88);
      plan(fungi,-.72,-.255,.96);
      plan(fungi,.43,.62,.84);
    } else {
      for (let j=0;j<5;j++) {
        const a = tau*(j+.1+.48*prng())/5;
        const u = cos(a), w = sin(a);
        plan(quartz, u*.73,w*.73, .84 + .92*prng(), a);
        plan(fungi, u*.61-.134*w,w*.61+.134*u,.6+.52*prng());
      }
      plan(stele, -.43, -.61, .72, .27);
    }
    for (let j=0;j<(garden?36:20);j++) {
      const a = prng()*tau, r = .42 + .46*prng();
      plan(scree, cos(a)*r, sin(a)*r, .55 + .7*prng());
    }
    // Break the smooth perimeter with stacks of chipped basalt and a few
    // mineral inclusions. The entrance and central line remain unobstructed.
    const count = garden?26:18;
    for(let j=0;j<count;j++) {
      const r = random(Math.floor(prng()*4294967296));
      const theta = tau * (j+r()*.58) / count;
      const outcrop = wallAt(pristine,room,theta,.54+1.29*r());
      if (!outcrop || garden && abs(outcrop.p.x)<1.68) continue;
      const {p,axis} = outcrop, start=mesh.count();
      const tangent=v().crossVectors(axis,up).normalize();
      const size=(.53+.44*r())*k;
      const base=p.clone().addScaledVector(axis,-.08);
      const strata = 3 + Math.floor(r()*3);
      for(let layer=0;layer<strata;layer++){
        const width=size*(.54+.58*r()), height=width*(.18+.46*r());
        const origin=base.clone().addScaledVector(tangent, (.5-r())*.58);
        origin.y+=(layer-(strata-1)*.5)*(.17+.19*r());
        mesh.profile(origin,axis,[[-.4*size,width*.62,0x20202d],
          [.12*size,width,0x353640],[height,.7*width,0x55606e],
          [height+.06*size,0,0x494e5b]],6,r(),r,.48,.25+.25*r());
      }
      const center=j%3===1 ? quartz(mesh,p,axis.clone().addScaledVector(up,.58).normalize(),
        size*.83,pal,r) : null;
      props.push({start,end:mesh.count(),p,axis,high:size,center,shown:false});
    }
    const geometry = mesh.finish();
    const solid = new T.Mesh(geometry, mats.solid);
    solid.name = 'Prisms, fungi and carved stone';
    solid.receiveShadow = true;
    group.add(solid);
    const shade=groundShade(group,mats,props,pristine);
    const glows = pointCloud(group, mats.mist, props.length, 'Crystal diffusion');
    const moteCount = garden ? 59 : 29;
    const dust = pointCloud(group, mats.motes, moteCount, 'Mineral dust');
    const paths = [];
    for (let j=0;j<moteCount;j++) {
      const a = prng()*tau, rad = .12+.68*sqrt(prng());
      const p = v(x+rx*cos(a)*rad, y+.19+prng()*min(1.97,h*.56), z+rz*sin(a)*rad);
      paths.push({p, phase:prng()*tau, speed:.34+prng()*.94});
      const c = new T.Color(j%6===0 ? pal[5] : pal[3]);
      dust.attributes.color.setXYZ(j,c.r,c.g,c.b);
    }
    function supported(prop) {
      const {p,high,axis}=prop;
      if(axis) {
        const field=r=>rock.density(p.x+r*axis.x,p.y+r*axis.y,p.z+r*axis.z);
        return field(-.08)>0 && field(.22)<0;
      }
      return rock.density(p.x,p.y-.052,p.z)>0 &&
        rock.density(p.x,p.y+min(.23,.09+high*.2),p.z)<0 &&
        (high < .36 || rock.density(p.x,p.y+.65*high,p.z)<0);
    }
    function changed(edit) {
      // A tunnel brush can be a capsule. Consider both ends when deciding
      // which existing anchor points could have gained or lost support.
      let ox=0,oz=0,ux=0,uz=0;
      if (edit) {
        const {x:a,y:b,z:c,x2=a,y2=b,z2=c,r}=edit;
        ox=(a+x2)/2; oz=(c+z2)/2;
        ux=abs(a-x2)/2+r+1; uz=abs(c-z2)/2+r+1;
        if (abs(x-ox)>rx+ux+1 || abs(z-oz)>rz+uz+1 ||
            max(b,y2)+r<y-1 || min(b,y2)-r>y+h+1) return;
      }
      let dirty = !edit;
      for (const prop of props) {
        const p = prop.p;
        if (edit && (abs(p.x-ox)>ux || abs(p.z-oz)>uz)) continue;
        const show = supported(prop);
        if (show!==prop.shown) { prop.shown=show; dirty=true; }
      }
      if (!dirty) return;
      let count = 0, gl = 0, dark = 0;
      const index = geometry.index;
      for (const prop of props) if (prop.shown) {
        for (let n=prop.start;n<prop.end;n++) index.array[count++]=n;
        if (prop.footprint) {
          const a=prop.shadow;
          shade.index.array.set([a,a+1,a+2,a,a+2,a+3],dark);dark+=6;
        }
        const g = prop.center;
        if (g) {
          const f = min(1,prop.high*.69);
          glows.attributes.position.setXYZ(gl,g.x,g.y+.08,g.z+.16);
          glows.attributes.color.setXYZ(gl++,light.r*f,light.g*f,light.b*f);
        }
      }
      geometry.setDrawRange(0,count);
      index.needsUpdate = true;
      shade.setDrawRange(0,dark);shade.index.needsUpdate=true;
      glows.setDrawRange(0,gl);
      glows.attributes.position.needsUpdate = glows.attributes.color.needsUpdate = true;
    }
    function step(t) {
      const attr = dust.attributes.position;
      for (let j=0;j<paths.length;j++) {
        const {p,phase,speed} = paths[j], q = phase+t*speed;
        attr.setXYZ(j,p.x+.135*sin(q),p.y+.15*sin(q*.83),p.z+.095*cos(q*.68));
      }
      attr.needsUpdate = true;
    }
    function dispose() { geometry.dispose(); shade.dispose(); glows.dispose(); dust.dispose(); }
    changed();
    group.visible = false;
    return {group, changed, step, dispose, lamps, light};
  }

  function create(scene, rock, seed) {
    const mats = materials(), root = new T.Group();
    // Pick anchors in the original seed field. Reject unsupported ones against
    // the live field. Reopening an excavated save cannot grow a new mineral
    // garden on the tunnel walls or on a player's backfill.
    const pristine = rock.pristine ? {density:rock.pristine} : rock;
    root.name = 'Subterranean outcrops';
    scene.add(root);
    // Keep a fixed number of lights across all chambers, including the surface.
    // Changing the number would trigger expensive material recompilation.
    const lights = [0,1].map(() => {
      const l = new T.PointLight(0x36e4ee,0,4.75,1.7);
      l.name = 'Mineral reflection'; root.add(l); return l;
    });
    const rooms = (rock.rooms || [{x:0,y:0,z:-7,rx:4.5,rz:4.5,h:4.35}])
      .map(room => ({room,art:null}));
    let time = 0;
    function update(dt,player,depth) {
      time += dt;
      const {x,y,z} = player.pos || player;
      const underground = ease((depth-.5)/2.4);
      let closest = null, best = Infinity;
      for (let i=0;i<rooms.length;i++) {
        const entry = rooms[i], r = entry.room;
        const dx = x-r.x, dz = z-r.z, dy = y-r.y;
        const dist = Math.hypot(dx,dz), radius = max(r.rx,r.rz);
        const near = dist < radius+16 && dy > -4 && dy < r.h+3;
        if (!near) {
          if (entry.art) entry.art.group.visible = false;
          continue;
        }
        if (!entry.art) {
          entry.art = makeRoom(r,i,seed,rock,pristine,mats);
          root.add(entry.art.group);
        }
        const art = entry.art;
        art.group.visible = true;
        art.step(time);
        const score = dist + 1.6*abs(dy)-radius;
        if (score<best && score<7 && art.lamps.some(o=>o.shown)) {
          best=score; closest=art;
        }
      }
      let j=0;
      for (let i=0;i<lights.length;i++) {
        const l = lights[i];
        if (closest) while (j<closest.lamps.length && !closest.lamps[j].shown) j++;
        const anchor = closest && closest.lamps[j++];
        if (!anchor) { l.intensity = 0; continue; }
        l.color.copy(closest.light);
        l.position.copy(anchor.center);
        l.position.y+=.18; l.position.z+=.3;
        l.intensity = underground*ease((7-best)/5)*(1.06+.066*sin(time*1.46+3*i));
      }
    }
    function changed(edit) {
      for (const e of rooms) if (e.art) e.art.changed(edit);
    }
    function dispose() {
      scene.remove(root);
      for (const e of rooms) if (e.art) e.art.dispose();
      for (const m of Object.values(mats)) m.dispose();
    }
    return {update,changed,dispose};
  }
  return {create};
})();
