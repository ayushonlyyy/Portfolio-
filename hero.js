// Procedural Earth horizon (original shader, no image asset) + mobile menu
const hz=document.getElementById('top'),c=document.getElementById('sky'),g=c.getContext('webgl');
const b=document.getElementById('menu'),set=o=>{document.body.classList.toggle('menu',o);b.setAttribute('aria-expanded',o)};
b.onclick=()=>set(!document.body.classList.contains('menu'));
addEventListener('click',e=>e.target.closest('#dots a')&&set(false));addEventListener('keydown',e=>e.key==='Escape'&&set(false));
if(g){
const p=g.createProgram();
[[35633,'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'],[35632,`precision highp float;uniform vec2 r;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.1;a*=.5;}return v;}
void main(){vec2 u=gl_FragCoord.xy/r.y;float w=r.x/r.y;vec2 C=w>1.?vec2(w*.78,-.95):vec2(w*.6,-.72);float R=w>1.?1.5:1.08;
vec2 q=(u-C)/R;float d=length(q);vec3 col=vec3(.012,.022,.05);
col+=step(.997,h(floor(gl_FragCoord.xy/2.)))*.5*h(floor(gl_FragCoord.xy));
vec3 L=normalize(vec3(-.45,.75,.45));float sun=max(dot(q/d,normalize(L.xy)),0.);
col+=vec3(.18,.45,.95)*exp(-max(d-1.,0.)*38.)*(.25+sun);
if(d<1.){vec3 N=vec3(q,sqrt(1.-d*d));vec2 s=vec2(atan(N.x,N.z)+t*.006,asin(N.y))*3.;
vec3 e=mix(vec3(.015,.09,.22),vec3(.09,.13,.1),smoothstep(.52,.6,fb(s*1.3)));
e=mix(e,vec3(.8,.84,.88),smoothstep(.45,.82,fb(s*2.4+fb(s*4.)*1.6)));
float l=smoothstep(-.1,.8,dot(N,L));col=e*l*1.15+vec3(.2,.48,.95)*pow(1.-N.z,2.5)*(.15+l);}
col+=vec3(1.,.82,.55)*pow(sun,60.)*exp(-abs(d-1.)*22.)*.8;gl_FragColor=vec4(col,1);}`]].forEach(([k,s])=>{const o=g.createShader(k);g.shaderSource(o,s);g.compileShader(o);g.attachShader(p,o)});
g.linkProgram(p);g.useProgram(p);g.bindBuffer(34962,g.createBuffer());g.bufferData(34962,new Float32Array([-1,-1,3,-1,-1,3]),35044);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,5126,false,0,0);
const R=g.getUniformLocation(p,'r'),T=g.getUniformLocation(p,'t'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let on=true,last=0;
const draw=ms=>{const k=Math.min(devicePixelRatio,1.25),W=c.clientWidth*k|0,H=c.clientHeight*k|0;if(c.width!==W||c.height!==H){c.width=W;c.height=H}g.viewport(0,0,W,H);g.uniform2f(R,W,H);g.uniform1f(T,ms/1000);g.drawArrays(4,0,3)};
const loop=ms=>{if(on&&ms-last>66){last=ms;draw(ms)}requestAnimationFrame(loop)};
new IntersectionObserver(e=>on=e[0].isIntersecting).observe(hz);
addEventListener('resize',()=>draw(last));draw(0);if(!still)requestAnimationFrame(loop);
}
