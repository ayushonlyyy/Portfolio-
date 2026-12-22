const st=document.getElementById('solar-stage'),$=i=>document.getElementById(i);
async function start(){try{
const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
const r=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,1.75));
function tex(cols,bands,spots){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle=cols[0];x.fillRect(0,0,512,256);
for(let i=0;i<spots;i++){x.globalAlpha=.05+Math.random()*.2;x.fillStyle=cols[i%cols.length];const y=Math.random()*256;
if(bands)x.fillRect(0,y,512,2+Math.random()*16);else{x.beginPath();x.arc(Math.random()*512,y,1+Math.random()**3*22,0,7);x.fill()}}
const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const s=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.1,500);s.add(new T.AmbientLight(0xffffff,.18),new T.PointLight(0xfff1d6,3,0,0));
const ball=(rad,m)=>new T.Mesh(new T.SphereGeometry(rad,48,32),m);
s.add(ball(2.6,new T.MeshBasicMaterial({map:tex(['#ffb52e','#ff7a00','#ffe27a','#d9480f'],false,2500)})));
const D=[['Mercury',.45,4.5,['#8c8680','#5d5853','#b5aea5'],0],['Venus',.8,6.5,['#d9b27c','#f0d9a8','#b98a4e'],1],['Earth',.85,9,0,0],['Mars',.6,11.5,['#b5522e','#7a331c','#d98a5f'],0],['Jupiter',1.9,16,['#c9a27e','#efe0c8','#9a6b4b','#d8b99a'],1],['Saturn',1.6,21.5,['#d8c08f','#efe2bd','#a98f62'],1],['Uranus',1.15,26,['#9fd6da','#b9e6e8','#7fc0c8'],1],['Neptune',1.1,30,['#3f63c9','#6c8fe0','#2b4596'],1]];
const P={};D.forEach(([n,rad,d,c,b],i)=>{const map=c?tex(c,b,b?140:1400):new T.TextureLoader().load('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/earth_atmos_2048.jpg',t=>t.colorSpace=T.SRGBColorSpace);
const m=ball(rad,new T.MeshStandardMaterial({map,roughness:1}));s.add(m);
const o=new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({length:128},(_,k)=>new T.Vector3(Math.cos(k/20.3718)*d,0,Math.sin(k/20.3718)*d))),new T.LineBasicMaterial({color:0x33415c}));s.add(o);
if(n=='Saturn')for(let k=0;k<5;k++){const g=new T.Mesh(new T.RingGeometry(rad*(1.3+k*.2),rad*(1.45+k*.2),96),new T.MeshBasicMaterial({color:k%2?0x8d7a55:0xd8c596,side:2,transparent:true,opacity:.75-k*.08}));g.rotation.x=-1.25;m.add(g)}
P[n]={m,d,rad,a:i*1.9,v:1/Math.pow(d,1.3)}});
const c=r.domElement;c.id='sol';st.after(c);st.style.display='none';
let focus=null,run=!matchMedia('(prefers-reduced-motion:reduce)').matches,seen=true;
document.querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>focus=P[b.dataset.pick]));
$('orbit-toggle')?.addEventListener('click',()=>run=!run);
const all=document.createElement('button');all.className='lab-button';all.textContent='View whole system';all.onclick=()=>focus=null;c.after(all);
new ResizeObserver(()=>{const w=c.parentElement.clientWidth,h=Math.min(w*1.1,640);r.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}).observe(c.parentElement);
new IntersectionObserver(e=>seen=e[0].isIntersecting).observe(c);
const look=new T.Vector3(),want=new T.Vector3(),zero=new T.Vector3();
r.setAnimationLoop(()=>{if(!seen)return;const v=run?+($('orbit-speed')?.value||1):0;
for(const p of Object.values(P)){p.a+=p.v*v*.08;p.m.position.set(Math.cos(p.a)*p.d,0,Math.sin(p.a)*p.d);p.m.rotation.y+=.004}
const far=Math.max(1,1.3/cam.aspect);
if(focus){const q=focus.m.position,k=focus.rad*5*far,u=q.clone().normalize();want.set(q.x-u.x*k*.6+u.z*k*.8,k*.35,q.z-u.z*k*.6-u.x*k*.8)}else want.set(0,28*far,42*far);
cam.position.lerp(want,.05);look.lerp(focus?focus.m.position:zero,.08);cam.lookAt(look);r.render(s,cam)});
}catch(e){console.warn('3D solar system unavailable',e)}}
if(st)new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();start()}},{rootMargin:'600px'}).observe(st);
