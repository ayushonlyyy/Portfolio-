const R=document.getElementById('credits');new IntersectionObserver(e=>document.body.classList.toggle('in-credits',e[0].isIntersecting),{rootMargin:'0px 0px -75% 0px'}).observe(R);
