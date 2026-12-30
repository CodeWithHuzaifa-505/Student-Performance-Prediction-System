(() => {
  const root=document.documentElement, toggle=document.getElementById('theme-toggle');
  function updateTheme(){const light=root.dataset.theme==='light';toggle.textContent=light?'☾ Dark':'☀ Light';toggle.setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');}
  updateTheme();toggle.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('edupredict-theme',root.dataset.theme)}catch{}updateTheme();draw();});
  const canvas=document.getElementById('network'), ctx=canvas.getContext('2d'), motion=matchMedia('(prefers-reduced-motion: reduce)');
  let nodes=[],w=0,h=0,frame=0,visible=true;
  function resize(){const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);w=b.width;h=b.height;canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);nodes=Array.from({length:w<600?22:43},(_,i)=>({x:Math.random()*w,y:Math.random()*h,dx:(Math.random()-.5)*.32,dy:(Math.random()-.5)*.32}));draw();}
  let bolts=[],nextBolt=0;
  // Jagged path between two points (midpoint displacement).
  function jag(a,b,off){if(off<3)return[a,b];const m={x:(a.x+b.x)/2+(Math.random()-.5)*off,y:(a.y+b.y)/2+(Math.random()-.5)*off};return jag(a,m,off/2).concat(jag(m,b,off/2).slice(1));}
  function line(points,color,width,blur){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.shadowColor=color;ctx.shadowBlur=blur;ctx.stroke();}
  function draw(){
    ctx.clearRect(0,0,w,h);const light=root.dataset.theme==='light',now=performance.now(),rgb=light?'90,60,190':'114,228,255';
    for(const a of nodes){if(!motion.matches&&visible){a.x+=a.dx;a.y+=a.dy;if(a.x<0||a.x>w)a.dx*=-1;if(a.y<0||a.y>h)a.dy*=-1;}}
    const near=[];
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j],d=Math.hypot(a.x-b.x,a.y-b.y);if(d<130){near.push([a,b]);line([a,b],'rgba('+rgb+','+(1-d/130)*.2+')',1,0);}}
    // A few soft arcs at a time: slow enough to avoid harsh flashing.
    if(!motion.matches&&near.length&&now>nextBolt&&bolts.length<3){const [a,b]=near[Math.random()*near.length|0];bolts.push({a,b,born:now});nextBolt=now+450;}
    bolts=bolts.filter(t=>now-t.born<600);
    for(const t of bolts){const k=Math.sin(Math.PI*(now-t.born)/600),path=jag(t.a,t.b,34);line(path,'rgba('+rgb+','+k*.85+')',1.6,14);line(path,'rgba(255,255,255,'+k*.5+')',.6,0);}
    for(const a of nodes){ctx.beginPath();ctx.arc(a.x,a.y,2,0,Math.PI*2);ctx.fillStyle='rgb('+rgb+')';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=10;ctx.fill();}
    ctx.shadowBlur=0;
  }
  function animate(){draw();frame=requestAnimationFrame(animate)}
  function sync(){cancelAnimationFrame(frame);if(!motion.matches&&visible&&!document.hidden)frame=requestAnimationFrame(animate);else draw();}
  new ResizeObserver(resize).observe(canvas);new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  const get=id=>document.getElementById(id), fmt=n=>Number(n).toFixed(3), safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const names={G1:'First-period grade',G2:'Second-period grade',failures:'Past failures',higher:'Higher education goal',schoolsup:'School support',studytime:'Study time',internet:'Internet access',activities:'Activities',paid:'Paid classes',nursery:'Nursery school',famsup:'Family support',traveltime:'Travel time'};
  fetch('analytics.json').then(r=>{if(!r.ok)throw Error('Analytics fetch failed');return r.json()}).then(data=>{
    const {early,late}=data.scenarios;
    get('metrics').innerHTML=[['Early',early,'Before period grades'],['Late',late,'After G1 and G2 are observed']].map(([label,s,desc])=>'<article class="metric"><span class="eyebrow">'+label.toUpperCase()+' MODEL · '+safe(desc)+'</span><h3>'+safe(s.selected_model)+'</h3><div class="metric-values">'+[['MAE',s.test.mae],['RMSE',s.test.rmse],['R²',s.test.r2]].map(([k,v])=>'<div><strong>'+fmt(v)+'</strong><span>'+k+'</span></div>').join('')+'</div><p>Held-out MAE 95% bootstrap interval: '+s.mae_ci95.map(fmt).join('–')+' grade points. Median baseline MAE: '+fmt(s.baseline_test.mae)+'.</p></article>').join('');
    const max=Math.max(...data.distribution);get('distribution').innerHTML='<div class="hist" aria-label="Final grade histogram">'+data.distribution.map((n,i)=>'<div class="hist-item" tabindex="0" title="Grade '+i+': '+n+' students" aria-label="Grade '+i+': '+n+' students"><div class="hist-bar" style="height:'+100*n/max+'%"></div></div>').join('')+'</div><div class="axis">'+[0,5,10,15,20].map(i=>'<span>'+i+'</span>').join('')+'</div><p class="micro">Hover or focus a bar for counts · maximum bin: '+max+' students</p>';
    const labels=['Under 2 h','2–5 h','5–10 h','Over 10 h'];get('study-chart').innerHTML=data.studytime.map(s=>'<div class="chart-row"><div class="chart-label"><span>'+labels[s.category-1]+' · n='+s.count+'</span><strong>'+s.mean.toFixed(2)+' / 20</strong></div><div class="track"><i class="fill" style="width:'+s.mean*5+'%"></i></div></div>').join('')+'<div class="axis"><span>0</span><span>20</span></div>';
    const maxCV=Math.max(...[...early.cv,...late.cv].map(x=>x.cv_mae));get('comparison').innerHTML=early.cv.map(e=>{const l=late.cv.find(x=>x.model===e.model);return '<div class="chart-row"><div class="chart-label"><span>'+safe(e.model)+'</span><strong>'+fmt(e.cv_mae)+' / '+fmt(l.cv_mae)+'</strong></div><div class="track comparison-track"><i class="fill early" style="width:'+e.cv_mae/maxCV*100+'%"></i></div><div class="track comparison-track"><i class="fill" style="width:'+l.cv_mae/maxCV*100+'%"></i></div></div>'}).join('');
    function importance(){const chosen=data.scenarios[get('scenario').value], scale=Math.max(...chosen.permutation_importance.map(x=>Math.abs(x.mean)));get('importance').innerHTML=chosen.permutation_importance.map(x=>{const pct=Math.abs(x.mean)/scale*50;return '<div class="chart-row"><div class="chart-label"><span>'+safe(names[x.feature]||x.feature)+'</span><strong>'+fmt(x.mean)+'</strong></div><div class="signed"><i class="fill '+(x.mean<0?'negative':'')+'" style="left:'+(x.mean<0?50-pct:50)+'%;width:'+pct+'%"></i></div></div>'}).join('');}get('scenario').addEventListener('change',importance);importance();
  }).catch(()=>get('analytics-error').hidden=false);
})();
