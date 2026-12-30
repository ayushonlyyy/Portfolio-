const io=new IntersectionObserver(es=>es.forEach(e=>{e.target.classList.toggle('vis',e.isIntersecting);if(e.isIntersecting)e.target.classList.add('seen')}),{rootMargin:'0px 0px -10%'});
document.querySelectorAll('main section,.mqw').forEach(s=>io.observe(s));
const go=()=>document.getElementById('ld')?requestAnimationFrame(go):document.body.classList.add('kin');go();
const bar=document.getElementById('dots');
new MutationObserver(()=>{const a=bar.querySelector('[aria-current]');if(a)bar.scrollTo({left:a.offsetLeft-bar.clientWidth/2,behavior:'smooth'})}).observe(bar,{subtree:true,attributeFilter:['aria-current']});
