// Общий скрипт сайта GoodOk team (прототип, ночь 24.12.2026).
// Появление блоков при прокрутке, окно для снимков и роликов, фильтр проектов, вкладки.
window.САЙТ_ГОТОВ=1; // знак для запасного таймера в шапке страницы
(function(){
  // 1. Появление при прокрутке: блоки с классом .rv проявляются, когда попадают в окно.
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es=>{
    es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
  },{rootMargin:'0px 0px -8% 0px'}) : null;
  document.querySelectorAll('.rv').forEach(el=> io ? io.observe(el) : el.classList.add('in'));

  // 2. Окно просмотра: [data-zoom] — снимок крупно, [data-video] — урок с видео.
  const lb=document.createElement('div'); lb.className='lb';
  lb.innerHTML='<button class="x" aria-label="Закрыть">×</button><div class="in"></div><div class="cap"></div>';
  document.body.appendChild(lb);
  const закрыть=()=>{ lb.classList.remove('on'); lb.querySelector('.in').innerHTML=''; };
  lb.addEventListener('click',e=>{ if(e.target===lb||e.target.classList.contains('x')) закрыть(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') закрыть(); });
  document.addEventListener('click',e=>{
    const z=e.target.closest('[data-zoom]'), v=e.target.closest('[data-video]');
    if(!z&&!v) return;
    e.preventDefault();
    const box=lb.querySelector('.in');
    if(v){ box.innerHTML=`<video src="${v.dataset.video}"${v.dataset.poster?` poster="${v.dataset.poster}"`:''} controls autoplay playsinline></video>`; }
    else { box.innerHTML=`<img src="${z.dataset.zoom||z.src}" alt="">`; }
    lb.querySelector('.cap').textContent=(v||z).dataset.cap||'';
    lb.classList.add('on');
  });

  // 3. Фильтр каталога: кнопки [data-f] показывают карточки с нужной группой.
  document.querySelectorAll('.filters').forEach(f=>{
    const cards=document.querySelectorAll(f.dataset.for+' [data-g]');
    f.addEventListener('click',e=>{
      const b=e.target.closest('button'); if(!b) return;
      f.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
      cards.forEach(c=>{ c.hidden = b.dataset.f!=='все' && !c.dataset.g.split(' ').includes(b.dataset.f); });
    });
  });

  // 4. Вкладки витрины: [data-tabs] переключает снимок и подпись.
  document.querySelectorAll('[data-tabs]').forEach(box=>{
    const данные=JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    const img=box.querySelector('.browser img'), адрес=box.querySelector('.browser .bar span');
    const заг=box.querySelector('.say b'), текст=box.querySelector('.say p');
    const кнопки=box.querySelectorAll('.tabs button');
    let i=0, таймер;
    const показать=n=>{
      i=n; const d=данные[n];
      img.src=d.img; img.dataset.zoom=d.img; адрес.textContent=d.url; заг.textContent=d.t; текст.textContent=d.p;
      кнопки.forEach((b,k)=>b.classList.toggle('on',k===n));
    };
    кнопки.forEach((b,k)=>b.addEventListener('click',()=>{ clearInterval(таймер); показать(k); }));
    // сами листаются, пока человек не нажал вкладку
    таймер=setInterval(()=>показать((i+1)%данные.length),6000);
  });

  // 5. Конструктор заявки: тема + пара слов → мессенджер с готовым текстом.
  document.querySelectorAll('form.ask').forEach(f=>{
    const чипы=f.querySelectorAll('.ask-chips:not(.ask-like) button'), любо=f.querySelectorAll('.ask-like button'), письмо=f.querySelector('.ask-msg p'), поле=f.querySelector('textarea');
    чипы.forEach(b=>b.addEventListener('click',()=>{
      const было=b.classList.contains('on');
      чипы.forEach(x=>x.classList.remove('on'));
      if(!было) b.classList.add('on');
      показать();
    }));
    // «Что зацепило» — можно отметить несколько
    любо.forEach(b=>b.addEventListener('click',()=>{ b.setAttribute('aria-pressed',b.classList.toggle('on')); показать(); }));
    поле.addEventListener('input',()=>показать());
    const текст=()=>{
      const проект=f.dataset.proekt, тема=f.querySelector('.ask-chips:not(.ask-like) .on');
      const строки=[проект?'Здравствуйте! Пишу с сайта GoodOk team, смотрю проект «'+проект+'».':'Здравствуйте! Пишу с сайта GoodOk team.'];
      if(тема) строки.push('Нужно: '+тема.textContent+'.');
      const что=[...любо].filter(b=>b.classList.contains('on')).map(b=>b.textContent.replace(/^[А-ЯЁ](?=[а-яё ])/,б=>б.toLowerCase()));
      if(что.length) строки.push('Зацепило: '+что.join(', ')+'.');
      const своё=поле.value.trim();
      if(своё) строки.push(своё);
      if(проект&&!своё&&!тема) строки.push('Хочу обсудить похожее для себя.');
      return строки.join('\n');
    };
    const показать=()=>{ if(письмо) письмо.textContent=текст(); };
    показать();
    // круглая кнопка WhatsApp на странице проекта открывает то же сообщение
    const круг=document.querySelector('.fab');
    if(круг&&f.dataset.proekt) круг.addEventListener('click',()=>{ круг.href=f.dataset.wa+'?text='+encodeURIComponent(текст()); });
    f.querySelectorAll('[data-ask]').forEach(a=>a.addEventListener('click',e=>{
      const т=encodeURIComponent(текст());
      if(a.dataset.ask==='wa'){ a.href=f.dataset.wa+'?text='+т; }
      else {
        // Telegram по номеру текст не подставляет: копируем его, чтобы вставить одним нажатием
        // writeText отвечает обещанием: пишем «скопирован» только после успеха, иначе просим скопировать вручную
        const n=f.querySelector('.ask-note'), т2=текст();
        let ответ=false;
        const неВышло=()=>{ if(ответ) return; ответ=true; n.textContent='Не удалось скопировать сами — выделите и скопируйте текст: '+т2; };
        const вышло=()=>{ if(ответ) return; ответ=true; n.textContent='Текст скопирован — вставьте его в чат Telegram.'; };
        // обещание может зависнуть (вкладка без фокуса) — через 1,5 с считаем, что не вышло
        setTimeout(неВышло,1500);
        try{ navigator.clipboard.writeText(т2).then(вышло, неВышло); }catch(_){ неВышло(); }
      }
    }));
  });

  // 5а. Кнопка с темой («Бесплатный разбор магазина»): сразу отмечает её в форме заявки.
  document.querySelectorAll('a[data-tema]').forEach(a=>a.addEventListener('click',()=>{
    document.querySelectorAll('form.ask .ask-chips:not(.ask-like) button').forEach(b=>{ if(b.classList.contains('on')!==(b.textContent===a.dataset.tema)) b.click(); });
  }));

  // 6. Живая лента: по очереди показывает, что делает каждый работающий агент демо-фабрики.
  document.querySelectorAll('[data-live]').forEach(box=>{
    const все=JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    if(!все.length) return;
    // перемешиваем, чтобы подряд не шли агенты одного отдела
    for(let i=все.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [все[i],все[j]]=[все[j],все[i]]; }
    const о=box.querySelector('.live-o'), н=box.querySelector('.live-n'), м=box.querySelector('.live-m'), д=box.querySelector('.live-d');
    let i=0;
    const показать=()=>{
      const a=все[i%все.length]; i++;
      о.textContent=a.о; о.style.setProperty('--c',a.ц); н.textContent=a.н; м.textContent=a.м; д.textContent=a.д;
    };
    показать();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setInterval(()=>{
      if(document.hidden) return;
      box.classList.add('out');
      setTimeout(()=>{ показать(); box.classList.remove('out'); },360);
    },3400);
  });

  // 7. Проверка магазина: строка за строкой, проблемные раскрываются, сумма потерь набегает.
  document.querySelectorAll('[data-audit]').forEach(box=>{
    const товары=JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    const ряды=box.querySelector('.audit-rows'), итог=box.querySelector('.audit-sum'), статус=box.querySelector('.audit-st');
    const тг=n=>(n<0?'−':n>0?'+':'')+Math.abs(n).toLocaleString('ru-RU').replace(/,/g,' ')+' ₸';
    const эл=[];
    товары.forEach(t=>{
      const r=document.createElement('div'); r.className='audit-row';
      const шт=t.шт===null?'—':тг(t.шт), мес=t.м===null?'не посчитать':(t.n===0&&t.м<0?'реклама ':'')+тг(t.м);
      r.innerHTML='<div class="r"><span><i></i></span><span>'+t.n+'</span><span class="'+(t.шт<0?'neg':'')+'">'+шт+'</span><span class="'+(t.м<0?'neg':t.м>0?'pos':'')+'">'+мес+'</span></div>'
        +(t.пр?'<div class="why"><div><p></p></div></div>':'');
      r.querySelector('.r span').append(t.т);
      if(t.пр){ const p=r.querySelector('.why p'); p.append(t.пр+' '); const b=document.createElement('b'); b.textContent=t.д; p.append(b); }
      ряды.append(r); эл.push(r);
    });
    const тихо=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let идёт=false;
    const запуск=()=>{
      if(идёт) return; идёт=true;
      box.classList.remove('done'); статус.textContent='Проверяю товары…'; итог.textContent='0 ₸';
      эл.forEach(r=>{ r.className='audit-row'; r.querySelector('i').textContent=''; });
      let сумма=0, найдено=0, i=0;
      const шаг=()=>{
        if(i>0){
          const r=эл[i-1], t=товары[i-1];
          r.classList.remove('now');
          if(t.пр){ r.classList.add('bad'); r.querySelector('i').textContent='!'; найдено++; if(t.м<0) сумма+=t.м; итог.textContent=тг(сумма); }
          else { r.classList.add('ok'); r.querySelector('i').textContent='✓'; }
        }
        if(i<эл.length){ эл[i].classList.add('now'); i++; setTimeout(шаг, тихо?0:650); }
        else { box.classList.add('done'); статус.textContent='Проверено '+эл.length+' товаров · требуют внимания: '+найдено; идёт=false; }
      };
      шаг();
    };
    box.querySelector('.audit-again').addEventListener('click',запуск);
    // начинаем, когда блок показался на экране
    const io=new IntersectionObserver(e=>{ if(e[0].isIntersecting){ io.disconnect(); запуск(); } },{threshold:.35});
    io.observe(box);
  });

  // 8. Ночная смена: записи журнала появляются по одной; кнопки решения отвечают.
  document.querySelectorAll('[data-night]').forEach(box=>{
    const li=[...box.querySelectorAll('li')];
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      box.classList.add('wait');
      const io=new IntersectionObserver(e=>{
        if(!e[0].isIntersecting) return; io.disconnect();
        li.forEach((x,i)=>setTimeout(()=>x.classList.add('in'),250+i*420));
      },{threshold:.3});
      io.observe(box);
    }
    const карт=box.querySelector('.decide'), итог=box.querySelector('.decide-res');
    box.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('click',()=>{
      итог.textContent=b.dataset.d==='yes'
        ? '✓ Утверждено. Тест начнётся сегодня, через 7 дней агент пришлёт «до / после».'
        : 'Отложено. Агент напомнит завтра утром вместе со сводкой.';
      итог.hidden=false; карт.classList.add('answered');
    }));
  });

  // 9. Короткие карточки проектов раскрываются на месте.
  document.querySelectorAll('.pcard .more-btn').forEach(b=>b.addEventListener('click',()=>{
    const к=b.closest('.pcard'), открыта=к.classList.toggle('open');
    b.setAttribute('aria-expanded',открыта); b.textContent=открыта?'Свернуть':'Что умеет';
  }));

  // 10. Плавающая WhatsApp: не мешает первому экрану и не дублирует блок заявки.
  const fab=document.querySelector('.fab'), заявка=document.getElementById('svyaz');
  if(fab){
    let видна=false, фабрика=false;
    // на телефоне кнопка закрыла бы «Дальше →» встроенной фабрики — пока фабрика на экране, прячемся
    const обновить=()=>fab.classList.toggle('hide', scrollY<420 || видна || (фабрика && innerWidth<620));
    if(заявка && io) new IntersectionObserver(e=>{ видна=e[0].isIntersecting; обновить(); }).observe(заявка);
    const рамка=document.querySelector('.frame iframe');   // именно фабрика: первый фрейм на главной теперь фильм
    if(рамка && io) new IntersectionObserver(e=>{ фабрика=e[0].isIntersecting; обновить(); },{threshold:.25}).observe(рамка);
    addEventListener('scroll',обновить,{passive:true}); обновить();
  }

  // 11. Цифры под первым экраном набегают от нуля, когда видны (в HTML стоит итог — без скрипта он и виден).
  if(io && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const счёт=new IntersectionObserver(es=>es.forEach(e=>{
      if(!e.isIntersecting) return; счёт.unobserve(e.target);
      const b=e.target, до=+b.textContent, t0=performance.now(), долго=900;
      const шаг=t=>{ const k=Math.min(1,(t-t0)/долго); b.textContent=Math.round(до*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(шаг); };
      b.textContent='0'; requestAnimationFrame(шаг);
    }),{threshold:.6});
    document.querySelectorAll('.stats b').forEach(b=>{ if(/^\d+$/.test(b.textContent.trim())) счёт.observe(b); });
  }

  // 12. Конструктор фабрики: отмеченные цеха → список агентов → WhatsApp с выбором.
  document.querySelectorAll('[data-cfg]').forEach(box=>{
    const цеха=JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    const кнопки=[...box.querySelectorAll('.cfg-c')], кто=box.querySelector('.cfg-who');
    const n=box.querySelector('.cfg-n'), k=box.querySelector('.cfg-k'), пуск=box.querySelector('.cfg-go');
    const слово=(ч,a,b,c)=>{ const m=ч%10, h=ч%100; return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c; };
    const обновить=()=>{
      const выбраны=цеха.filter(ц=>box.querySelector('.cfg-c[data-id="'+ц.id+'"]').getAttribute('aria-pressed')==='true');
      const всего=выбраны.reduce((с,ц)=>с+ц.агенты.length,0);
      n.textContent=всего; k.textContent=выбраны.length;
      box.querySelector('.cfg-sum').lastChild.textContent=' '+слово(выбраны.length,'цехе','цехах','цехах');
      n.nextSibling.textContent=' '+слово(всего,'агент','агента','агентов')+' в ';
      кто.textContent='';
      if(!выбраны.length){ const e=document.createElement('em'); e.textContent='Отметьте хотя бы один цех слева.'; кто.append(e); }
      выбраны.forEach(ц=>ц.агенты.forEach(имя=>{ const s=document.createElement('span'); s.style.setProperty('--c',ц.цвет); s.textContent=имя; кто.append(s); }));
      const текст='Здравствуйте! Пишу с сайта GoodOk team. Хочу обсудить ИИ-фабрику'+(выбраны.length?': цеха '+выбраны.map(ц=>'«'+ц.имя+'»').join(', ')+'.':'.');
      пуск.href=box.dataset.wa+'?text='+encodeURIComponent(текст);
      пуск.classList.toggle('off',!выбраны.length);
    };
    кнопки.forEach(b=>b.addEventListener('click',()=>{ b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true'); обновить(); }));
    обновить();
  });
})();

// 13. Фильм «Полёт от маяка» в начале главной. Высокий блок .film прокручивается, кадр с фреймом закреплён на экране.
// Доля прокрутки блока (0..1) уходит фильму: window.фильмP(p) внутри фрейма (тот же сервер). Фильм в ответ сообщает
// номер сцены — parent.фильмСцена(н): в финале (15) показываем кнопку WhatsApp. Работаем, только пока блок на экране.
(()=>{
  const сек=document.getElementById('film'); if(!сек) return;
  const кадр=сек.querySelector('.film-frame'), ф=кадр.querySelector('iframe'), полоса=кадр.querySelector('.film-bar i');
  const кнопка=кадр.querySelector('.film-cta');
  ф.inert=true;                                    // внутри фрейма нечего нажимать — и с клавиатуры туда не попасть
  кнопка.inert=true;                               // кнопка финала скрыта до 15-й сцены — без фокуса
  // «load» у фрейма срабатывает и при ошибке: проверяем, что фильм действительно ответил. Нет — оставляем постер,
  // а высокий блок сжимаем до одного экрана, чтобы не листать 16 экранов неподвижной картинки.
  ф.addEventListener('load',()=>{
    let ок=false; try{ ок=typeof ф.contentWindow.фильмP==='function'; }catch(e){}
    if(ок){ ф.classList.add('ready'); прошлое=-1; } else провал();
  });
  const провал=()=>{ if(ф.classList.contains('ready')) return; сек.classList.add('film-fail'); сек.style.height=''; };
  setTimeout(()=>{ if(!ф.classList.contains('ready')) провал(); },15000);
  ф.src=ф.dataset.src+'?встроен=1';
  window.фильмСцена=н=>{ const да=н===15; сек.classList.toggle('film-final',да); кнопка.inert=!да; };
  let прошлое=-1, идёт=false;
  const тик=()=>{
    if(!идёт) return;
    const r=сек.getBoundingClientRect(), путь=Math.max(1,r.height-кадр.offsetHeight), p=Math.min(1,Math.max(0,-r.top/путь));
    if(p!==прошлое){
      прошлое=p; полоса.style.transform='scaleX('+p+')';
      сек.classList.toggle('start',p<.004);
      try{ ф.contentWindow.фильмP&&ф.contentWindow.фильмP(p); }catch(e){}
    }
    document.body.classList.toggle('in-film',r.bottom>innerHeight*.5);
    requestAnimationFrame(тик);
  };
  new IntersectionObserver(з=>{ идёт=з[0].isIntersecting; if(идёт) requestAnimationFrame(тик); else document.body.classList.remove('in-film'); }).observe(сек);
  // «Пропустить фильм» — сразу к содержанию главной, без долгой прокрутки через 16 экранов
  кадр.querySelector('.film-skip').addEventListener('click',e=>{ e.preventDefault();
    document.getElementById('posle').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'}); });
})();

// 14. Меню на телефоне: кнопка-гамбургер открывает пункты шапки; пункт или щелчок мимо — закрывает.
(()=>{
  const шапка=document.querySelector('header.site'), к=шапка&&шапка.querySelector('.menu-btn'); if(!к) return;
  const ставить=да=>{ const было=шапка.classList.contains('open'); шапка.classList.toggle('open',да); к.setAttribute('aria-expanded',String(да));
    if(да&&!было) шапка.querySelector('nav a').focus(); else if(!да&&было&&шапка.contains(document.activeElement)) к.focus(); };
  к.addEventListener('click',e=>{ e.stopPropagation(); ставить(!шапка.classList.contains('open')); });
  шапка.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>ставить(false)));
  document.addEventListener('click',e=>{ if(!шапка.contains(e.target)) ставить(false); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') ставить(false); });
})();

// 15. Пасхалки (по образцу сайта GoodOk — там они собраны в одном месте, чтобы их легко было убрать).
// а) «Поймай маяк» на странице 404: пять попаданий — фраза про маржу. Положение в процентах — не выпрыгнет за край.
document.querySelectorAll('[data-honk]').forEach(box=>{
  const знак=box.querySelector('.honk-mark'), счёт=box.querySelector('[data-honk-n]'), итог=box.querySelector('.honk-done');
  let n=0;
  const ставить=()=>{ счёт.textContent=n; const всё=n>=5; итог.hidden=!всё; знак.hidden=всё; };
  знак.addEventListener('click',()=>{ n++; знак.style.left=(14+Math.random()*72)+'%'; знак.style.top=(20+Math.random()*60)+'%'; ставить(); });
  box.querySelector('.honk-again').addEventListener('click',()=>{ n=0; знак.style.left='50%'; знак.style.top='50%'; ставить(); });
});
// б) Набрали «гудок» (или «ujljr» — то же слово в английской раскладке) — по экрану проходит луч маяка.
// в) Приветствие в консоли — для тех, кто туда заглядывает.
(()=>{
  console.log('%cGoodOk team%c  Системы, которые работают, пока вы спите.\nНаберите на странице слово «гудок».',
    'background:#0b1c23;color:#74fad0;padding:3px 8px;border-radius:5px;font-weight:700','color:#94a3b4');
  let набрано='', занято=false;
  addEventListener('keydown',e=>{
    if(e.target.closest&&e.target.closest('input,textarea,select')) return;
    if(!/^[a-zа-яё;]$/i.test(e.key)) return;
    набрано=(набрано+e.key.toLowerCase()).slice(-5);
    if((набрано==='гудок'||набрано==='ujljr')&&!занято){
      занято=true;
      const луч=document.createElement('div'); луч.className='beam-sweep';
      const т=document.createElement('div'); т.className='beam-toast'; т.setAttribute('role','status');
      т.textContent='Гудок! Маяк вас заметил. Пока вы читаете, агенты уже собирают утренний отчёт.';
      document.body.append(луч,т); requestAnimationFrame(()=>т.classList.add('on'));
      setTimeout(()=>луч.remove(),1900);
      setTimeout(()=>{ т.classList.remove('on'); setTimeout(()=>{ т.remove(); занято=false; },350); },4200);
    }
  });
})();

// Виды фабрики: кнопки над окном меняют страницу внутри. Схема, город и офис — один файл, вид задаёт адрес после #.
document.querySelectorAll('.fab-vidy').forEach(б=>{
  const рамка=б.nextElementSibling.querySelector('iframe');
  б.addEventListener('click',e=>{ const к=e.target.closest('button'); if(!к||к.getAttribute('aria-pressed')==='true') return;
    [...б.children].forEach(x=>x.setAttribute('aria-pressed',x===к));
    рамка.contentWindow.location.replace(new URL(к.dataset.src+(к.dataset.vid?'?bez-knopok#'+encodeURIComponent(к.dataset.vid):''),document.baseURI).href);   // без лишних шагов в «Назад»
  });
});
