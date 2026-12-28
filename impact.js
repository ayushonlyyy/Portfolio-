// Cinematic "asteroid shatters the Earth" film for the 3D solar system. Fiction: the gravity pulling debris
// back is modelled, but no real asteroid carries enough energy to break the planet apart.
const HIT = 9.5, BREAK = 11.8, OFFER = 16.8, AUTO = 5, REBUILD = 2.6; // seconds

// drone path: [time, focus (0 comet → 1 Earth), angle round the planet, height angle, distance]
// time, focus (0 comet → 1 Earth), angle round, height angle, distance, bank
const FLIGHT = [[0, 0, 140, -12, 2.5, -10, 36], [2.2, .02, 82, 8, 2.1, 7, 34], [4.4, .04, 34, 16, 2.5, 13, 50], [6.4, .55, 62, 46, 7, 0, 40],
  [8.2, .92, 22, -22, 2.7, -15, 52], [HIT, 1, 46, 8, 2.2, 0, 34], [BREAK, 1, 80, 30, 2.3, 11, 40], [13.6, 1, 128, 6, 3.2, -10, 50],
  [15.6, 1, 178, -26, 4.2, 13, 46], [18.2, 1, 242, 46, 5.4, -7, 38], [21.5, 1, 300, 14, 3.4, 0, 40], [25, 1, 340, 12, 3.2, 0, 40]];

// jagged crack lines: the same wobble is used to cut the pieces (JS) and to draw the glowing cracks (GLSL)
const wobble = v => {
  const x = v.x + .07 * Math.sin(v.y * 11) + .035 * Math.sin(v.z * 27), y = v.y + .07 * Math.sin(v.z * 11) + .035 * Math.sin(v.x * 27),
    z = v.z + .07 * Math.sin(v.x * 11) + .035 * Math.sin(v.y * 27), l = Math.hypot(x, y, z);
  return v.clone().set(x / l, y / l, z / l);
};
const NOISE = `float h(vec3 x){return fract(sin(dot(x,vec3(12.9898,78.233,37.719)))*43758.5453);}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1)),f.x),f.y),f.z);}
  float fbm(vec3 x){return n3(x)*.55+n3(x*2.3)*.3+n3(x*5.1)*.15;}`;

