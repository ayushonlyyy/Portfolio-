const old=document.getElementById('earth-canvas'),$=i=>document.getElementById(i);
async function start(){try{
const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
const L=new T.TextureLoader(),P='https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/earth_';
const [day,night,cl]=await Promise.all(['assets/planets/earth.jpg','assets/planets/earth_night.jpg',P+'clouds_1024.png'].map(f=>L.loadAsync(f)));
const r=new T.WebGLRenderer({antialias:true,alpha:true});r.setPixelRatio(Math.min(devicePixelRatio,1.75));
const c=r.domElement;c.id='gl';c.tabIndex=0;c.setAttribute('aria-label','3D Earth. Drag or use arrow keys to rotate.');old.after(c);old.style.display='none';
const s=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.1,50),g=new T.Group();s.add(g);
const sun={value:new T.Vector3(-.8,.35,.6).normalize()},geo=new T.SphereGeometry(1,96,64);
const V='varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
g.add(new T.Mesh(geo,new T.ShaderMaterial({uniforms:{d:{value:day},l:{value:night},sun},vertexShader:V,fragmentShader:'uniform sampler2D d,l;uniform vec3 sun;varying vec2 u;varying vec3 n,v;void main(){float k=dot(n,sun),m=smoothstep(-.15,.3,k),rim=pow(1.-max(dot(n,normalize(v)),0.),3.);vec3 c=mix(texture2D(l,u).rgb*1.3,texture2D(d,u).rgb*(.25+max(k,0.)),m);gl_FragColor=vec4(c+vec3(.25,.5,.9)*rim*(m*.9+.08),1.);}'})));
const clouds=new T.Mesh(geo,new T.MeshLambertMaterial({map:cl,transparent:true,depthWrite:false}));clouds.scale.setScalar(1.008);g.add(clouds);
const li=new T.DirectionalLight(0xffffff,3);li.position.copy(sun.value);s.add(li);
const z=$('earth-zoom'),z0=z?+z.value||1:1,out=document.createElement('output');out.id='coord';c.after(out);
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let spin=!still,x=.35,y=-2.9,zoom=1,seen=true,pts=new Map(),gap=0;
const clamp=(a,l,h)=>Math.min(h,Math.max(l,a));
z?.addEventListener('input',()=>zoom=z.value/z0);
$('earth-spin')?.addEventListener('click',()=>spin=!spin);
$('earth-reset')?.addEventListener('click',()=>{x=.35;y=-2.9;zoom=1});
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);pts.set(e.pointerId,e)};
c.onpointerup=c.onpointercancel=e=>{pts.delete(e.pointerId);gap=0};
c.onpointermove=e=>{const p=pts.get(e.pointerId);if(!p)return;pts.set(e.pointerId,e);
if(pts.size>1){const[a,b]=[...pts.values()],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(gap)zoom=clamp(zoom*d/gap,.7,2);gap=d}
else{y+=(e.clientX-p.clientX)*.006;x=clamp(x+(e.clientY-p.clientY)*.006,-1.4,1.4)}};
c.onkeydown=e=>{const k={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];if(k){e.preventDefault();y+=k[0];x=clamp(x+k[1],-1.4,1.4)}};
const ro=new ResizeObserver(()=>{const w=c.parentElement.clientWidth;r.setSize(w,w)});ro.observe(c.parentElement);
new IntersectionObserver(e=>seen=e[0].isIntersecting).observe(c);
r.setAnimationLoop(()=>{if(!seen)return;if(spin&&!pts.size){y+=.0012;clouds.rotation.y+=.00025}g.rotation.set(x,y,0);cam.position.z=3.6/zoom;
const lon=((-90-y*180/Math.PI)%360+540)%360-180,lat=x*180/Math.PI;out.textContent=`${Math.abs(lat).toFixed(1)}° ${lat<0?'S':'N'}, ${Math.abs(lon).toFixed(1)}° ${lon<0?'W':'E'}`;r.render(s,cam)});
addEventListener('pagehide',e=>{if(!e.persisted){r.setAnimationLoop(null);ro.disconnect();geo.dispose();[day,night,cl].forEach(t=>t.dispose());r.dispose()}});
}catch(e){console.warn('3D Earth unavailable, keeping the 2D globe',e)}}
if(old)new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();start()}},{rootMargin:'600px'}).observe(old);
