// Живые экраны на карточках проектов. История идёт, только пока карточка на экране; дальше — пауза.
(()=>{
  const тихо=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ф=n=>Math.round(n).toLocaleString('ru-RU').replace(/[\s,]/g,' ');
  // счёт суммы от старой к новой
  function счёт(el,до,мс=600){
    const от=+el.dataset.n||0; el.dataset.n=до;
    if(тихо||мс===0){ el.textContent=ф(до)+' ₸'; return; }
    const t0=performance.now();
    (function шаг(t){ if(+el.dataset.n!==до) return; const k=Math.max(0,Math.min(1,(t-t0)/мс)); el.textContent=ф(от+(до-от)*(1-(1-k)**3))+' ₸'; if(k<1) requestAnimationFrame(шаг); })(t0);
  }
  const $=(э,с)=>э.querySelector(с), $$=(э,с)=>[...э.querySelectorAll(с)];
  const прячь=э=>$$(э,'.skr').forEach(x=>x.classList.remove('vid')), есть=x=>()=>x.classList.add('vid');
  // нажатие кнопки на экране: вдавилась → стала зелёной с новой подписью
  const жму=(к,т)=>[[260,()=>к.classList.add('zhmi')],[1000,()=>{ к.classList.remove('zhmi'); к.classList.add('ok'); к.textContent=т; }]];
  const сброс=(к,т)=>{ к.classList.remove('ok','zhmi'); к.textContent=т; };
  const ИСТОРИИ={
    // каждый шаг: [сколько длится, что делаем]; первый шаг возвращает экран в начало
    maslo(э){
      const с=$$(э,'.str'), и=$(э,'.itog b'), к=$(э,'.kn'), ш=$(э,'.sh'), сум=[6000,24900,28100];
      return [[900,()=>{ прячь(э); счёт(и,0,0); сброс(к,'Принять оплату'); ш.classList.remove('spis'); $(ш,'small').textContent='заказ № 184'; }],
        ...с.map((x,i)=>[1050,()=>{ есть(x)(); счёт(и,сум[i]); }]), ...жму(к,'✓ Оплачено'),
        [3600,()=>{ ш.classList.add('spis'); $(ш,'small').textContent='списано со склада'; }]];
    },
    fitnes(э){
      const с=$$(э,'.str'), н=$(э,'.niz b'), п=$(э,'.push');
      const м=(i,кл,зн,n)=>()=>{ с[i].classList.add(кл); $(с[i],'.met').textContent=зн; н.textContent=n+' из 4'; };
      return [[1100,()=>{ с.forEach(x=>{ x.classList.remove('byl','dolg'); $(x,'.met').textContent=''; }); $(с[2],'small').textContent='занятий осталось: 0'; н.textContent='0 из 4'; п.classList.remove('vid'); }],
        [750,м(0,'byl','✓',1)],[750,м(1,'byl','✓',2)],
        [1100,()=>{ м(2,'dolg','!',3)(); $(с[2],'small').textContent='нужна оплата'; }],
        [900,м(3,'byl','✓',4)],[3800,()=>п.classList.add('vid')]];
    },
    goodok(э){
      const с=$$(э,'.str'), и=$(э,'.itog'), б=$(и,'b'), ост=[13790,10670,9220,7240];
      return [[700,()=>{ прячь(э); счёт(б,0,0); и.classList.remove('ok'); }],[1100,()=>{ есть($(э,'.cena'))(); счёт(б,24990); }],
        ...с.map((x,i)=>[950,()=>{ есть(x)(); счёт(б,ост[i]); }]),[3800,()=>и.classList.add('ok')]];
    },
    postavshiki(э){
      const с=$$(э,'.str'), м=$(с[2],'small');
      return [[900,()=>{ прячь(э); с.forEach(x=>x.classList.remove('luch','vnim')); м.textContent='от 500 шт'; }],
        ...с.map(x=>[700,есть(x)]),[1500,()=>{ с[2].classList.add('vnim'); м.textContent='нет приёмника'; }],
        [1100,()=>с[0].classList.add('luch')],[4200,есть($(э,'.dva'))]];
    },
    priborka(э){
      const с=$$(э,'.str'), з=$(э,'.zapas'), д=$(з,'b');
      return [[700,()=>{ прячь(э); с.forEach(x=>x.classList.remove('plus','minus')); з.classList.remove('malo'); д.textContent='30 дней'; }],
        ...с.map((x,i)=>[900,()=>x.classList.add('vid',i<2?'plus':'minus')]),[1000,есть(з)],
        [600,()=>{ з.classList.add('malo'); д.textContent='21 день'; }],[600,()=>д.textContent='14 дней'],[4200,()=>д.textContent='9 дней']];
    },
    boty(э){ const п=$$(э,'p'); return [[900,()=>прячь(э)],...п.map((x,i)=>[i%2?1700:1200,есть(x)]),[4000,есть($(э,'.mened'))]]; },
    erten(э){
      const с=$$(э,'.str'), п=$(э,'.polosa');
      return [[700,()=>{ прячь(э); п.classList.remove('polno'); с.forEach(x=>x.classList.remove('plus','minus')); }],[1400,()=>п.classList.add('polno')],
        ...с.map((x,i)=>[900,()=>x.classList.add('vid',i<2?'plus':'minus')]),[4200,есть($(э,'.zad'))]];
    },
    matkontrol(э){
      const с=$$(э,'.str'), ц=с[1], б=$(ц,'b'), к=$(э,'.kn'), о=$(э,'.ost'), n=$(о,'b');
      return [[900,()=>{ прячь(э); ц.classList.remove('vnim','luch'); б.textContent='40 меш.?'; n.textContent='160 меш.'; сброс(к,'Подтвердить'); }],
        [700,есть(с[0])],[700,есть(с[1])],[700,есть(с[2])],[1700,()=>ц.classList.add('vnim')],
        [1200,()=>{ ц.classList.remove('vnim'); ц.classList.add('luch'); б.textContent='40 меш.'; }],...жму(к,'✓ В журнале объекта'),[900,есть(о)],[3600,()=>n.textContent='120 меш.']];
    },
    vemci(э){
      const т=$$(э,'.tov>div'), к=$(э,'.kn'), кор=$(э,'.korz'), п=$(э,'.push');
      return [[800,()=>{ прячь(э); т[0].classList.remove('vyb'); кор.textContent='Корзина: 0'; сброс(к,'Оформить заказ'); п.classList.remove('vid'); }],
        ...т.map(x=>[450,есть(x)]),[1300,()=>{ т[0].classList.add('vyb'); кор.textContent='Корзина: 1'; }],...жму(к,'✓ Заказ принят'),[3800,()=>п.classList.add('vid')]];
    },
    // экран фабрики не выдумывает: показывает тот шаг, который сейчас идёт в самом мозге рядом
    fabrika(э){
      // шаги ведём сами: ставим шаг схеме во фрейме и тот же шаг пишем на монитор
      const сп=$(э,'.shagi'), г=$(э,'.gotovo'), ш=$(э,'.sh span'), н=$(э,'.sh small'), р=э.closest('.scena').querySelector('iframe'), ПУТИ=[1,0]; let п=0, i=0, ждём=0;
      const шаг=[3400,()=>{ let о=null; try{ о=р.contentWindow; }catch{} if(!о||!о.ОБОЛОЧКА){ шаг[0]=300; return; } шаг[0]=3400;
        const м=о.ФАБРИКА.д.маршруты[ПУТИ[п]], N=м.шаги.length, имя=и=>о.ФАБРИКА.п.узлы[и].имя;
        if(ждём){ ждём=0; п=(п+1)%ПУТИ.length; i=0; return шаг[1](); }
        const итог=i>=N, к=Math.min(i,N-1), С=о.ОБОЛОЧКА.С; С.сц=ПУТИ[п]; С.шаг=к; С.выбран=null; if(!итог) о.ОБОЛОЧКА.обновить();
        ш.textContent=м.имя; н.textContent=итог?'готово':'шаг '+(к+1)+' из '+N; сп.replaceChildren();
        for(let j=Math.max(0,к-2);j<=к;j++){ const д=document.createElement('div'), м2=document.createElement('small'); д.textContent=имя(м.шаги[j].от); м2.textContent='передаёт: '+имя(м.шаги[j].к); if(j===к&&!итог) д.className='seychas'; д.append(м2); сп.append(д); }
        г.textContent=итог?'✓ '+м.итог:''; г.classList.toggle('vid',итог); if(итог) ждём=1; else i++; }];
      return [шаг];
    },
  };
  document.querySelectorAll('[data-scena]').forEach(к=>{
    const шаги=ИСТОРИИ[к.dataset.scena](к.querySelector('.ek')); let i=0, т=0, идёт=false;
    if(тихо){ if(к.dataset.scena==='fabrika') к.querySelector('iframe').addEventListener('load',()=>шаги[0][1]()); шаги.forEach(ш=>ш[1]()); return; }          // без движения — сразу итог
    const дальше=()=>{ if(!идёт) return; const ш=шаги[i]; ш[1](); i=(i+1)%шаги.length; т=setTimeout(дальше,ш[0]); };
    if(к.dataset.scena!=='fabrika') шаги[0][1]();
    new IntersectionObserver(з=>{ const видно=з[0].isIntersecting&&!document.hidden; if(видно===идёт) return; идёт=видно; clearTimeout(т); if(идёт) дальше(); },{threshold:.35}).observe(к);
    document.addEventListener('visibilitychange',()=>{ clearTimeout(т); if(document.hidden) идёт=false; else { const r=к.getBoundingClientRect(); идёт=r.bottom>0&&r.top<innerHeight; if(идёт) дальше(); } });
  });
})();