export function createImpact(T, { scene, cam, earth, glowMap, rockMap, manager, when, wrap, onStart, onEnd, signal }) {
  const V = () => new T.Vector3(), R = earth.rad;
  const clamp = x => Math.min(1, Math.max(0, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const rand = () => V().set(Math.random() - .5, Math.random() - .5, Math.random() - .5);
  const additive = { blending: T.AdditiveBlending, depthWrite: false, transparent: true };
  const sprite = color => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color, ...additive }));
    s.visible = false; scene.add(s); return s; };
  const points = (count, size) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3), 3));
    const p = new T.Points(g, new T.PointsMaterial({ size, map: glowMap, vertexColors: true, ...additive }));
    p.visible = false; p.frustumCulled = false; scene.add(p);
    return { p, items: Array.from({ length: count }, () => ({ pos: V(), vel: V(), life: 0, max: 0 })) };
  };

  // the asteroid: a lumpy, cratered body of rock and dust
  const rock = new T.IcosahedronGeometry(.11, 24), rp = rock.attributes.position, q = V(), tone = new Float32Array(rp.count * 3);
  const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
  const vnoise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
    const m = (a, b, t) => a + (b - a) * t, at = (a, b, c) => hash(i + a, j + b, k + c);
    return m(m(m(at(0, 0, 0), at(1, 0, 0), u), m(at(0, 1, 0), at(1, 1, 0), u), v), m(m(at(0, 0, 1), at(1, 0, 1), u), m(at(0, 1, 1), at(1, 1, 1), u), v), w); };
  const craters = Array.from({ length: 16 }, (_, i) => ({ c: V().set(hash(i, 1, 2) - .5, hash(i, 3, 4) - .5, hash(i, 5, 6) - .5).normalize(), r: .14 + hash(i, 7, 8) ** 2 * .5 }));
  for (let i = 0; i < rp.count; i++) {
    q.fromBufferAttribute(rp, i).normalize();
    let h = 1 + (vnoise(q.x * 1.6 + 3, q.y * 1.6, q.z * 1.6) - .5) * .75 + (vnoise(q.x * 5, q.y * 5, q.z * 5) - .5) * .22 + (vnoise(q.x * 17, q.y * 17, q.z * 17) - .5) * .07;
    let shade = .55 + vnoise(q.x * 9, q.y * 9, q.z * 9) * .5 + (vnoise(q.x * 31, q.y * 31, q.z * 31) - .5) * .3;
    for (const c of craters) {
      const d = q.distanceTo(c.c) / c.r;
      if (d < 1) { h -= (1 - d * d) * c.r * .22; shade *= .72 + .28 * d; }
      else if (d < 1.3) { h += (1.3 - d) / .3 * c.r * .055; shade *= 1.12; }
    }
    rp.setXYZ(i, q.x * h * .11 * 1.35, q.y * h * .11 * .88, q.z * h * .11);
    tone.set([shade, shade * .93, shade * .85], i * 3);
  }
  rock.setAttribute('color', new T.BufferAttribute(tone, 3)); rock.computeVertexNormals();
  const head = new T.Mesh(rock, new T.MeshStandardMaterial({ map: rockMap, color: 0x9a918a, vertexColors: true, flatShading: true, emissive: 0xff5a18, emissiveIntensity: 0, roughness: 1 }));
  head.visible = false; scene.add(head);
  const keyLight = new T.DirectionalLight(0xfff1dd, 1.6); scene.add(keyLight, keyLight.target);
  const coma = sprite(0xff8a35), tail = points(1400, .07), debris = points(3200, .045);

  // fireball and shock dome: turbulent shells that grow out of the impact point
  const boom = (radius, frag, extra = {}) => {
    const m = new T.Mesh(new T.SphereGeometry(radius, 96, 64), new T.ShaderMaterial({ ...additive, ...extra,
      uniforms: { age: { value: 0 }, fade: { value: 0 } },
      vertexShader: `uniform float age;varying vec3 p,nn,w;${NOISE}
        void main(){p=position;float k=1.+(fbm(normalize(position)*4.+age*.7)-.5)*.7;vec4 wp=modelMatrix*vec4(position*k,1.);
          w=wp.xyz;nn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
      fragmentShader: frag }));
    m.visible = false; scene.add(m); return m;
  };
  const fireball = boom(1, `uniform float age,fade;varying vec3 p,nn,w;${NOISE}
    void main(){float f=fbm(normalize(p)*6.-age*1.3+fbm(normalize(p)*11.+age));float face=abs(dot(normalize(nn),normalize(cameraPosition-w)));
      float heat=clamp(f*1.7-age*.22,0.,1.);vec3 c=mix(vec3(.12,.02,.0),vec3(1.,.3,.02),smoothstep(.1,.5,heat));c=mix(c,vec3(1.,.92,.7),smoothstep(.55,.9,heat));
      float a=fade*pow(face,1.4)*smoothstep(.18,.55,f);gl_FragColor=vec4(c*a*1.5,a);}`);
  const shock = boom(1, `uniform float age,fade;varying vec3 p,nn,w;
    void main(){float rim=pow(1.-abs(dot(normalize(nn),normalize(cameraPosition-w))),3.);float a=rim*fade;gl_FragColor=vec4(vec3(.75,.85,1.)*a,a);}`, { side: T.DoubleSide });
  const flash = sprite(0xffffff), core = sprite(0xff6a18), fire = [0xfff0c0, 0xffa030, 0xff4a10].map(sprite), nova = sprite(0xffa050);
  const wave = new T.Mesh(new T.RingGeometry(.965, 1, 128), new T.MeshBasicMaterial({ color: 0xffb070, side: T.DoubleSide, ...additive }));
  wave.visible = false; scene.add(wave);

  // the inside of the planet: dark broken rock with glowing veins that slowly cool
  const crust = { value: new T.TextureLoader(manager).load('assets/interior/crust.jpg', t => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.needsUpdate = true; }) };
  const heat = { value: 1 }, flow = { value: 0 }, burn = { value: 0 }, skin = { value: null }, hasSkin = { value: 0 };
  const molten = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { heat, flow, skin, hasSkin, crust, scale: { value: 1 / R } },
    vertexShader: `attribute vec3 home;uniform float scale;varying vec3 o,w;
      void main(){o=(home+position)*scale;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform float heat,flow,hasSkin;uniform sampler2D skin,crust;varying vec3 o,w;${NOISE}
      void main(){vec3 nn=normalize(cross(dFdx(w),dFdy(w)));float r=length(o),light=.3+.7*abs(dot(nn,normalize(cameraPosition-w)));
        vec3 q=o*5.+vec3(0.,flow*.35,0.);float swirl=fbm(q+fbm(q*1.7+flow*.2)*2.2),vein=pow(1.-abs(swirl*2.-1.),6.);
        float grain=fbm(o*13.),band=r+(fbm(o*7.)-.5)*.12;
        // thin crust, dark mantle, blazing core
        vec3 rock=mix(vec3(.02,.014,.012),vec3(.22,.12,.07),grain)*light*(.6+.9*n3(o*34.));
        float deep=smoothstep(.92,.5,band);
        vec3 fire=mix(vec3(.55,.03,0.),vec3(1.,.42,.02),deep);fire=mix(fire,vec3(1.,.93,.6),smoothstep(.62,.42,band));
        float glow=(vein*(.55+deep)+deep*deep*.75)*(.25+heat);
        if(hasSkin>.5){vec3 wt=abs(nn)/(abs(nn.x)+abs(nn.y)+abs(nn.z));vec3 u=o*2.3+(vec3(fbm(o*5.),fbm(o*5.+3.),fbm(o*5.+7.))-.5)*.35;light=.62+.38*abs(dot(nn,normalize(cameraPosition-w)));
          vec3 tex=texture2D(skin,u.yz).rgb*wt.x+texture2D(skin,u.zx).rgb*wt.y+texture2D(skin,u.xy).rgb*wt.z;
          // molten parts of the picture glow by themselves; the outermost band shows layered crust rock
          vec3 hot=tex*smoothstep(.12,.55,tex.r-tex.b)*(.25+heat*(.45+deep));
          vec3 molt=pow(tex,vec3(.72))*light*(.8+.5*grain)+hot+fire*(vein*(.35+deep)+smoothstep(.75,.55,band)*.25)*(.35+heat);
          vec3 cu=texture2D(crust,u.yz*1.7).rgb*wt.x+texture2D(crust,u.zx*1.7).rgb*wt.y+texture2D(crust,u.xy*1.7).rgb*wt.z;
          gl_FragColor=vec4(mix(molt,cu*(light*1.15)+hot*.25,smoothstep(.86,.93,band)),1.);
          return;}
        float seam=smoothstep(.035,.0,abs(band-.93));
        gl_FragColor=vec4(rock*(1.-clamp(glow,0.,1.))+fire*clamp(glow*1.25,0.,1.5)+vec3(1.,.5,.1)*seam*heat,1.);}` });
  const core3 = new T.IcosahedronGeometry(R * .42, 5);
  core3.setAttribute('home', new T.BufferAttribute(new Float32Array(core3.attributes.position.count * 3), 3));
  const lava = new T.Mesh(core3, molten); lava.visible = false; scene.add(lava);

  // thin blue atmosphere, brightest on the day side
  const air = new T.Mesh(new T.SphereGeometry(R * 1.07, 64, 48), new T.ShaderMaterial({ ...additive, side: T.BackSide,
    vertexShader: 'varying vec3 nn,w;void main(){nn=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: 'varying vec3 nn,w;void main(){float d=abs(dot(normalize(nn),normalize(cameraPosition-w)));float rim=pow(clamp(d*2.6,0.,1.),2.);float day=.15+.85*smoothstep(-.3,.5,dot(normalize(nn),normalize(-w)));gl_FragColor=vec4(vec3(.25,.55,1.)*rim*day,rim*day);}' }));
  earth.m.add(air);

  // cracks and a heat wave that race across the surface before the planet gives way
  const seeds = Array.from({ length: 55 }, () => rand().normalize());
  const uni = { seeds: { value: seeds }, dir: { value: V().set(1, 0, 0) }, t: { value: 0 } };
  const cracks = new T.Mesh(new T.SphereGeometry(R * 1.004, 128, 96), new T.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 seeds[55],dir;uniform float t;varying vec3 p;${NOISE}
      void main(){vec3 q=normalize(p+.07*sin(p.yzx*11.)+.035*sin(p.zxy*27.));
        float a=-2.,b=-2.;for(int i=0;i<55;i++){float d=dot(q,seeds[i]);if(d>a){b=a;a=d;}else if(d>b)b=d;}
        float ang=acos(clamp(dot(p,dir),-1.,1.)),front=t*1.7,open=smoothstep(front,front-.5,ang);
        float line=(1.-smoothstep(0.,.006+.014*clamp(t/2.,0.,1.),a-b))*open;
        float crater=1.-smoothstep(.08,.16+t*.09,ang+(fbm(p*14.)-.5)*.3);
        float ring=exp(-pow((ang-front*.8)/.06,2.))*exp(-t*.9);
        float burn=smoothstep(front*.75,front*.75-.4,ang)*(.35+.4*fbm(p*9.));
        vec3 c=vec3(1.,.45,.08)*line*1.6+vec3(1.,.8,.5)*(crater*1.5+ring*1.3)+vec3(1.,.3,.03)*burn*fbm(p*25.)*.7;
        gl_FragColor=vec4(c,max(line,max(crater,burn*.7)));}` }));
  cracks.visible = false; earth.globe.add(cracks);

  // the planet broken into jagged chunks: real surface outside, rough rock inside
  const shards = new T.Group(); shards.visible = false; scene.add(shards);
  const surface = new T.MeshStandardMaterial({ map: earth.globe.material.map, roughness: .95, side: T.DoubleSide });
  surface.onBeforeCompile = shader => {
    shader.uniforms.burn = burn;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float burn;${NOISE}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        vec3 bp=vec3(vMapUv*vec2(46.,23.),0.);float ash=smoothstep(.3,.7,fbm(bp*.35)),ember=pow(1.-abs(fbm(bp)*2.-1.),9.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.22,.16,.14),ash*burn)+vec3(1.,.3,.02)*ember*burn*1.4;`);
  };
  const pieces = (() => {
    const src = new T.SphereGeometry(R, 144, 100).toNonIndexed(), p = src.attributes.position, uv = src.attributes.uv;
    const groups = seeds.map(() => []);
    for (let i = 0; i < p.count; i += 3) {
      const tri = [0, 1, 2].map(k => ({ p: V().fromBufferAttribute(p, i + k), u: uv.getX(i + k), v: uv.getY(i + k) }));
      const mid = wobble(V().add(tri[0].p).add(tri[1].p).add(tri[2].p).normalize());
      let best = 0; seeds.forEach((s, j) => { if (mid.dot(s) > mid.dot(seeds[best])) best = j; });
      groups[best].push(tri);
    }
    // the same point always moves the same way, so the broken faces stay closed
    const noise = (v, k) => (Math.abs(Math.sin(v.x * 191.3 + v.y * 473.7 + v.z * 269.1 + k * 17.7) * 43758.5) % 1) - .5;
    const inside = (v, depth) => {
      const lumps = Math.sin(v.x / R * 9) * Math.sin(v.y / R * 8) * Math.sin(v.z / R * 7);
      const out = v.clone().multiplyScalar(1 - depth * (.42 + .3 * lumps));
      return depth ? out.add(V().set(noise(v, 1), noise(v, 2), noise(v, 3)).multiplyScalar(R * .03)) : out;
    };
    return groups.filter(g => g.length).map(tris => {
      const centre = V(); tris.forEach(t => t.forEach(c => centre.add(c.p))); centre.divideScalar(tris.length * 3);
      const pos = [], uvs = [];
      const put = (v, u = 0, w = 0) => { pos.push(v.x - centre.x, v.y - centre.y, v.z - centre.z); uvs.push(u, w); };
      tris.forEach(t => t.forEach(c => put(c.p, c.u, c.v)));
      const outer = pos.length / 3, edges = new Map(), key = v => v.toArray().map(x => x.toFixed(4)).join();
      for (const t of tris) for (let k = 0; k < 3; k++) {
        const a = t[k].p, b = t[(k + 1) % 3].p, ka = key(a), kb = key(b);
        if (ka === kb) continue; // collapsed edge at the poles
        const id = ka < kb ? ka + kb : kb + ka;
        edges.has(id) ? edges.delete(id) : edges.set(id, [a, b]);
      }
      for (const [a, b] of edges.values()) for (const [o, i] of [[0, .3], [.3, .65], [.65, 1]])
        for (const v of [inside(a, o), inside(b, o), inside(b, i), inside(a, o), inside(b, i), inside(a, i)]) put(v);
      for (const t of tris) for (const c of t) put(inside(c.p, 1));
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
      g.addGroup(0, outer, 0); g.addGroup(outer, pos.length / 3 - outer, 1);
      g.setAttribute('home', new T.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => centre.toArray()).flat(), 3));
      g.computeVertexNormals();
      const mesh = new T.Mesh(g, [surface, molten]); shards.add(mesh);
      return { mesh, centre, vel: V(), spin: V(), from: V(), turn: new T.Quaternion() };
    });
  })();

  // streams of molten rock that stretch between neighbouring pieces and thin out
  const links = [];
  pieces.forEach((a, i) => pieces.map((b, j) => [a.centre.distanceTo(b.centre), j]).filter(([, j]) => j > i).sort((x, y) => x[0] - y[0]).slice(0, 2)
    .forEach(([, j]) => links.length < 70 && links.push({ a, b: pieces[j], sag: rand().multiplyScalar(R * .7) })));
  const strands = points(links.length * 36, .075), wa = V(), wb = V(), mid = V();
  const stream = since => {
    const pos = strands.p.geometry.attributes.position, col = strands.p.geometry.attributes.color;
    const fade = clamp(since * 3) * clamp(1 - since / 6.5); strands.p.visible = fade > 0;
    links.forEach((l, i) => {
      wa.copy(l.a.mesh.position).applyQuaternion(shards.quaternion).add(shards.position);
      wb.copy(l.b.mesh.position).applyQuaternion(shards.quaternion).add(shards.position);
      mid.copy(wa).add(wb).multiplyScalar(.5).add(l.sag).lerp(E, .25);
      const thin = clamp(1 - wa.distanceTo(wb) / (R * 4.5));
      for (let k = 0; k < 36; k++) {
        const u = k / 35, n_ = i * 36 + k, f = fade * thin * (.55 + .45 * Math.sin(k * 2.7 + i + time * 6)) * (.35 + .65 * Math.abs(u - .5) * 2);
        pos.setXYZ(n_, wa.x * (1 - u) ** 2 + mid.x * 2 * u * (1 - u) + wb.x * u * u, wa.y * (1 - u) ** 2 + mid.y * 2 * u * (1 - u) + wb.y * u * u, wa.z * (1 - u) ** 2 + mid.z * 2 * u * (1 - u) + wb.z * u * u);
        col.setXYZ(n_, f * 1.8, .8 * f * f + .12 * f, .12 * f * f);
      }
    });
    pos.needsUpdate = col.needsUpdate = true;
  };

  // hundreds of tumbling boulders thrown out with the big pieces
  const rubble = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ map: rockMap, color: 0x8a7a70, emissive: 0x6a1c00, roughness: 1, flatShading: true }), 420);
  rubble.visible = false; rubble.frustumCulled = false; scene.add(rubble);
  const boulders = Array.from({ length: 420 }, () => ({ pos: V(), vel: V(), spin: Math.random() * 6, size: .006 + Math.random() ** 3 * .035 }));
  const dummy = new T.Object3D();

  // thin moving cloud layer, shown only when clouds.jpg is supplied
  const clouds = new T.Mesh(new T.SphereGeometry(R * 1.002, 96, 64), new T.MeshStandardMaterial({ transparent: true, depthWrite: false }));
  clouds.visible = false; earth.globe.add(clouds);

  // the artwork in assets/skins/
  const picture = (file, apply) => {
    manager.itemStart(file);
    when.then(() => {
      new T.TextureLoader(manager).load(`assets/skins/${file}`, t => {
        t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; apply(t); t.needsUpdate = true;
      });
      manager.itemEnd(file);
    });
  };
  const skinned = (material, map) => { material.map = map; material.color.set(0xffffff); material.needsUpdate = true; };
  let hasFire = false;
  picture('clouds.webp', t => { t.colorSpace = T.NoColorSpace; clouds.material.alphaMap = t; clouds.material.needsUpdate = true; clouds.visible = true; });
  picture('inside.jpg', t => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; skin.value = t; hasSkin.value = 1; });
  picture('fireball.jpg', t => { hasFire = true; [...fire, nova].forEach((f, i) => { skinned(f.material, t); f.material.rotation = i * 2.1; }); });
  picture('spark.webp', t => {
    t.repeat.set(.34, .34); t.offset.set(.332, .333); // the ember sits in the middle of the picture
    for (const [group, size] of [[debris, .045]]) { group.p.material.map = t; group.p.material.size = size; group.p.material.needsUpdate = true; }
  });
  // film overlay: black bars, captions, white-out, skip and restore buttons
  const ui = document.createElement('div'); ui.className = 'cine-ui';
  ui.innerHTML = '<div class="cine-shade"></div><div class="cine-white"></div><div class="cine-bar top"></div><div class="cine-bar bottom"><span aria-live="polite"></span></div><button type="button" class="cine-skip">Skip ✕</button><button type="button" class="cine-restore" hidden></button>';
  wrap.append(ui);
  const white = ui.querySelector('.cine-white'), caption = ui.querySelector('span'), heal = ui.querySelector('.cine-restore');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // sound
  const names = ['approach', 'blast'], saved = [];
  const fetchSound = i => saved[i] ||= fetch(`assets/sfx/${names[i]}.mp3`)
    .then(x => x.ok ? x.arrayBuffer() : Promise.reject(new Error('HTTP ' + x.status)))
    .catch(e => { console.warn(`Sound ${names[i]}.mp3 did not load, using the built-in sound:`, e.message); saved[i] = null; return null; });
  when.then(() => names.forEach((_, i) => fetchSound(i)));

  // stand-in made in code, so there is sound even when the mp3 files are missing
  const madeUp = i => {
    const rate = audio.sampleRate, secs = i === 0 ? HIT : 5, buf = audio.createBuffer(1, Math.ceil(rate * secs), rate), d = buf.getChannelData(0);
    let low = 0;
    for (let k = 0; k < d.length; k++) {
      const t = k / rate, x = t / secs;
      low += (Math.random() * 2 - 1 - low) * (i === 0 ? .02 : .08 * (1 - x) + .006);
      const drone = Math.sin(6.283 * 55 * t) + Math.sin(6.283 * 58.3 * t) + .7 * x * x * Math.sin(6.283 * (233 + 90 * x * x) * t) * (.6 + .4 * Math.sin(6.283 * 7 * t));
      d[k] = i === 0 ? (drone * .22 + low * 3 * x) * (.25 + .75 * x * x) * Math.min(1, t * 2, (secs - t) * 4)
        : (low * 4 + Math.sin(6.283 * (60 * t - 4 * t * t)) * .6) * Math.exp(-t * .9);
      d[k] = Math.max(-1, Math.min(1, d[k]));
    }
    return buf;
  };

  let audio = null, playing = [];
  const decoded = [];
  const hush = () => { playing.forEach(s => s.stop()); playing = []; };
  const sound = async (i, volume = 1) => {
    if (!audio) return;
    let buffer = decoded[i];
    if (!buffer) {
      // give the file a moment; if it is not here yet, play the stand-in instead of staying silent
      const data = await Promise.race([fetchSound(i), new Promise(done => setTimeout(done, 700))]);
      if (data) buffer = decoded[i] = await audio.decodeAudioData(data.slice(0)).catch(() => null);
      buffer ||= madeUp(i);
    }
    if (time < 0 || (i === 0 && struck)) return;
    const s = audio.createBufferSource(); s.buffer = buffer; const g = audio.createGain(); g.gain.value = volume; s.connect(g).connect(audio.destination);
    s.start(0, i === 0 ? Math.min(time, buffer.duration) : 0); playing.push(s);
  };

  let roll = 0, userYaw = 0, userPitch = 0, time = -1, struck = false, broken = false, rebuild = -1;
  const E = V(), n = V(), side = V(), lift = V(), start = V(), bend = V(), end = V(), look = V(), tmp = V();
  const up = new T.Vector3(0, 1, 0);
  const path = (u, out) => out.copy(start).multiplyScalar((1 - u) ** 2)
    .addScaledVector(bend, 2 * u * (1 - u)).addScaledVector(end, u * u);

  // smooth (Catmull-Rom) flight through the key positions
  const drone = () => {
    let i = 0; while (i < FLIGHT.length - 2 && time > FLIGHT[i + 1][0]) i++;
    const a = FLIGHT[Math.max(0, i - 1)], b = FLIGHT[i], c = FLIGHT[i + 1], d = FLIGHT[Math.min(FLIGHT.length - 1, i + 2)];
    const x = clamp((time - b[0]) / (c[0] - b[0])), h = c[0] - b[0];
    const [focus, az, el, dist, bank, lens] = [1, 2, 3, 4, 5, 6].map(k => {
      const m1 = (c[k] - a[k]) / (c[0] - a[0]) * h, m2 = (d[k] - b[k]) / (d[0] - b[0]) * h, x2 = x * x, x3 = x2 * x;
      return (2 * x3 - 3 * x2 + 1) * b[k] + (x3 - 2 * x2 + x) * m1 + (-2 * x3 + 3 * x2) * c[k] + (x3 - x2) * m2;
    });
    roll = bank * Math.PI / 180;
    // phones are narrow: stay on the comet until it nears the Earth, and use a wider lens
    const tall = cam.aspect < 1, near = tall ? ease((time - 6) / 2.5) : 1;
    const A = az * Math.PI / 180, B = el * Math.PI / 180;
    const far = tall ? (Math.min(dist, 2.6) * (1 - near) + dist * near) * 1.25 : dist;
    const fov = tall ? lens + 14 : lens;
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    let aim = clamp(focus * near);
    if (tall) aim = struck ? .5 + .5 * ease((time - HIT) / 1.2) : Math.min(aim, .5); // keep comet and Earth both in frame
    look.copy(head.position).lerp(E, aim);
    const room = tall && !struck && time > 6 ? Math.max(far, head.position.distanceTo(E) * 2.5) : far;
    cam.position.copy(look).addScaledVector(n, Math.cos(B) * Math.cos(A) * room)
      .addScaledVector(side, Math.cos(B) * Math.sin(A) * room).addScaledVector(lift, Math.sin(B) * room);
  };

  // hard cuts laid over the drone flight
  const t1 = V();
  const shot = () => {
    const lens = v => { if (Math.abs(cam.fov - v) > .01) { cam.fov = v; cam.updateProjectionMatrix(); } };
    const wider = cam.aspect < 1 ? 14 : 0;
    if (time < 2.6) { // slow pass round the asteroid
      const a = .5 + time * .32; look.copy(head.position);
      cam.position.copy(head.position).addScaledVector(n, Math.cos(a) * .52).addScaledVector(side, Math.sin(a) * .52).addScaledVector(lift, .12); lens(34 + wider); roll = 0;
    } else if (time < 6.4) { // riding behind it, Earth ahead
      cam.position.copy(head.position).addScaledVector(n, .8 - (time - 2.6) * .05).addScaledVector(lift, .17).addScaledVector(side, .14);
      look.copy(E); lens(40 + wider); roll = .04;
    } else if (time > HIT - 1.5 && time < HIT + 1.1) { // low over the ground where it lands
      t1.crossVectors(n, up).normalize();
      const gap = struck ? 0 : Math.min(2, head.position.distanceTo(end)); // stand further back while it is still coming in
      cam.position.copy(end).addScaledVector(t1, .9 + gap * .75 + Math.max(0, time - HIT) * .25).addScaledVector(n, .22 + gap * .25).addScaledVector(lift, .1);
      look.copy(end).addScaledVector(n, .1 + gap * .4); lens(46 + wider); roll = -.1;
    }
  };

  // inverse-square pull back toward the planet's centre
  const GM = .055, pull = V();
  const fall = (pos, vel, step) => { pull.copy(E).sub(pos); const d = Math.max(R * .7, pull.length()); vel.addScaledVector(pull.normalize(), GM / (d * d) * step); };

  // the asteroid hits: a flash, a spray of ejecta, and cracks start to spread
  const impact = () => {
    struck = true; head.visible = coma.visible = false; keyLight.intensity = 0;
    earth.globe.updateWorldMatrix(true, false);
    uni.dir.value.copy(earth.globe.worldToLocal(tmp.copy(end))).normalize(); uni.t.value = 0; cracks.visible = true;
    for (const d of debris.items) {
      d.pos.copy(end); d.life = 0; d.max = 2 + Math.random() * 6;
      // an ejecta curtain: most material leaves at 30–60 degrees from the ground
      const t1 = V().crossVectors(n, up).normalize(), t2 = V().crossVectors(n, t1), az = Math.random() * 6.283, el = .5 + Math.random() * .55;
      d.vel.copy(n).multiplyScalar(Math.cos(el)).addScaledVector(t1, Math.sin(el) * Math.cos(az)).addScaledVector(t2, Math.sin(el) * Math.sin(az))
        .multiplyScalar(.14 + Math.random() ** 2.2 * .75);
      d.pos.addScaledVector(rand(), .04);
    }
    debris.p.visible = true; hush(); sound(1, .55);
  };
  // the planet can no longer hold together
  const shatter = () => {
    broken = true; cracks.visible = false; air.visible = false;
    earth.globe.updateWorldMatrix(true, false);
    earth.globe.getWorldPosition(shards.position); earth.globe.getWorldQuaternion(shards.quaternion);
    const local = uni.dir.value;
    for (const s of pieces) {
      const out = s.centre.clone().normalize(), close = Math.max(0, out.dot(local));
      s.mesh.position.copy(s.centre); s.mesh.quaternion.identity();
      s.vel.copy(out).multiplyScalar(.17 + Math.random() * .17 + close * .34).addScaledVector(local, -.08).add(rand().multiplyScalar(.08));
      s.spin.copy(rand()).multiplyScalar(1.5);
    }
    for (const b of boulders) {
      const out = rand().normalize();
      b.pos.copy(E).addScaledVector(out, R * (.4 + Math.random() * .6));
      b.vel.copy(out).multiplyScalar(.2 + Math.random() ** 2 * .9);
    }
    shards.visible = lava.visible = rubble.visible = true; earth.globe.visible = false;
    lava.position.copy(E); wave.position.copy(E);
    wave.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), tmp.copy(n).addScaledVector(up, 1).normalize());
    sound(1);
  };

  const beginRebuild = () => {
    if (rebuild >= 0 || !broken) return;
    rebuild = 0; heal.hidden = true;
    for (const s of pieces) { s.from.copy(s.mesh.position); s.turn.copy(s.mesh.quaternion); }
  };

  const clear = () => {
    [head, coma, tail.p, debris.p, strands.p, flash, core, wave, shards, lava, rubble, cracks, nova, fireball, shock, ...fire].forEach(o => { o.visible = false; });
    earth.globe.visible = true; air.visible = true; heal.hidden = true; white.style.opacity = 0;
  };
  const finish = () => {
    if (time < 0) return;
    time = -1; hush(); clear(); cam.fov = 40; onEnd();
  };
  ui.querySelector('.cine-skip').onclick = finish;
  heal.onclick = beginRebuild;
  addEventListener('keydown', e => { if (e.key === 'Escape') finish(); }, { signal });

  return {
    get playing() { return time >= 0; },
    finish() { if (time >= 0) finish(); },
    destroy() { if (time >= 0) finish(); hush(); audio?.close().catch(() => {}); audio = null; },
    orbit(dx, dy) { userYaw -= dx * .006; userPitch = Math.min(.9, Math.max(-.9, userPitch - dy * .004)); },
    play() {
      if (time >= 0) return;
      // start the sound system first, while the browser still counts this as the visitor's tap
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: play even with the silent switch on
        audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
      } catch { audio = null; }
      clear(); onStart();
            E.copy(earth.m.position);
      const sunward = E.clone().negate().normalize(), across = V().crossVectors(up, sunward).normalize();
      n.copy(sunward).multiplyScalar(.3).addScaledVector(across, .85).addScaledVector(up, .35).normalize();
      side.copy(sunward).addScaledVector(up, .25).addScaledVector(n, -sunward.dot(n)).normalize();
      lift.crossVectors(n, side).normalize(); if (lift.y < 0) lift.negate();
      start.copy(E).addScaledVector(n, 13).addScaledVector(up, 2.5);
      bend.copy(E).addScaledVector(n, 5); end.copy(E).addScaledVector(n, R);
      head.position.copy(start);
      for (const s of tail.items) { s.life = 0; s.max = 0; }
      head.visible = tail.p.visible = true; keyLight.intensity = 1.6; userYaw = userPitch = 0; struck = broken = false; rebuild = -1; time = 0;
      sound(0);
    },
    update(dt) {
      if (time < 0) return;
      time += dt;
      if (time >= HIT && !struck) impact();
      if (time >= BREAK && !broken) shatter();
      const after = time - HIT, since = time - BREAK;
      const slow = dt * (since < 1.2 ? .4 : since < 2.8 ? .7 : 1); // slow motion as it breaks
      flow.value += dt; clouds.rotation.y += dt * .03;
      burn.value = broken ? ease(since / 2.5) * (rebuild < 0 ? 1 : 1 - ease(rebuild / REBUILD)) : 0;

      if (!struck) {
        const x = time / HIT; path(.62 * x + .38 * x ** 4, head.position);
        head.rotation.x += dt * 1.3; head.rotation.y += dt * .9;
        // empty space has no air to glow in: heating starts only at the atmosphere
        const entry = clamp(1 - (head.position.distanceTo(E) - R) / (R * .9));
        coma.visible = entry > 0; coma.position.copy(head.position).addScaledVector(n, -.07);
        coma.scale.setScalar(.2 + entry * .55 + Math.sin(time * 37) * .03); coma.material.opacity = entry * .9;
        head.material.emissiveIntensity = entry * entry * 2.2;
        keyLight.position.copy(head.position).add(E.clone().negate().normalize()).addScaledVector(lift, .6); keyLight.target.position.copy(head.position);
      }
      // tail: sparks born at the head trail back the way it came
      const col = tail.p.geometry.attributes.color, pos = tail.p.geometry.attributes.position;
      const entry = clamp(1 - (head.position.distanceTo(E) - R) / (R * 1.4));
      let born = struck || !entry ? 0 : Math.ceil(dt * entry * 700);
      tail.items.forEach((s, i) => {
        s.life += dt;
        if (s.life >= s.max && born > 0) {
          born--; s.life = 0; s.max = .5 + Math.random() * 1.4;
          s.pos.copy(head.position).add(rand().multiplyScalar(.12));
          s.vel.copy(n).multiplyScalar(.5 + Math.random() * 1.1).add(rand().multiplyScalar(.3));
        }
        const f = Math.max(0, 1 - s.life / (s.max || 1));
        s.pos.addScaledVector(s.vel, dt); pos.setXYZ(i, s.pos.x, s.pos.y, s.pos.z);
        col.setXYZ(i, (.16 + .84 * entry) * f * f, (.13 + .3 * entry) * f * f, (.11 - .05 * entry) * f * f);
      });
      pos.needsUpdate = col.needsUpdate = true;

      if (struck) {
        uni.t.value = after;
        const back = rebuild < 0 ? 0 : ease((rebuild += dt) / REBUILD);
        const dc = debris.p.geometry.attributes.color, dp = debris.p.geometry.attributes.position;
        const pace = dt * (after < 1 ? .35 : .9);
        debris.items.forEach((d, i) => {
          d.life += pace * .7; fall(d.pos, d.vel, pace); d.pos.addScaledVector(d.vel, pace);
          if (!broken && d.pos.distanceTo(E) < R * .995) { d.life = d.max; }
          const f = Math.max(0, 1 - d.life / d.max) * (1 - back);
          dp.setXYZ(i, d.pos.x, d.pos.y, d.pos.z); dc.setXYZ(i, f, .55 * f * f, .2 * f * f * f);
        });
        dp.needsUpdate = dc.needsUpdate = true;
        flash.visible = after < 1.2; flash.position.copy(end).addScaledVector(n, .05);
        flash.scale.setScalar(.3 + ease(after / .4) * 2.6); flash.material.opacity = Math.max(0, 1 - after / 1.2);
        fire.forEach((f, i) => {
          f.visible = after < 2.5 + i; f.position.copy(end).addScaledVector(n, .05 + after * (.06 + i * .04));
          f.scale.setScalar((.2 + i * .15 + Math.sqrt(Math.max(0, after)) * (.3 + i * .18)) * (hasFire ? 2 : 1));
          f.material.opacity = clamp(1 - after / (2.5 + i)) * (.85 - i * .15);
        });
        const at = tmp.copy(end).addScaledVector(n, .02 + Math.min(after, 3) * .07);
        fireball.visible = after < 4.5 && rebuild < 0; fireball.position.copy(at); fireball.scale.setScalar(.04 + .5 * (1 - Math.exp(-after * 1.3)) + after * .035);
        fireball.material.uniforms.age.value = after; fireball.material.uniforms.fade.value = clamp(1 - after / 4.5);
        shock.visible = after < 2 && rebuild < 0; shock.position.copy(end); shock.scale.setScalar(.05 + after * .62);
        shock.material.uniforms.fade.value = clamp(1 - after / 2) * .7;
        white.style.opacity = !calm ? Math.max(0, .8 - after * 2.4, since >= 0 ? .85 - since * 1.8 : 0) : 0;
      }

      if (broken) {
        const back = rebuild < 0 ? 0 : ease(rebuild / REBUILD);
        for (const s of pieces) {
          if (rebuild < 0) {
            tmp.copy(E).sub(shards.position); // pieces are positioned inside the spinning group
            pull.copy(s.mesh.position).negate(); s.vel.addScaledVector(pull.normalize(), GM * .9 / Math.max(.2, s.mesh.position.lengthSq()) * slow * .45);
            s.mesh.position.addScaledVector(s.vel, slow);
            s.mesh.rotation.x += s.spin.x * slow; s.mesh.rotation.y += s.spin.y * slow; s.mesh.rotation.z += s.spin.z * slow;
          } else {
            s.mesh.position.lerpVectors(s.from, s.centre, back); s.mesh.quaternion.copy(s.turn).slerp(new T.Quaternion(), back);
          }
        }
        if (rebuild < 0) stream(since); else strands.p.visible = false;
        boulders.forEach((b, i) => {
          if (rebuild < 0) { fall(b.pos, b.vel, slow * .6); b.pos.addScaledVector(b.vel, slow); b.spin += slow; }
          dummy.position.copy(b.pos).lerp(E, back); dummy.rotation.set(b.spin, b.spin * 1.7, i);
          dummy.scale.setScalar(b.size * (1 - back)); dummy.updateMatrix(); rubble.setMatrixAt(i, dummy.matrix);
        });
        rubble.instanceMatrix.needsUpdate = true;
        heat.value = rebuild < 0 ? Math.max(.12, Math.exp(-since * .22)) : .12 + Math.sin(back * Math.PI) * .9;
        lava.rotation.y += dt * .4; lava.scale.setScalar(clamp(1 - since / 9) * (1 - back) + back * 1.6);
        core.visible = true; core.position.copy(E); core.scale.setScalar(1.5 + Math.sin(time * 9) * .06);
        core.material.opacity = clamp(1 - since / 7) * .55 * (1 - back) + Math.sin(back * Math.PI) * .5;
        nova.visible = since < 3.5 && rebuild < 0; nova.position.copy(E);
        nova.scale.setScalar(1.2 + Math.sqrt(Math.max(0, since)) * 2.6); nova.material.opacity = clamp(1 - since / 3.5) ** 1.5 * .85;
        wave.visible = since < 1.2 && rebuild < 0; wave.scale.setScalar(R + Math.max(0, since) * 1.7);
        wave.material.opacity = clamp(1 - since / 1.2) * .12;
      }

      drone();
      if (!calm) shot();
      if (struck && !calm) { // a jolt at the hit, a rising tremor, then the big break
        const shake = broken ? .2 * Math.exp(-since * 1.8) : .1 * Math.exp(-after * 3) + .012 * after;
        cam.position.add(rand().multiplyScalar(shake));
      }
      // dragging swings the drone around whatever it is filming
      tmp.copy(cam.position).sub(look).applyAxisAngle(up, userYaw);
      const right = V().crossVectors(up, tmp).normalize(); tmp.applyAxisAngle(right, userPitch); cam.position.copy(look).add(tmp);
      if (!calm) { // slight hand-held drift
        cam.position.x += Math.sin(time * 1.7) * .012; cam.position.y += Math.sin(time * 2.3 + 1) * .01;
      }
      cam.lookAt(look);
      if (!calm) cam.rotateZ(roll);

      // the restore button pops up, and presses itself after 5 seconds
      if (time >= OFFER && rebuild < 0) {
        const left = Math.ceil(OFFER + AUTO - time);
        heal.hidden = false; heal.textContent = `↺ Restore Earth · ${Math.max(1, left)}s`;
        if (left <= 0) beginRebuild();
      }
      caption.textContent = rebuild >= 0 ? 'Putting the world back together…' : time < 3 ? 'An asteroid, on a path no one saw in time.'
        : time < 6 ? 'On a collision course…' : time < HIT ? 'Brace for impact.' : time < HIT + 1 ? 'IMPACT' : !broken ? 'The crust is giving way…' : time < OFFER ? 'The pale blue dot is gone.' : 'Fiction: no real asteroid could break Earth apart.';
      if (rebuild >= REBUILD + .8) finish();
    }
  };
}
