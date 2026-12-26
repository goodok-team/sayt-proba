// Оживляет картинку сцены: глубина за мышкой, качание людей и ламп, пылинки в свете ламп, луч маяка.
// Лампы горят ровно: любое мигание читается как неисправная проводка.
// Видеокарта считает все карточки одним общим холстом, результат копируется в холст карточки.
// Сцена задаётся в НАСТРОЙКИ, карта движения готовится программой слои.py. Координаты — пиксели картинки 1536×1024.
(()=>{
  // Вставка — кусок картинки, который перерисовывается каждый кадр: пустой фон, на нём движущаяся вещь, поверх то, что ближе.
  // Координаты в пикселях картинки; дальше кусок проходит тот же путь, что и вся сцена, поэтому глубина и свет общие.
  const контур=(к,т)=>{ к.beginPath(); т.forEach(([x,y],i)=>i?к.lineTo(x,y):к.moveTo(x,y)); к.closePath(); };
  function лента(к,t,фон,вещь){
    const N=8; for(let i=0;i<N;i++){ const p=(t/52+i/N)%1; к._с=к._с||[]; к._с[i]=p; }
    for(const p of к._с.slice().sort((a,b)=>a-b)){                       // дальние рисуем первыми
      const w=1/(1/60-p*(1/60-1/270)), x=591-(w-73)/.23, y=605+(591-x)*.42, h=w*вещь.height/вещь.width;
      к.globalAlpha=Math.min(1,p*14); к.drawImage(вещь,x-w/2,y-h,w,h); }
    к.globalAlpha=1; к.save(); контур(к,[[320,500],[463,500],[463,543],[462,583],[450,623],[430,665],[432,678],[447,703],[452,733],[447,880],[322,880],[304,738],[303,723],[310,683],[312,667],[323,662],[297,650],[280,650],[247,640],[220,617],[208,607],[300,560]]); к.clip(); к.drawImage(фон,0,0); к.restore();
  }
  function каток(к,t,фон,вещь){
    const p=(t%17)/12; if(p<1){ const u=p+Math.sin(p*Math.PI*2)*.035; к.drawImage(вещь,345+u*545,380+Math.sin(t*1.1)*1.2); }
    к.drawImage(фон,706,380,18,220,706,380,18,220);                      // стойка окна ближе фигуристки
  }
  const НАСТРОЙКИ={
    avtoservis:{ маяк:[806,411], лампы:[[662,118,300],[295,505,230],[1283,112,170],[636,398,150]], экран:[848,154,1513,713,14], капля:[296,540,592] },
    goodok:{ маяк:[694,371], лампы:[[331,225,300],[460,185,170],[890,100,240]], экран:[857,126,1511,709,14], пар:[[148,562]], снег:[[519,73,98,102],[628,73,104,102],[741,73,90,102],[844,73,14,102],[519,186,98,98],[628,186,104,98],[741,186,90,98],[519,297,98,262],[628,297,104,262],[741,297,90,262]] },
    postavshiki:{ маяк:[767,371], лампы:[[769,140,300],[130,360,170],[727,575,150]], экран:[864,170,1509,700,12] },
    priborka:{ маяк:[717,412], лампы:[[263,95,320],[433,190,240],[494,278,140]], экран:[848,123,1511,711,14], вставка:{ что:'korobka', x:0,y:480,w:700,h:400, рис:лента } },
    boty:{ маяк:[870,292], лампы:[[213,125,320],[355,385,190],[973,335,190]], экран:[1034,43,1489,874,14], машины:1 },
    erten:{ маяк:[590,314], лампы:[[273,290,340],[273,290,220]], экран:[843,155,1494,739,6], пар:[[866,738]] },
    matkontrol:{ маяк:[827,397], лампы:[[865,150,300],[140,185,230],[540,325,280],[540,325,200]], экран:[908,204,1496,768,20] },
    vemci:{ маяк:[800,362], лампы:[[668,185,280],[903,120,280],[130,130,220]], экран:[876,168,1518,735,16], вставка:{ что:'figuristka', x:542,y:380,w:334,h:220, рис:каток } },
    studiya:{ маяк:[971,348], лампы:[[203,45,330],[461,115,280],[654,210,190],[946,580,190],[1530,580,170],[55,262,150]], экран:[1094,33,1519,920,30] },
  };
  const Ш=1536, В=1024, СДВИГ=24, ЭКР=.35, тихо=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ВЕРШИНЫ='attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const ТОЧКИ=`precision highp float;varying vec2 v;
uniform sampler2D kart,mapa;uniform float t;uniform vec2 cam,mk;uniform vec4 ek;uniform float rad;
const vec2 R=vec2(1536.,1024.);const vec3 teal=vec3(.30,.95,.85);
float vne(vec2 p){vec2 c=(ek.xy+ek.zw)*.5,h=(ek.zw-ek.xy)*.5-rad;vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.)-rad;}
void main(){
  vec2 p=v*R;
  vec3 m=texture2D(mapa,v).rgb;
  float s=(m.g-.502)*2.;
  float faza=p.x*.0016;
  float lud=max(s,0.)*sin(t*1.25-faza)*13., vis=min(s,0.)*sin(t*.9+p.x*.004)*9.;
  vec2 q=p-cam*(m.r-.42)-vec2(lud+vis,abs(lud)*.18);
  // экран — отдельный жёсткий слой; фон, попавший под него, берём отражением от края рамки
  vec2 qe=p-cam*.35; float e=1.-smoothstep(-1.,.6,vne(qe));
  if(vne(q)<3.){ float l=q.x-ek.x,r=ek.z-q.x,a=q.y-ek.y,b=ek.w-q.y,n=min(min(l,r),min(a,b));
    if(n==l) q.x=ek.x-l-6.; else if(n==a) q.y=ek.y-a-6.; else if(n==r) q.x=ek.z+r+6.; else q.y=ek.w+b+6.; }
  vec3 c=texture2D(kart,q/R).rgb;
  float ms=texture2D(mapa,q/R).b, nebo=min(1.,ms*2.)*smoothstep(.0,.07,c.b-c.r), voda=max(0.,ms*2.-1.)*nebo;
  // море и звёзды поблёскивают
  c+=voda*c*smoothstep(.16,.5,c.g)*1.1*sin(t*3.+q.x*.21+q.y*.47);
  // маяк вращается: луч уходит влево, проходит через нас, уходит вправо
  float u=t*.4+2.6, k=cos(u), k2=sin(u); vec2 d=q-mk; float x=d.x*sign(k), dl=60.+abs(k)*620.;
  float luch=x>0.?exp(-pow(abs(d.y+x*.05)/(3.+x*.12),2.)*1.6)*max(0.,1.-x/dl)*smoothstep(.02,.35,abs(k)):0.;
  float vsp=pow(max(k2,0.),10.);
  c+=teal*nebo*luch*.75;
  c+=teal*(exp(-dot(d,d)/90.)*.7+exp(-dot(d,d)/(500.+vsp*5000.))*(.18+vsp*.42))*max(nebo,.35);
  // отсвет проходит по комнате
  float pol=(q.x-(768.+k*1500.)+(q.y-512.)*.25)/430.;
  c+=teal*(1.-nebo*.7)*exp(-pol*pol)*max(k2,0.)*(.02+dot(c,vec3(.3,.6,.1))*.16);
  c=mix(c,texture2D(kart,qe/R).rgb,e);
  gl_FragColor=vec4(c,1.);
}`;
  const холст=document.createElement('canvas'), gl=холст.getContext('webgl',{antialias:false,preserveDrawingBuffer:true});
  if(!gl) return;                                                    // нет видеокарты — остаётся обычная картинка
  const сб=(тип,код)=>{ const ш=gl.createShader(тип); gl.shaderSource(ш,код); gl.compileShader(ш); if(!gl.getShaderParameter(ш,gl.COMPILE_STATUS)) console.error('Сцена: '+gl.getShaderInfoLog(ш)); return ш; };
  const пр=gl.createProgram(); gl.attachShader(пр,сб(gl.VERTEX_SHADER,ВЕРШИНЫ)); gl.attachShader(пр,сб(gl.FRAGMENT_SHADER,ТОЧКИ)); gl.linkProgram(пр);
  if(!gl.getProgramParameter(пр,gl.LINK_STATUS)) return; gl.useProgram(пр);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(пр,0,'a'); const м=gl.getAttribLocation(пр,'a'); gl.enableVertexAttribArray(м); gl.vertexAttribPointer(м,2,gl.FLOAT,false,0,0);
  const U=n=>gl.getUniformLocation(пр,n), у={t:U('t'),cam:U('cam'),mk:U('mk'),ek:U('ek'),rad:U('rad')};
  gl.uniform1i(U('kart'),0); gl.uniform1i(U('mapa'),1);
  const текстура=и=>{ const т=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,т); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,и);
    for(const [к,з] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,к,з); return т; };
  const грузим=src=>new Promise((да,нет)=>{ const и=new Image; и.onload=()=>да(и); и.onerror=нет; и.src=src; });
  // пылинки: рождаются под лампой, медленно плывут и плавно гаснут; каждая жизнь — новое место
  const блик=document.createElement('canvas'); блик.width=блик.height=32;
  { const к=блик.getContext('2d'), г=к.createRadialGradient(16,16,0,16,16,16); г.addColorStop(0,'rgba(255,226,170,1)'); г.addColorStop(.25,'rgba(255,200,120,.75)'); г.addColorStop(1,'rgba(255,180,90,0)'); к.fillStyle=г; к.fillRect(0,0,32,32); }
  const сл=n=>{ const x=Math.sin(n*127.1+11.7)*43758.5453; return x-Math.floor(x); }, НА_ЛАМПУ=15;
  function пыль(с,t,cx,cy){
    const к=с.к, м=с.х.width/Ш, [x0,y0,x1,y1]=с.н.экран; к.save(); к.globalCompositeOperation='lighter';
    с.н.лампы.forEach(([lx,ly,r],i)=>{ for(let j=0;j<НА_ЛАМПУ;j++){
      const n=i*50+j, жизнь=10+сл(n)*8, ф=t/жизнь+сл(n+.3), ном=Math.floor(ф), д=ф-ном, z=n+ном*7.13;
      const вниз=.15+сл(z+.1)*1.25, бл=.4+сл(z+.5)*.9;                     // бл — насколько пылинка близко к нам
      const x=lx+(сл(z+.2)-.5)*r*(.7+вниз*.9)+Math.sin(t*.35+n)*14+(д-.5)*50+cx*бл*.5, y=ly+вниз*r+Math.sin(t*.27+n*2)*9-д*34+cy*бл*.5;
      if(x>x0-12&&x<x1+12&&y>y0-12&&y<y1+12) continue;                     // на экран с интерфейсом не залетают
      const р=(4+бл*6.5)*м; к.globalAlpha=Math.sin(Math.PI*д)**2*(1-вниз*.25); к.drawImage(блик,x*м-р,y*м-р,р*2,р*2);
    } }); к.restore();
  }
  // вещи, стоящие далеко: сдвиг за мышкой такой же, как у фона с глубиной 0 в карте
  const вдали=(с,cx,cy,рис)=>{ const к=с.к, м=с.х.width/Ш; к.save(); к.scale(м,м); к.translate(-cx*.24,-cy*.24); рис(к); к.restore(); };
  function снег(с,t,cx,cy){ вдали(с,cx,cy,к=>{ к.beginPath(); for(const [x,y,w,h] of с.н.снег) к.rect(x,y,w,h); к.clip(); к.fillStyle='#e8f1ff';
    for(let i=0;i<110;i++){ const бл=сл(i+.7), y=73+(сл(i+.1)*500+t*(26+бл*38))%500, x=512+(сл(i+.4)*350+t*(3+бл*6))%350+Math.sin(t*.7+i)*7; к.globalAlpha=.35+бл*.5; к.beginPath(); к.arc(x,y,1.3+бл*1.9,0,7); к.fill(); } }); }
  function пар(с,t,cx,cy){ const к=с.к, м=с.х.width/Ш; к.save(); к.globalCompositeOperation='lighter';
    for(const [x0,y0] of с.н.пар) for(let i=0;i<9;i++){ const ф=(t/5.5+i/9)%1, r=(7+22*ф)*м, x=(x0+cx*.3+Math.sin(t*.7+ф*5+i)*9*ф)*м, y=(y0+cy*.3-105*ф)*м, г=к.createRadialGradient(x,y,0,x,y,r), a=.2*Math.sin(Math.PI*ф);
      г.addColorStop(0,`rgba(230,225,215,${a})`); г.addColorStop(1,'rgba(230,225,215,0)'); к.fillStyle=г; к.fillRect(x-r,y-r,r*2,r*2); } к.restore(); }
  // машины едут по мокрой дороге за окном: огни плавно проплывают, ничего не вспыхивает
  function машины(с,t,cx,cy){ вдали(с,cx,cy,к=>{ к.beginPath(); for(const [i,[x,y]] of [[632,425],[884,418],[884,500],[797,503],[790,522],[632,522]].entries()) i?к.lineTo(x,y):к.moveTo(x,y); к.clip();
    for(let i=0;i<2;i++){ const ф=((t+i*8.5)%17)/10; if(ф>1) continue; const впр=i===0, u=впр?ф:1-ф, x=570+u*400, y=496-u*30+(впр?6:-6), м=1.05-u*.25, зн=впр?1:-1;
      к.save(); к.translate(x,y); к.scale(м*зн,м); к.fillStyle='#070b13'; к.beginPath(); к.roundRect(-38,-13,76,17,6); к.fill(); к.beginPath(); к.moveTo(-24,-12); к.lineTo(-14,-26); к.lineTo(13,-26); к.lineTo(25,-12); к.fill();
      к.fillStyle='#24344f'; к.beginPath(); к.moveTo(-17,-13); к.lineTo(-10,-23); к.lineTo(10,-23); к.lineTo(18,-13); к.fill(); к.fillStyle='#03060b'; for(const q of [-23,23]){ к.beginPath(); к.arc(q,4,7,0,7); к.fill(); }
      к.globalCompositeOperation='lighter'; const огонь=(X,Y,r,ц,a)=>{ const г=к.createRadialGradient(X,Y,0,X,Y,r); г.addColorStop(0,`rgba(${ц},${a})`); г.addColorStop(1,`rgba(${ц},0)`); к.fillStyle=г; к.fillRect(X-r,Y-r,r*2,r*2); };
      огонь(39,-6,20,'255,232,180',.95); к.save(); к.translate(62,6); к.scale(1,.28); огонь(0,0,46,'255,220,150',.5); к.restore(); огонь(-38,-6,12,'255,70,50',.9); к.save(); к.translate(-38,14); к.scale(.35,1); огонь(0,0,18,'255,70,50',.45); к.restore(); к.restore(); } }); }
  const сцены=[]; let идёт=false, прошлый=0;

  function кадр(с,t){
    const н=с.н, w=с.х.width, h=с.х.height; if(!w) return;
    if(холст.width<w||холст.height<h){ холст.width=Math.max(w,холст.width); холст.height=Math.max(h,холст.height); }
    gl.viewport(0,холст.height-h,w,h);
    // камера сама медленно плывёт, мышка добавляет своё
    if(с.вст){ const в=н.вставка, к=с.вст; к.setTransform(1,0,0,1,-в.x,-в.y); к.drawImage(с.фон,0,0); в.рис(к,t,с.фон,с.вещь);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,с.кар); gl.texSubImage2D(gl.TEXTURE_2D,0,в.x,в.y,gl.RGB,gl.UNSIGNED_BYTE,к.canvas); }
    const cx=(с.мx*1.25+Math.sin(t*.42)*.55)*СДВИГ, cy=(с.мy*.7+Math.sin(t*.31+1)*.25)*СДВИГ;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,с.кар); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,с.кта);
    gl.uniform1f(у.t,t); gl.uniform2f(у.cam,cx,cy); gl.uniform2f(у.mk,...н.маяк); gl.uniform4f(у.ek,...н.экран.slice(0,4)); gl.uniform1f(у.rad,н.экран[4]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    с.к.drawImage(холст,0,0,w,h,0,0,w,h);
    if(!тихо){ if(н.снег) снег(с,t,cx,cy); if(н.машины) машины(с,t,cx,cy); if(н.пар) пар(с,t,cx,cy); пыль(с,t,cx,cy); }
    if(н.капля&&!тихо){                                              // масло капает в воронку
      const [x,y0,y1]=н.капля, ф=(t%1.5)/1.0; if(ф<1){ const y=y0+(y1-y0)*ф*ф, м=w/Ш; с.к.fillStyle='#ffc46b'; с.к.beginPath(); с.к.ellipse((x+cx*.1)*м,y*м,3.2*м,(6+9*ф)*м,0,0,7); с.к.fill(); }
    }
    с.э.style.transform=`translate(${cx*ЭКР/Ш*с.шир}px,${cy*ЭКР/В*с.выс}px)`;
  }
  function цикл(мс){
    const живые=сцены.filter(с=>с.видно); if(!живые.length||document.hidden){ идёт=false; return; }
    requestAnimationFrame(цикл); if(мс-прошлый<30) return; прошлый=мс;   // около 30 кадров в секунду: глазу хватает, ноутбук не греется
    for(const с of живые){ с.мx+=(с.цx-с.мx)*.09; с.мy+=(с.цy-с.мy)*.09; кадр(с,мс/1000); }
  }
  const пуск=()=>{ if(!идёт&&!тихо){ идёт=true; requestAnimationFrame(цикл); } };
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) пуск(); });

  document.querySelectorAll('.scena').forEach(async эл=>{
    const к=эл.querySelector('img'); if(!к) return; await new Promise(да=>new IntersectionObserver((з,н)=>{ if(з.some(x=>x.isIntersecting)){ н.disconnect(); да(); } },{rootMargin:'900px'}).observe(эл)); const имя=к.getAttribute('src').match(/([\w-]+)\.webp/)[1], н=НАСТРОЙКИ[имя]; if(!н) return;
    const рядом=х=>к.src.replace('.webp',х), в=н.вставка;
    let кар,кта,вещь; try{ [кар,кта,вещь]=await Promise.all([грузим(к.src),грузим(рядом('-karta.png')),в?грузим(рядом('-'+в.что+'.webp')):null]); }catch{ return; }
    const х=document.createElement('canvas'); х.className='zhivo'; к.after(х);
    let вст=null; if(в){ const q=document.createElement('canvas'); q.width=в.w; q.height=в.h; вст=q.getContext('2d'); }
    const с={н,х,вст,вещь,фон:кар,к:х.getContext('2d'),э:эл.querySelector('.ekran'),кар:текстура(кар),кта:текстура(кта),мx:0,мy:0,цx:0,цy:0,видно:false};
    const мера=()=>{ с.шир=х.clientWidth; с.выс=х.clientHeight; const п=Math.min(devicePixelRatio||1,1.6); х.width=Math.round(с.шир*п); х.height=Math.round(с.выс*п); кадр(с,тихо?6:performance.now()/1000); };
    new ResizeObserver(мера).observe(х); сцены.push(с);
    const карт=эл.closest('.scard')||эл;
    карт.addEventListener('pointermove',e=>{ const r=эл.getBoundingClientRect(); с.цx=((e.clientX-r.left)/r.width-.5)*2; с.цy=Math.max(-1,Math.min(1,((e.clientY-r.top)/r.height-.5)*2)); });
    карт.addEventListener('pointerleave',()=>{ с.цx=с.цy=0; });
    new IntersectionObserver(з=>{ с.видно=з[з.length-1].isIntersecting; if(с.видно) пуск(); },{threshold:.05}).observe(эл);
  });
})();
