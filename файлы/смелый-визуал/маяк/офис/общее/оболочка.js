// Оболочка демо-Фабрики: переключатель видов, плеер сценариев, панель шага, карточка агента, адрес #вид/сц-шаг.
// Виды (схема, город, офИИс) подключаются через window.ВИДЫ — договор в ДОГОВОР.md. Оболочка ничего не рисует на карте сама.
(() => {
  // Режим «встроено»: фабрику открыли внутри другой страницы (iframe на сайте) — шапку и пометку «демо» даёт сама страница.
  if (window.self !== window.top) document.documentElement.classList.add('встроено');
  const Ф = window.ФАБРИКА, д = Ф.д, $ = s => document.querySelector(s);

  // ---------- общие помощники (виды берут их из Ф.п) ----------
  const узлы = {};
  д.сотрудники.forEach(с => узлы[с.id] = {...с, вид: 'агент', ...Ф.агенты[с.id]});
  д.нейронки.forEach(н => узлы[н.id] = {...н, вид: 'ии'});
  д.люди.forEach(л => узлы[л.id] = {...л, вид: 'человек'});
  const квартал = Object.fromEntries(Ф.кварталы.map(к => [к.id, к]));
  const ЦВЕТ_ИСП = {'Клод-прораб': '#ff8a3d', 'Клод, 2-я учётка': '#ffb07a', 'Codex': '#19c37d', 'Codex, 2-я учётка': '#7be0b5', 'Gemini': '#5b9bff', 'без ИИ': '#9aa7ba', 'человек': '#e8edf6'};
  const ЗНАЧОК_ИИ = {прораб: 'клод', клод2: 'клод', codex: 'codex', codex2: 'codex', gemini: 'gemini'};
  const п = {
    узлы, квартал, ЗНАЧОК_ИИ,
    цветИсп: s => ЦВЕТ_ИСП[s.split(' · ')[0]] || '#a7c9ff',
    цветУзла: id => { const у = узлы[id]; return у.вид === 'ии' ? у.цвет : у.вид === 'человек' ? '#e8edf6' : квартал[у.квартал].цвет; },
    значок: (к, кл = 'mini') => { const з = Ф.значки[к]; return з ? `<svg class="${кл}" viewBox="${з[0]}" aria-hidden="true"><path d="${з[1]}" fill="${з[2]}"/></svg>` : ''; },
    значокИсп: s => s.startsWith('Клод') ? п.значок('клод') : s.startsWith('Codex') ? п.значок('codex') : s.startsWith('Gemini') ? п.значок('gemini') : '',
    дел: n => n % 10 === 1 && n % 100 !== 11 ? 'дело' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дела' : 'дел',
    цех: id => { const у = узлы[id]; return у.вид === 'агент' ? квартал[у.квартал].имя + ' · ' + у.площадка : у.вид === 'ии' ? 'нейросеть · ' + у.модель : 'руководство'; },
    участники: сц => сц < 0 ? new Set() : new Set(д.маршруты[сц].шаги.flatMap(s => [s.от, s.к])),
  };
  Ф.п = п;

  // ---------- состояние ----------
  const М = д.маршруты;
  const С = {вид: null, сц: -1, шаг: 0, выбран: null, авто: false};   // сц = -1 — обзор фабрики
  let таймер = null;
  const ВИДЫ = window.ВИДЫ || [];
  const созданы = new Set();

  // ---------- разметка оболочки ----------
  const табы = $('#views'), scen = $('#scen'), сцена = $('#stage');
  ВИДЫ.forEach(в => {
    const b = document.createElement('button'); b.textContent = в.имя; b.dataset.id = в.id;
    b.onclick = () => сменитьВид(в.id); табы.append(b);
    const корень = document.createElement('div'); корень.className = 'view'; корень.id = 'view-' + в.id; корень.hidden = true;
    сцена.append(корень); в._корень = корень;
  });
  М.forEach((м, i) => { const b = document.createElement('button'); b.textContent = м.имя; b.onclick = () => { стоп(); С.сц = i; С.шаг = 0; С.выбран = null; обновить(); }; scen.append(b); });

  const api = {
    выбрать: id => { С.выбран = id && С.выбран !== id ? id : null; обновить(); },   // вид сообщает щелчок; null — щелчок мимо
  };

  function видПо(id) { return ВИДЫ.find(в => в.id === id) || ВИДЫ[0]; }
  function размер(в) { return [в._корень.clientWidth, в._корень.clientHeight]; }

  function сменитьВид(id) {
    const старый = С.вид && видПо(С.вид), новый = видПо(id);
    if (старый === новый) return;
    if (старый) { старый.выключить && старый.выключить(); старый._корень.hidden = true; }
    новый._корень.hidden = false; С.вид = новый.id;
    if (!созданы.has(новый.id)) { новый.создать(новый._корень, Ф, api); созданы.add(новый.id); }
    новый.вписать && новый.вписать(...размер(новый));
    новый.включить && новый.включить();
    [...табы.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.id === новый.id));
    обновить();
  }

  // ---------- главное: одно состояние → панель, карточка, вид ----------
  function обновить() {
    [...scen.children].forEach((b, i) => b.setAttribute('aria-pressed', i === С.сц));
    панель(); карточка();
    const в = видПо(С.вид);
    в.показать({сц: С.сц, шаг: С.шаг, выбран: С.выбран, авто: С.авто,
      маршрут: С.сц >= 0 ? М[С.сц] : null, текущий: С.сц >= 0 ? М[С.сц].шаги[С.шаг] : null});
    const хэш = '#' + С.вид + (С.сц >= 0 ? `/${С.сц}-${С.шаг}` : '');
    if (location.hash !== хэш) history.replaceState(null, '', хэш);
  }

  function панель() {
    const st = $('#step');
    if (С.сц < 0) {
      st.style.setProperty('--x', '#a7c9ff');
      st.innerHTML = `<div class="step-head"><span><b>Обзор фабрики</b> · ${д.сотрудники.length} агента, ${д.нейронки.length} нейросетей, ${д.связи.length} связь</span></div>
        <p class="text">Каждая линия — передача работы от одного агента другому. Нажми на агента, чтобы увидеть его связи, или выбери сценарий.</p>
        <div class="ctrl"><button id="play">▶ Автопоказ</button><button id="next" class="next">Смотреть сценарий →</button></div>`;
      $('#play').onclick = пуск; $('#next').onclick = () => { стоп(); вперёд(); };
      return;
    }
    const м = М[С.сц], ш = м.шаги[С.шаг], x = п.цветИсп(ш.исполнитель), last = С.шаг === м.шаги.length - 1;
    st.style.setProperty('--x', x);
    st.innerHTML = `
      <div class="step-head"><span><b>${м.имя}</b> · шаг ${С.шаг + 1} из ${м.шаги.length}</span><div class="progress"><i style="width:${(С.шаг + 1) / м.шаги.length * 100}%"></i></div><button class="to-ov" id="toOv">Обзор</button></div>
      <div class="pair">
        <div class="who"><b>${узлы[ш.от].имя}</b><small>${п.цех(ш.от)}</small></div>
        <div class="hand"><span class="chip">${п.значокИсп(ш.исполнитель)}${ш.исполнитель}</span><span class="pass">передаёт: ${ш.передаёт}</span></div>
        <div class="who"><b>${узлы[ш.к].имя}</b><small>${п.цех(ш.к)}</small></div>
        <p class="text">${ш.текст}</p>
      </div>
      <div class="ctrl">
        <button id="prev" ${С.шаг ? '' : 'disabled'}>←</button>
        <button id="play">${С.авто ? '❚❚ Пауза' : '▶ Автопоказ'}</button>
        <button id="next" class="next">${last && С.сц < М.length - 1 ? 'Следующий сценарий →' : 'Дальше →'}</button>
      </div>
      ${last ? `<p class="result">Итог: ${м.итог}</p>` : ''}`;
    $('#prev').onclick = () => { стоп(); назад(); };
    $('#next').onclick = () => { стоп(); вперёд(); };
    $('#next').disabled = last && С.сц === М.length - 1;
    $('#play').onclick = () => С.авто ? стоп() : пуск();
    $('#toOv').onclick = () => { стоп(); С.сц = -1; С.шаг = 0; С.выбран = null; обновить(); };
  }

  function карточка() {
    const inf = $('#info'), id = С.выбран;
    if (!id) { inf.hidden = true; return; }
    const у = узлы[id];
    const на = у.вид === 'агент' ? (у.учётка ? узлы[у.учётка].имя + ' · ' + у.модель : у.модель === '—' ? 'место под агента' : 'программа без ИИ') : '';
    const цифры = у.вид === 'агент'
      ? `<div class="nums"><span class="st st-${у.статус.split(' ')[0]}">${у.статус}</span>${у.лимит != null ? `<span>лимит <b>${у.лимит}%</b></span>` : ''}${у.дел != null ? `<span><b>${у.дел}</b> ${п.дел(у.дел)}</span>` : ''}<span class="pl pl-${у.площадка}">${у.площадка}</span></div>`
      : у.вид === 'ии' && у.лимит ? `<div class="nums">${Object.entries(у.лимит).map(([к, v]) => `<span>${к}: <b>${v}%</b></span>`).join('')}</div>` : '';
    inf.innerHTML = `<button class="x" aria-label="Закрыть">×</button>
      <h3>${у.вид === 'ии' ? п.значок(п.ЗНАЧОК_ИИ[id], 'mark') : ''}${у.имя}</h3><div class="m">${п.цех(id)}${на ? ' · ' + на : ''}</div>
      ${цифры}<p>${у.делает}</p>${у.получает ? `<p><b>Получает:</b> ${у.получает}</p><p><b>Отдаёт:</b> ${у.отдаёт}</p>` : ''}`;
    inf.hidden = false;
    inf.querySelector('.x').onclick = () => { С.выбран = null; обновить(); };
  }

  // ---------- плеер ----------
  function вперёд() {
    if (С.сц < 0) { С.сц = 0; С.шаг = 0; }
    else if (С.шаг < М[С.сц].шаги.length - 1) С.шаг++;
    else if (С.сц < М.length - 1) { С.сц++; С.шаг = 0; }
    else return стоп();
    С.выбран = null; обновить();
  }
  function назад() { if (С.сц >= 0 && С.шаг > 0) { С.шаг--; С.выбран = null; обновить(); } }
  function пуск() {
    if (С.сц < 0) { С.сц = 0; С.шаг = 0; } else if (С.шаг === М[С.сц].шаги.length - 1) С.шаг = 0;
    С.авто = true; clearInterval(таймер); таймер = setInterval(вперёд, 3400); С.выбран = null; обновить();
  }
  function стоп() { if (С.авто) { clearInterval(таймер); таймер = null; С.авто = false; обновить(); } }

  // ---------- клавиши, размер, анимация, адрес ----------
  addEventListener('keydown', ev => {
    if (ev.target.closest && ev.target.closest('input,textarea')) return;
    if (ev.key === 'ArrowRight') { стоп(); вперёд(); }
    if (ev.key === 'ArrowLeft') { стоп(); назад(); }
    if (ev.key === 'Escape') { С.выбран = null; обновить(); }
    if (['1', '2', '3'].includes(ev.key) && ВИДЫ[+ev.key - 1]) сменитьВид(ВИДЫ[+ev.key - 1].id);
  });
  addEventListener('resize', () => { const в = видПо(С.вид); в.вписать && в.вписать(...размер(в)); });
  // Анимация идёт, только когда её видно: вкладка открыта, фабрика на экране (на сайте она во фрейме — прокрутили мимо,
  // значит пауза, телефон не греется) и «Движение» включено.
  let наЭкране = true;
  const движение = () => {
    const в = видПо(С.вид), можно = !document.hidden && наЭкране && $('#anim').checked;
    можно ? в.включить && в.включить() : в.выключить && в.выключить();
  };
  document.addEventListener('visibilitychange', движение);
  if (window.top !== window && 'IntersectionObserver' in window)
    new IntersectionObserver(з => { наЭкране = з[0].isIntersecting; движение(); }).observe(document.body);
  $('#anim').onchange = ev => { document.body.classList.toggle('still', !ev.target.checked); const в = видПо(С.вид); ev.target.checked ? в.включить && в.включить() : в.выключить && в.выключить(); };

  // адрес: #город/1-4 — вид «город», сценарий 2, шаг 5; #город — обзор; старый вид #1-4 тоже понимаем
  function поАдресу() {
    const хэш = decodeURIComponent(location.hash.slice(1));
    const [хвид, хшаг] = хэш.includes('/') ? хэш.split('/') : (/^\d/.test(хэш) ? ['', хэш] : [хэш, '']);
    С.сц = -1; С.шаг = 0;
    if (хшаг) { const [a, b] = хшаг.split('-').map(Number); if (М[a]) { С.сц = a; С.шаг = Math.min(b || 0, М[a].шаги.length - 1); } }
    const id = видПо(хвид || С.вид).id;
    if (id !== С.вид) сменитьВид(id); else обновить();
  }
  addEventListener('hashchange', () => { стоп(); С.выбран = null; поАдресу(); });
  поАдресу();
  window.ОБОЛОЧКА = {С, сменитьВид, обновить, вперёд, назад, пуск, стоп, api};   // для проверок из консоли
})();
