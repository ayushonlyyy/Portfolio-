const R=document.getElementById('credits'),S=[...R.querySelectorAll('.sc')],P=R.querySelector('[data-a=pause]'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let i=0,t,seen=false,paused=false;
const stop=()=>clearTimeout(t);
function run(){stop();if(seen&&!paused&&i<S.length-1)t=setTimeout(()=>show(i+1),+S[i].dataset.ms)}
function show(n){i=n;S.forEach((s,k)=>s.classList.toggle('on',k==n));P.hidden=n==S.length-1;run()}
function pause(v){paused=v;P.textContent=v?'Resume':'Pause';run()}
if(!still){R.classList.add('play');show(0);
new IntersectionObserver(e=>{seen=e[0].isIntersecting;run()},{threshold:.5}).observe(R.querySelector('.stage'));
R.querySelector('.ctl').hidden=false;
P.onclick=()=>pause(!paused);
R.querySelector('[data-a=skip]').onclick=()=>show(S.length-1);
R.querySelector('[data-a=replay]').onclick=()=>{pause(false);show(0)}}
new IntersectionObserver(e=>document.body.classList.toggle('in-credits',e[0].isIntersecting),{rootMargin:'0px 0px -75% 0px'}).observe(R);
