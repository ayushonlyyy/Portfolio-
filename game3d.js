const $=i=>document.getElementById(i),box=$('g3'),btn=$('g3b'),out=$('g3s');
let T,r,s,cam,ship,items=[],score=0,lives=0,x=0,y=0,c;
async function init(){T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
r=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,1.5));c=r.domElement;c.tabIndex=0;c.setAttribute('aria-label','3D star catching game');out.before(c);
s=new T.Scene();s.fog=new T.Fog(0,12,45);cam=new T.PerspectiveCamera(60,1.2,.1,100);cam.position.set(0,1.4,6);
const L=new T.DirectionalLight(0xffffff,2.5);L.position.set(3,5,4);s.add(L,new T.AmbientLight(0x8899cc,.8));
ship=new T.Mesh(new T.TorusGeometry(.7,.09,16,48),new T.MeshStandardMaterial({color:0xc6a267,metalness:.8,roughness:.3}));s.add(ship);
const gold=new T.MeshStandardMaterial({color:0xffd36b,emissive:0x8a5a00}),rock=new T.MeshStandardMaterial({color:0x8b4a3c,flatShading:true});
items=Array.from({length:14},(_,i)=>{const bad=i%3==0,m=new T.Mesh(bad?new T.DodecahedronGeometry(.45):new T.OctahedronGeometry(.3),bad?rock:gold);m.bad=bad;reset(m,-10-i*3);s.add(m);return m});
const size=()=>{const w=box.clientWidth,h=Math.min(w*.9,460);r.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()};new ResizeObserver(size).observe(box);size();
c.onpointermove=c.onpointerdown=e=>{const b=c.getBoundingClientRect();x=((e.clientX-b.left)/b.width-.5)*6;y=(.5-(e.clientY-b.top)/b.height)*4};
c.onkeydown=e=>{const k={ArrowLeft:[-.6,0],ArrowRight:[.6,0],ArrowUp:[0,.5],ArrowDown:[0,-.5]}[e.key];if(k){e.preventDefault();x=Math.max(-3,Math.min(3,x+k[0]));y=Math.max(-2,Math.min(2,y+k[1]))}};
let seen=true,last=0;const loop=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;if(!seen)return;ship.position.x+=(x-ship.position.x)*.2;ship.position.y+=(y-ship.position.y)*.2;
if(lives>0)for(const m of items){const z=m.position.z;m.position.z+=dt*(9+score*.2);m.rotation.x+=dt;m.rotation.y+=dt*2;
if(z<0&&m.position.z>=0&&Math.hypot(m.position.x-ship.position.x,m.position.y-ship.position.y)<.85){m.bad?lives--:score++;reset(m);out.textContent=lives?`Score ${score}, lives ${lives}`:`Game over. Score ${score}`;btn.hidden=lives>0}
else if(m.position.z>5)reset(m)}r.render(s,cam)};new IntersectionObserver(e=>r.setAnimationLoop(e[0].isIntersecting?loop:null)).observe(c)}
function reset(m,z=-42){m.position.set((Math.random()-.5)*6,(Math.random()-.5)*4,z)}
btn?.addEventListener('click',async()=>{btn.disabled=true;try{if(!r)await init();score=0;lives=3;items.forEach((m,i)=>reset(m,-10-i*3));out.textContent='Score 0, lives 3';btn.hidden=true;c.focus({preventScroll:true})}catch(e){out.textContent='3D game could not load. Check your connection and try again.'}btn.disabled=false});
