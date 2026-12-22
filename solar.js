const st=document.getElementById('solar-stage'),$=i=>document.getElementById(i);
async function start(){try{
const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
const r=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,1.75));
const H=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n)},M=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
function N(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=x-i,v=y-j,w=z-k,q=d=>M(M(H(i,j,k+d),H(i+1,j,k+d),u),M(H(i,j+1,k+d),H(i+1,j+1,k+d),u),v);return M(q(0),q(1),w)}
function tex(cols,bands){const c=document.createElement('canvas');c.width=384;c.height=192;const x=c.getContext('2d'),im=x.createImageData(384,192),C=cols.map(h=>new T.Color(h).getHex());
for(let p=0;p<384*192;p++){const lo=p%384/384*6.2832,la=(p/384|0)/192*3.1416,X=Math.sin(la)*Math.cos(lo),Y=Math.cos(la),Z=Math.sin(la)*Math.sin(lo);let f=0,a=.5,m=3;for(let o=0;o<5;o++){f+=a*N(X*m+7,Y*m*(bands?4:1),Z*m);a*=.5;m*=2.1}
if(bands)f=.5+.5*Math.sin(Y*14+f*7);const t=Math.min(.999,Math.max(0,(f-.25)*(bands?1.3:2)))*(C.length-1),i=t|0,A=C[i],B=C[Math.min(i+1,C.length-1)];[16,8,0].forEach((sh,n)=>im.data[p*4+n]=M(A>>sh&255,B>>sh&255,t-i));im.data[p*4+3]=255}
x.putImageData(im,0,0);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx}
const s=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.1,500);s.add(new T.AmbientLight(0xffffff,.18),new T.PointLight(0xfff1d6,3,0,0));
const ball=(rad,m)=>new T.Mesh(new T.SphereGeometry(rad,48,32),m);
s.add(ball(2.6,new T.MeshBasicMaterial({map:tex(['#d9480f','#ff7a00','#ffb52e','#ffe27a'])})));
const D=[['Mercury',.45,4.5,['#8c8680','#5d5853','#b5aea5'],0],['Venus',.8,6.5,['#d9b27c','#f0d9a8','#b98a4e'],1],['Earth',.85,9,0,0],['Mars',.6,11.5,['#b5522e','#7a331c','#d98a5f'],0],['Jupiter',1.9,16,['#c9a27e','#efe0c8','#9a6b4b','#d8b99a'],1],['Saturn',1.6,21.5,['#d8c08f','#efe2bd','#a98f62'],1],['Uranus',1.15,26,['#9fd6da','#b9e6e8','#7fc0c8'],1],['Neptune',1.1,30,['#3f63c9','#6c8fe0','#2b4596'],1]];
const P={};D.forEach(([n,rad,d,c,b],i)=>{const map=c?tex(c,b):new T.TextureLoader().load('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/earth_atmos_2048.jpg',t=>t.colorSpace=T.SRGBColorSpace);
const m=ball(rad,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:b?.3:2.5,roughness:.9}));s.add(m);const at=ball(rad*1.12,new T.ShaderMaterial({side:1,transparent:true,depthWrite:false,blending:2,uniforms:{col:{value:new T.Color(c?c[1]:'#4a8cff')}},vertexShader:'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 col;varying vec3 n,v;void main(){float k=max(-dot(n,normalize(v)),0.);gl_FragColor=vec4(col,pow(k*2.,2.)*.55);}'}));m.add(at);
const o=new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({length:128},(_,k)=>new T.Vector3(Math.cos(k/20.3718)*d,0,Math.sin(k/20.3718)*d))),new T.LineBasicMaterial({color:0x33415c}));s.add(o);
if(n=='Saturn')for(let k=0;k<5;k++){const g=new T.Mesh(new T.RingGeometry(rad*(1.3+k*.2),rad*(1.45+k*.2),96),new T.MeshBasicMaterial({color:k%2?0x8d7a55:0xd8c596,side:2,transparent:true,opacity:.75-k*.08}));g.rotation.x=-1.25;m.add(g)}
P[n]={m,d,rad,a:i*1.9,v:1/Math.pow(d,1.3)}});
s.add(new T.Points(new T.BufferGeometry().setFromPoints(Array.from({length:1500},()=>new T.Vector3().randomDirection().multiplyScalar(180+Math.random()*120))),new T.PointsMaterial({color:0xcfd8ee,size:.7})));
const c=r.domElement;let yaw=0,px=null;c.onpointerdown=e=>{px=e.clientX;c.setPointerCapture(e.pointerId)};c.onpointerup=c.onpointercancel=()=>px=null;c.onpointermove=e=>{if(px!==null){yaw+=(e.clientX-px)*.008;px=e.clientX}};c.id='sol';st.after(c);st.style.display='none';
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
if(focus){const q=focus.m.position,k=focus.rad*5*far,u=q.clone().normalize();want.set(q.x-u.x*k*.6+u.z*k*.8,k*.35,q.z-u.z*k*.6-u.x*k*.8)}else want.set(Math.sin(yaw)*42*far,19*far,Math.cos(yaw)*42*far);
cam.position.lerp(want,.05);look.lerp(focus?focus.m.position:zero,.08);cam.lookAt(look);r.render(s,cam)});
}catch(e){console.warn('3D solar system unavailable',e)}}
if(st)new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();start()}},{rootMargin:'600px'}).observe(st);
