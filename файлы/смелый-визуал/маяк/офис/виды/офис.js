/* Вид «ОфИИс» демо-Фабрики: пиксельный офис. Агент — сотрудник за столом, нейросети — стойки в стеклянной комнате,
   работа — курьер с папкой. Спрайты — window.СПРАЙТЫ_ОФИСА (офис/спрайты.js), всё остальное рисуется кодом на canvas.
   Договор — ДОГОВОР.md. Писал Claude, ночь 24.12.2026. */
(function () {
  'use strict';

  // ---------- мир: размеры в «пикселях мира», вписываются в сцену целиком ----------
  const W = 1880, H = 722, M = 20;
  const ЛЕВО = { x: M, w: 600 }, ЦЕНТР = { x: 680, w: 400 }, ПРАВО = { x: 1140, w: 720 };
  const КОР_Л = 650, КОР_П = 1110;            // оси коридоров между колонками
  const ЯЧ_W = 80, ЯЧ_H = 88, РЯД = 96, ГРУП = 16, ШАПКА = 42;
  const МАСШ_СТОЛ = 0.6, МАСШ_СТОЙКА = 0.72, МАСШ_КУРЬЕР = 0.6;
  const СТЕКЛО = { x: 700, y: 120, w: 360, h: 190 };   // комната ИИ
  const ПЕРЕГ = { x: 700, y: 310, w: 360, h: 160 };    // переговорная — общая стеклянная стена со стеклом ИИ
  const ХОЛЛ_ВЕРХ = 98, ХОЛЛ_НИЗ = 560;                // где курьер переходит из левого коридора в правый
  const ПЛОЩ = { 'Kaspi': '#f14635', 'WB-Ozon': '#8f3df5', 'общий': '#8193ab' };
  const КОЛОНКИ = { vezti: 'Л', kartochka: 'Л', otzyvy: 'Л', prodazhi: 'П', kontent: 'П', poryadok: 'П' };
  const СТОЙКА = { прораб: 'стойка-клод', клод2: 'стойка-клод2', codex: 'стойка-codex', codex2: 'стойка-codex2', gemini: 'стойка-gemini' };
  // зона отдыха (правка 24.12 по референсам): ждущие задачи сидят здесь, на шаге сценария идут к своему столу
  const ОТДЫХ = { x: 700, y: 576, w: 360, h: 122 };
  const МАСШ_ОТДЫХ = 0.5, РЯДЫ_ДИВАНОВ = [642, 694], ШАГ_МЕСТА = 36, ДИВАН_X = 778;
  // мебель зоны отдыха — спрайты Codex (лист 3): в ряду диван + диван + кресло, во втором — зеркально;
  // места агентов — по центрам подушек (пропорции взяты со спрайта дивана: подлокотники по 11,6% ширины)
  const К_МЕБ = 0.6, МЕБ_X = 786;
  let СПР = {};   // загруженные спрайты (заполняет вид), нужны рисующим функциям зоны отдыха
  function мебельРяда(ряд) {
    const С = window.СПРАЙТЫ_ОФИСА || {}, д = С['отдых-диван'] || { w: 155, h: 81 }, к = С['отдых-кресло'] || { w: 98, h: 90 };
    const виды = ряд ? ['кресло', 'диван', 'диван'] : ['диван', 'диван', 'кресло'];
    const yb = РЯДЫ_ДИВАНОВ[ряд], итог = []; let x = МЕБ_X;
    for (const в of виды) {
      const s = в === 'диван' ? д : к, w = s.w * К_МЕБ, h = s.h * К_МЕБ;
      итог.push({ имя: 'отдых-' + в, x, y: yb - h, w, h, перед: в === 'диван' ? .55 : .58,
        места: в === 'диван' ? [.244, .5, .756].map(f => x + w * f) : [x + w / 2] });
      x += w + 2;
    }
    return итог;
  }
  const СКОРОСТЬ = 0.28;   // единиц мира за миллисекунду — шаг идущего к столу
  const БОЛТОВНЯ = ['Кто допил кофе?', 'Жду задачу от прораба', 'Отзывы сегодня тихие', 'Кофе — без лимита?',
    'У Codex опять очередь', 'Обед по расписанию', 'Я свою смену сдал', 'Ниша — огонь, говорят', 'Gemini, включи музыку',
    'Отчёт уже ушёл?', 'Карточку согласовали', 'Ещё капучино?', 'Скоро позовут', 'Кто выключил свет в цехе?'];
  function кратко(s, n = 40) {
    if (!s) return '';
    let t = s.split(/[:.;]/)[0].trim();
    return t.length > n ? t.slice(0, n - 1).replace(/[\s,]+\S*$/, '') + '…' : t;
  }

  // псевдослучайность с зерном — чтобы доски пола и спрайты не прыгали между перерисовками
  function зерно(n) { let s = n >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // ---------- раскладка: комнаты, столы, стойки, роли ----------
  function разложить(Ф) {
    const узлы = new Map();       // id → {id, вид, x, y, w, h (рамка щелчка), выход: [точки до коридора], корX, ...}
    const комнаты = [];
    const колонка = { Л: [], П: [] };
    for (const кв of Ф.кварталы) колонка[КОЛОНКИ[кв.id] || 'П'].push(кв);

    const сотрПоId = new Map(Ф.д.сотрудники.map(с => [с.id, с]));
    let номерСпрайта = 0;

    for (const сторона of ['Л', 'П']) {
      const к = сторона === 'Л' ? ЛЕВО : ПРАВО;
      // ряды: подгруппы встают слева направо, не влезла — новый ряд
      const внутр = к.w - 64;
      const планы = колонка[сторона].map(кв => {
        const ряды = [[]]; let x = 0;
        for (const г of кв.подгруппы) {
          const ширина = г.агенты.length * ЯЧ_W;
          if (x > 0 && x + ГРУП + Math.min(ширина, ЯЧ_W * 2) > внутр) { ряды.push([]); x = 0; }
          if (x > 0) x += ГРУП;
          for (const id of г.агенты) {
            if (x + ЯЧ_W > внутр) { ряды.push([]); x = 0; }
            ряды[ряды.length - 1].push({ id, г, x }); x += ЯЧ_W;
          }
        }
        return { кв, ряды, h: ШАПКА + ряды.length * РЯД + 16 };
      });
      const всего = планы.reduce((s, п) => s + п.h, 0);
      const зазор = (H - 2 * M - всего) / Math.max(1, планы.length - 1);
      let y = M;
      for (const п of планы) {
        const комн = { кв: п.кв, сторона, x: к.x, y, w: к.w, h: п.h, рынки: [] };
        комн.дверьY = y + ШАПКА + (п.h - ШАПКА) / 2;
        комн.проходX = сторона === 'Л' ? к.x + к.w - 26 : к.x + 26;
        const ширинаРяда = Math.max(...п.ряды.map(р => р.length ? р[р.length - 1].x + ЯЧ_W : 0));
        const x0 = (сторона === 'Л' ? к.x + 22 : к.x + 46) + Math.max(0, (внутр - ширинаРяда) / 2);
        п.ряды.forEach((ряд, i) => {
          const ry = y + ШАПКА + i * РЯД + 4;
          let ковёр = null;
          for (const яч of ряд) {
            const x = x0 + яч.x;
            if (!ковёр || ковёр.г !== яч.г) { ковёр = { г: яч.г, x, y: ry - 2, w: 0, h: ЯЧ_H + 2 }; комн.рынки.push(ковёр); }
            ковёр.w = x + ЯЧ_W - ковёр.x;
            const с = сотрПоId.get(яч.id) || {};
            const перед = { x: x + ЯЧ_W / 2, y: ry + ЯЧ_H + 4 };
            const дверьНаружу = сторона === 'Л' ? к.x + к.w : к.x;
            узлы.set(яч.id, {
              id: яч.id, вид: 'агент', комн, x, y: ry, w: ЯЧ_W, h: ЯЧ_H, перед, ряд: i,
              спрайт: 'сотрудник-' + String((номерСпрайта++ % 12) + 1).padStart(2, '0'),
              площадка: яч.г.площадка, статус: с.статус, модель: с.модель,
              корX: сторона === 'Л' ? КОР_Л : КОР_П,
              выход: [перед, { x: комн.проходX, y: перед.y }, { x: комн.проходX, y: комн.дверьY }, { x: дверьНаружу, y: комн.дверьY }, { x: сторона === 'Л' ? КОР_Л : КОР_П, y: комн.дверьY }],
            });
          }
        });
        комнаты.push(комн);
        y += п.h + зазор;
      }
    }

    // стойки нейросетей
    const стойки = Ф.д.нейронки;
    const шагСт = 68, x0 = СТЕКЛО.x + (СТЕКЛО.w - шагСт * стойки.length) / 2;
    стойки.forEach((н, i) => {
      const w = 80 * МАСШ_СТОЙКА, h = 118 * МАСШ_СТОЙКА;
      const x = x0 + i * шагСт + (шагСт - w) / 2, y = СТЕКЛО.y + 62;
      узлы.set(н.id, { id: н.id, вид: 'ии', x, y, w, h, цвет: н.цвет, спрайт: СТОЙКА[н.id], перед: { x: x + w / 2, y: СТЕКЛО.y + СТЕКЛО.h - 18 }, центр: true });
    });
    // роли руководства — таблички в переговорной
    const роли = Ф.д.люди;
    роли.forEach((ч, i) => {
      const w = 116, h = 30, x = i === 0 ? ПЕРЕГ.x + 14 : ПЕРЕГ.x + ПЕРЕГ.w - 14 - w, y = ПЕРЕГ.y + 52;
      узлы.set(ч.id, { id: ч.id, вид: 'человек', x, y, w, h, перед: { x: x + w / 2, y: ПЕРЕГ.y + ПЕРЕГ.h - 16 }, центр: true });
    });
    // места в зоне отдыха — по одному на каждого ждущего задачи, два ряда диванов
    const места = new Map(); let k = 0;
    const подушки = [0, 1].map(р => мебельРяда(р).flatMap(м => м.места));
    for (const n of узлы.values()) if (n.вид === 'агент' && n.статус === 'ждёт задачи') {
      const ряд = k < 7 ? 0 : 1, i = ряд ? k - 7 : k;
      const x = подушки[ряд][i] ?? ДИВАН_X + i * ШАГ_МЕСТА;   // больше 14 ждущих — запасной ряд по старой сетке
      места.set(n.id, { x, y: РЯДЫ_ДИВАНОВ[ряд], ряд });
      k++;
    }
    // у центральных узлов выход зависит от того, в какую сторону идти
    for (const n of узлы.values()) if (n.центр) {
      n.выходК = сторона => {
        const кор = сторона === 'Л' ? КОР_Л : КОР_П, стена = сторона === 'Л' ? СТЕКЛО.x : СТЕКЛО.x + СТЕКЛО.w;
        return [n.перед, { x: стена, y: n.перед.y }, { x: кор, y: n.перед.y }];
      };
    }
    return { узлы, комнаты, места };
  }

  // путь из зоны отдыха к столу агента: вверх в нижний холл, по нему к коридору, дальше — дверь и проход комнаты
  function путьКСтолу(мир, id) {
    const n = мир.узлы.get(id), м = мир.места.get(id);
    if (!n || !м) return null;
    const вход = { x: ОТДЫХ.x + ОТДЫХ.w / 2, y: ОТДЫХ.y + 6 };
    return [{ x: м.x, y: м.y - 4 }, { x: м.x, y: вход.y }, вход, { x: вход.x, y: ХОЛЛ_НИЗ }, { x: n.корX, y: ХОЛЛ_НИЗ }, ...n.выход.slice().reverse()];
  }

  // путь курьера от узла к узлу: через проходы комнат, двери и коридоры (не сквозь стены)
  function путь(мир, idА, idБ) {
    const а = мир.узлы.get(idА), б = мир.узлы.get(idБ);
    if (!а || !б) return null;
    if (а.комн && а.комн === б.комн) {
      if (а.ряд === б.ряд) return [а.перед, б.перед];
      return [а.перед, { x: а.комн.проходX, y: а.перед.y }, { x: а.комн.проходX, y: б.перед.y }, б.перед];
    }
    const сторонаК = n => n.комн ? n.комн.сторона : null;
    const сА = сторонаК(а) || сторонаК(б) || 'Л', сБ = сторонаК(б) || сторонаК(а) || 'Л';
    const выхА = а.центр ? а.выходК(сА) : а.выход;
    const выхБ = (б.центр ? б.выходК(сБ) : б.выход).slice().reverse();
    const pА = выхА[выхА.length - 1], pБ = выхБ[0];
    let середина;
    if (pА.x === pБ.x) середина = [];
    else {
      const холл = Math.abs(pА.y - ХОЛЛ_ВЕРХ) + Math.abs(pБ.y - ХОЛЛ_ВЕРХ) <= Math.abs(pА.y - ХОЛЛ_НИЗ) + Math.abs(pБ.y - ХОЛЛ_НИЗ) ? ХОЛЛ_ВЕРХ : ХОЛЛ_НИЗ;
      середина = [{ x: pА.x, y: холл }, { x: pБ.x, y: холл }];
    }
    return [...выхА, ...середина, ...выхБ];
  }

  function длина(т) { let L = 0; for (let i = 1; i < т.length; i++) L += Math.hypot(т[i].x - т[i - 1].x, т[i].y - т[i - 1].y); return L; }
  function точкаНа(т, d) {
    for (let i = 1; i < т.length; i++) {
      const a = т[i - 1], b = т[i], l = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= l || i === т.length - 1) { const k = l ? Math.min(1, d / l) : 1; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y }; }
      d -= l;
    }
    return { ...т[т.length - 1], dx: 1, dy: 0 };
  }

  // ---------- провода: только настоящие (питание агентов + связи с codex/gemini) ----------
  function провода(Ф, мир) {
    const нужно = new Map();   // ключ ии|комната → {ии, комн}
    const добавить = (ии, агент) => {
      const n = мир.узлы.get(агент), с = мир.узлы.get(ии);
      if (!n || !n.комн || !с) return;
      нужно.set(ии + '|' + n.комн.кв.id, { ии, комн: n.комн });
    };
    for (const [агент, ии] of Object.entries(Ф.питание)) if (ии) добавить(ии, агент);
    for (const св of Ф.д.связи) {
      for (const [ии, агент] of [[св.от, св.к], [св.к, св.от]])
        if (ии === 'codex' || ии === 'codex2' || ии === 'gemini') добавить(ии, агент);
    }
    const порядок = Ф.д.нейронки.map(н => н.id);
    const список = [...нужно.values()].sort((a, b) => порядок.indexOf(a.ии) - порядок.indexOf(b.ии) || a.комн.y - b.комн.y);
    const счёт = { Л: 0, П: 0 }, подъём = {};
    return список.map(п => {
      const с = мир.узлы.get(п.ии), сторона = п.комн.сторона, i = счёт[сторона]++;
      const j = подъём[п.ии] = (подъём[п.ии] ?? -1) + 1;
      const лоток = 116 - i * 3;                                  // «потолочный лоток» над стеклянной комнатой
      const стенаКомн = сторона === 'Л' ? п.комн.x + п.комн.w : п.комн.x;
      const жила = сторона === 'Л' ? 676 - i * 3.4 : 1084 + i * 3.4;   // своя дорожка в коридоре, жгутом
      const вход = п.комн.y + ШАПКА + 10 + (i % 6) * 4;
      const sx = с.x + с.w / 2 - 6 + j * 3;
      return { ии: п.ии, комн: п.комн, цвет: с.цвет, т: [{ x: sx, y: с.y }, { x: sx, y: лоток }, { x: жила, y: лоток }, { x: жила, y: вход }, { x: стенаКомн, y: вход }] };
    });
  }

  // ---------- рисование неподвижного: пол, стены, столы, стойки, мебель ----------
  function пол(c, x, y, w, h, тон, полоса, шаг = 12) {
    c.fillStyle = тон; c.fillRect(x, y, w, h);
    const r = зерно(x * 7 + y * 13);
    c.fillStyle = полоса;
    for (let yy = y + шаг; yy < y + h; yy += шаг) {
      c.fillRect(x, yy, w, 1);
      for (let xx = x + r() * 60; xx < x + w; xx += 50 + r() * 70) c.fillRect(xx | 0, yy - шаг + 1, 1, шаг - 1);
    }
  }
  function рамка(c, x, y, w, h, тон, т = 2) { c.fillStyle = тон; c.fillRect(x, y, w, т); c.fillRect(x, y + h - т, w, т); c.fillRect(x, y, т, h); c.fillRect(x + w - т, y, т, h); }
  function текст(c, s, x, y, размер, цвет, жир = 700, выравн = 'left') {
    c.font = `${жир} ${размер}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    c.textAlign = выравн; c.textBaseline = 'middle'; c.fillStyle = цвет; c.fillText(s, x, y);
  }
  function пилюля(c, s, x, y, цвет, фон = 'rgba(12,18,30,.92)', размер = 12) {
    c.font = `700 ${размер}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const w = c.measureText(s).width + 16, h = размер + 9;
    c.fillStyle = фон; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill();
    c.strokeStyle = цвет; c.lineWidth = 1.5; c.stroke();
    текст(c, s, x, y + 0.5, размер, '#f3f6fc', 700, 'center');
  }
  function окно(c, x, y, w, h) {
    c.fillStyle = '#2a1a10'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
    const г = c.createLinearGradient(x, y, x, y + h); г.addColorStop(0, '#1d3c55'); г.addColorStop(1, '#0f2233');
    c.fillStyle = г; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,240,190,.55)'; c.fillRect(x + 3, y + 3, 2, 2); c.fillRect(x + w - 9, y + 5, 2, 2);   // звёзды
    c.fillStyle = '#2a1a10'; c.fillRect(x + w / 2 - 1, y, 2, h);
  }
  function лампа(c, x, y) {
    const г = c.createRadialGradient(x, y, 2, x, y, 46); г.addColorStop(0, 'rgba(255,214,140,.30)'); г.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = г; c.fillRect(x - 46, y - 46, 92, 92);
    c.fillStyle = '#f6d38a'; c.fillRect(x - 3, y - 2, 6, 4);
  }

  function комната(c, комн, затемн) {
    const { x, y, w, h, кв } = комн;
    пол(c, x, y, w, h, '#8a5a35', '#76492a');
    // верхняя стена с окнами и вывеской
    c.fillStyle = '#5b3920'; c.fillRect(x, y, w, ШАПКА - 6);
    c.fillStyle = '#4a2d18'; c.fillRect(x, y + ШАПКА - 8, w, 3);
    for (let ox = x + 16; ox + 34 < x + w - 8; ox += 64) окно(c, ox, y + 7, 34, ШАПКА - 20);
    const надпись = `${кв.имя} · ${кв.агенты.length}`;
    c.font = '800 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const tw = c.measureText(надпись).width + 34, tx = x + w / 2 - tw / 2, ty = y + 6;
    c.fillStyle = '#2a1a10'; c.fillRect(tx - 2, ty - 2, tw + 4, 28);
    c.fillStyle = '#f4e4c4'; c.fillRect(tx, ty, tw, 24);
    c.fillStyle = кв.цвет; c.fillRect(tx, ty, 6, 24); c.beginPath(); c.arc(tx + 17, ty + 12, 4.5, 0, 7); c.fill();
    текст(c, надпись, tx + 26, ty + 12.5, 15, '#2a1a10', 800);
    // ковры под подгруппами (цвет площадки), подпись — если площадок в комнате больше одной
    const разных = new Set(комн.рынки.map(р => р.г.площадка)).size > 1;
    for (const р of комн.рынки) {
      const цв = ПЛОЩ[р.г.площадка] || '#8193ab';
      c.fillStyle = цв + '2e'; c.fillRect(р.x - 3, р.y, р.w + 6, р.h);
      c.strokeStyle = цв + '99'; c.lineWidth = 1; c.setLineDash([4, 3]); c.strokeRect(р.x - 2.5, р.y + .5, р.w + 5, р.h - 1); c.setLineDash([]);
      if (разных) {
        c.font = '800 9px -apple-system, sans-serif';
        const s = р.г.площадка.toUpperCase(), sw = c.measureText(s).width + 8;
        c.fillStyle = цв; c.fillRect(р.x + 19, р.y + 1, sw, 12); текст(c, s, р.x + 23, р.y + 7.5, 9, '#fff', 800);
      }
    }
    // стены и дверь в коридор
    рамка(c, x, y, w, h, '#2e1b0e', 5);
    const дх = комн.сторона === 'Л' ? x + w - 5 : x;
    c.fillStyle = '#6b4a2e'; c.fillRect(дх, комн.дверьY - 26, 5, 52);
    лампа(c, x + 30, y + ШАПКА + 8); лампа(c, x + w - 30, y + ШАПКА + 8);
    if (затемн) { c.fillStyle = 'rgba(8,12,22,.42)'; c.fillRect(x, y, w, h); }
  }

  function стол(c, n, спрайт, тонИИ, яркий, затемн, пусто) {
    const w = спрайт.w * МАСШ_СТОЛ, h = спрайт.h * МАСШ_СТОЛ, x = n.x + (n.w - w) / 2, y = n.y + n.h - h;
    c.save();
    if (пусто && СПР['отдых-стол-пусто']) {
      // агент в зоне отдыха: тот же стол, кресло пустое, монитор выключен (спрайт Codex той же ширины, по низу)
      const п = СПР['отдых-стол-пусто'], ph = w * п.h / п.w;
      c.drawImage(п.img, x, y + h - ph, w, ph);
      текст(c, '☕', n.x + n.w - 12, n.y + 16, 11, '#f4e4c4', 400, 'center');
    } else if (пусто) {
      // запасной путь без спрайта: нижняя часть спрайта агента, спинка кресла и тёмный монитор кодом
      const срез = 0.6, sh = спрайт.h * срез;
      c.fillStyle = '#2b2522'; c.beginPath(); c.roundRect(x + w * .2, y + h * .3, w * .3, h * .34, 5); c.fill();
      c.fillStyle = '#1c2230'; c.fillRect(x + w * .52, y + h * .3, w * .34, h * .26);
      c.fillStyle = '#3a4152'; c.fillRect(x + w * .66, y + h * .56, w * .06, h * .05);
      c.drawImage(спрайт.img, 0, sh, спрайт.w, спрайт.h - sh, x, y + h * срез, w, h * (1 - срез));
      текст(c, '☕', n.x + n.w - 12, n.y + 16, 11, '#f4e4c4', 400, 'center');
    } else if (n.статус === 'не установлен') {
      c.globalAlpha = 0.32; c.filter = 'grayscale(1)'; c.drawImage(спрайт.img, x, y, w, h); c.filter = 'none'; c.globalAlpha = 1;
      c.strokeStyle = '#d9c9a6'; c.setLineDash([4, 3]); c.lineWidth = 1.2; c.strokeRect(n.x + 3, n.y + 4, n.w - 6, n.h - 6); c.setLineDash([]);
      текст(c, 'место под', n.x + n.w / 2, n.y + n.h / 2 - 6, 9.5, '#f4e4c4', 700, 'center');
      текст(c, 'агента', n.x + n.w / 2, n.y + n.h / 2 + 6, 9.5, '#f4e4c4', 700, 'center');
    } else {
      // свет монитора цветом нейросети, на которой работает агент (только «в работе»)
      if (n.статус === 'в работе' && тонИИ) {
        const г = c.createRadialGradient(x + w * .6, y + h * .32, 2, x + w * .6, y + h * .32, 26);
        г.addColorStop(0, тонИИ + '88'); г.addColorStop(1, тонИИ + '00'); c.fillStyle = г; c.fillRect(x + w * .6 - 26, y + h * .32 - 26, 52, 52);
      }
      c.drawImage(спрайт.img, x, y, w, h);
    }
    // флажок площадки
    const цв = ПЛОЩ[n.площадка] || '#8193ab';
    c.fillStyle = '#2a1a10'; c.fillRect(n.x + 4, n.y + 2, 2, 16);
    c.fillStyle = цв; c.fillRect(n.x + 6, n.y + 2, 10, 7);
    if (затемн && !яркий) { c.fillStyle = 'rgba(8,12,22,.5)'; c.fillRect(n.x, n.y, n.w, n.h); }
    c.restore();
  }

  function стеклоИИ(c) {
    const { x, y, w, h } = СТЕКЛО;
    // пол серверной — тёмная плитка
    c.fillStyle = '#16222e'; c.fillRect(x, y, w, h);
    c.fillStyle = '#1d2c3a'; for (let xx = x; xx < x + w; xx += 20) c.fillRect(xx, y, 1, h); for (let yy = y; yy < y + h; yy += 20) c.fillRect(x, yy, w, 1);
    c.fillStyle = 'rgba(120,220,255,.07)'; c.fillRect(x, y, w, h);
    c.save(); c.shadowColor = '#7fe3ff'; c.shadowBlur = 14; c.strokeStyle = '#7fe3ff'; c.lineWidth = 3; c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); c.restore();
    c.fillStyle = 'rgba(200,245,255,.18)'; c.fillRect(x + 10, y + 4, 40, 2); c.fillRect(x + w - 70, y + h - 7, 50, 2);   // блики стекла
    // двери по бокам — на высоте прохода
    c.fillStyle = '#16222e'; c.fillRect(x - 1, y + h - 34, 5, 30); c.fillRect(x + w - 4, y + h - 34, 5, 30);
    пилюля(c, 'ИИ · 5 нейросетей', x + w / 2, y + 16, '#7fe3ff', 'rgba(10,30,44,.95)', 13);
  }
  function переговорная(c, мебель, затемн) {
    const { x, y, w, h } = ПЕРЕГ;
    пол(c, x, y, w, h, '#7a4c2c', '#673f23', 10);
    c.fillStyle = '#7d2f2f'; c.fillRect(x + 90, y + 40, w - 180, h - 62);   // ковёр
    рамка(c, x + 96, y + 46, w - 192, h - 74, '#b0533f', 2);
    рамка(c, x, y, w, h, '#2e1b0e', 5);
    c.save(); c.shadowColor = '#7fe3ff'; c.shadowBlur = 10; c.fillStyle = '#7fe3ff'; c.fillRect(x, y - 1, w, 3); c.restore();   // общая стеклянная стена с ИИ
    c.fillStyle = '#7a4c2c'; c.fillRect(x - 1, y + h - 32, 6, 28); c.fillRect(x + w - 5, y + h - 32, 6, 28);
    пилюля(c, 'Руководство', x + w / 2, y + 20, '#f4e4c4', 'rgba(42,26,16,.95)', 12);
    if (мебель) { const mw = мебель.w * .78, mh = мебель.h * .78; c.drawImage(мебель.img, x + w / 2 - mw / 2, y + 38, mw, mh); }
    лампа(c, x + 40, y + 30); лампа(c, x + w - 40, y + 30);
    if (затемн) { c.fillStyle = 'rgba(8,12,22,.42)'; c.fillRect(x, y, w, h); }
  }
  // зона отдыха — неподвижная часть: ковёр, стойка с кофемашиной, кулер, вывеска
  function отдыхФон(c, раст) {
    const { x, y, w, h } = ОТДЫХ;
    c.fillStyle = '#6b3a2a'; c.beginPath(); c.roundRect(x + 64, y + 10, w - 76, h - 14, 10); c.fill();      // ковёр
    рамка(c, x + 70, y + 16, w - 88, h - 26, '#c9824a', 2);
    c.fillStyle = 'rgba(201,130,74,.25)'; for (let i = 0; i < 6; i++) c.fillRect(x + 90 + i * 46, y + 20, 2, h - 34);
    if (СПР['отдых-кофе']) {
      const к = СПР['отдых-кофе'], в = СПР['отдых-кулер'], с = СПР['отдых-столик'];
      c.drawImage(к.img, x + 4, y + 74 - к.h * .55, к.w * .55, к.h * .55);
      if (в) c.drawImage(в.img, x + 58, y + 76 - в.h * .5, в.w * .5, в.h * .5);
      if (с) c.drawImage(с.img, x + 6, y + h - 4 - с.h * .5, с.w * .5, с.h * .5);
    } else {
    // запасной путь без спрайтов: стойка с кофемашиной
    c.fillStyle = '#4a2e1c'; c.fillRect(x + 6, y + 22, 52, 70); c.fillStyle = '#8a5a36'; c.fillRect(x + 4, y + 18, 56, 8);
    c.fillStyle = '#2b2f38'; c.fillRect(x + 14, y - 4, 30, 24); c.fillStyle = '#3d4350'; c.fillRect(x + 16, y - 2, 26, 8);
    c.fillStyle = '#e2533e'; c.fillRect(x + 36, y + 8, 4, 4);
    c.fillStyle = '#f4e4c4'; c.fillRect(x + 24, y + 12, 9, 7); c.fillStyle = '#7a4a2a'; c.fillRect(x + 25, y + 13, 7, 2);
    // кулер с водой
    c.fillStyle = '#d9dde4'; c.fillRect(x + 14, y + 56, 20, 32); c.fillStyle = '#8fd0ff'; c.beginPath(); c.roundRect(x + 16, y + 34, 16, 22, 5); c.fill();
    }
    if (раст) c.drawImage(раст.img, x + w - 26 - раст.w * .22, y + h - 6 - раст.h * .46, раст.w * .44, раст.h * .46);
    пилюля(c, '☕ Зона отдыха', x + w / 2 + 30, y + 4, '#f4e4c4', 'rgba(42,26,16,.95)', 11.5);
  }
  // мебель одного ряда: целиком рисуется до сидящих, передняя часть (сиденье и низ подлокотников) — после, закрывает ноги
  function диванСпинка(c, ряд) {
    for (const м of мебельРяда(ряд)) {
      const s = СПР[м.имя];
      if (s) c.drawImage(s.img, м.x, м.y, м.w, м.h);
      else { c.fillStyle = '#2f6b5e'; c.beginPath(); c.roundRect(м.x, м.y, м.w, м.h, 7); c.fill(); }
    }
  }
  function диванСиденье(c, ряд) {
    for (const м of мебельРяда(ряд)) {
      const s = СПР[м.имя], f = м.перед;
      if (s) c.drawImage(s.img, 0, s.h * f, s.w, s.h * (1 - f), м.x, м.y + м.h * f, м.w, м.h * (1 - f));
      else { c.fillStyle = '#3a7d6e'; c.beginPath(); c.roundRect(м.x, м.y + м.h * f, м.w, м.h * (1 - f), 5); c.fill(); }
    }
  }
  // сидящий: голова и плечи из его же спрайта за столом (монитор справа отрезаем)
  function сидящий(c, s, м, тон) {
    const k = МАСШ_ОТДЫХ, cw = s.w * .5 * k, ch = s.h * .58 * k;
    const sx = s.w * .14, x = м.x - cw / 2, y = м.y - 18 - ch;
    c.save(); c.beginPath(); c.rect(x, y, cw, ch); c.clip();
    c.drawImage(s.img, sx, 0, s.w * .5, s.h * .58, x, y, cw, ch);
    c.restore();
    // кружка в руке, полоска цвета цеха на подушке
    if ((м.x / 23 | 0) % 2) { c.fillStyle = '#e9dcc0'; c.fillRect(м.x + 5, м.y - 30, 5, 6); c.fillStyle = '#7a4a2a'; c.fillRect(м.x + 5, м.y - 30, 5, 1.5); c.strokeStyle = '#e9dcc0'; c.lineWidth = 1; c.strokeRect(м.x + 10, м.y - 28.5, 2, 2.5); }
  }
  // полоска цвета цеха на передней подушке — поверх сиденья
  function полоскаЦеха(c, м, тон) { c.fillStyle = тон; c.fillRect(м.x - 9, м.y - 15, 18, 2); }
  // пузырь речи: тёплый, с хвостиком вниз. занято — список уже нарисованных рамок: при наезде пузырь поднимается
  // выше и тянет к своему агенту тонкую линию
  function пузырь(c, строки, x, y, тон, прозр = 1, занято = null) {
    c.save(); c.globalAlpha = прозр;
    const w = Math.max(...строки.map((s, i) => { c.font = (i ? '500 ' : '800 ') + '11px -apple-system,BlinkMacSystemFont,sans-serif'; return c.measureText(s).width; })) + 18;
    const h = 8 + строки.length * 14;
    const bx = Math.max(8, Math.min(W - 8 - w, x - w / 2));
    let by = Math.max(6, y - h - 9);
    if (занято) {
      const мешает = () => занято.find(р => bx < р.x + р.w + 4 && bx + w + 4 > р.x && by < р.y + р.h + 4 && by + h + 4 > р.y);
      for (let р = мешает(), n = 0; р && n < 4; р = мешает(), n++) by = р.y - h - 6;
      занято.push({ x: bx, y: by, w, h });
    }
    const поднят = by < y - h - 12;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.roundRect(bx + 2, by + 3, w, h, 8); c.fill();
    if (поднят) { c.strokeStyle = тон; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, by + h); c.lineTo(x, y); c.stroke(); }
    c.fillStyle = '#fbf1dc'; c.strokeStyle = тон; c.lineWidth = 1.6;
    c.beginPath(); c.roundRect(bx, by, w, h, 8); c.fill(); c.stroke();
    if (!поднят) {
      c.beginPath(); c.moveTo(x - 6, by + h - .5); c.lineTo(x, by + h + 8); c.lineTo(x + 6, by + h - .5); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x - 6, by + h); c.lineTo(x, by + h + 8); c.lineTo(x + 6, by + h); c.stroke();
    }
    строки.forEach((s, i) => текст(c, s, bx + 9, by + 11 + i * 14, 11, i ? '#5a3f2a' : '#2a1a10', i ? 500 : 800));
    c.restore();
  }
  function табличкаРоли(c, n, имя, яркий, затемн) {
    c.fillStyle = '#2a1a10'; c.fillRect(n.x - 2, n.y - 2, n.w + 4, n.h + 4);
    c.fillStyle = '#f4e4c4'; c.fillRect(n.x, n.y, n.w, n.h);
    c.strokeStyle = '#2a1a10'; c.lineWidth = 1.6; c.beginPath(); c.arc(n.x + 13, n.y + n.h / 2, 5.5, 0, 7); c.stroke();
    текст(c, имя, n.x + 23, n.y + n.h / 2 + .5, 11.5, '#2a1a10', 800);
    if (затемн && !яркий) { c.fillStyle = 'rgba(8,12,22,.5)'; c.fillRect(n.x - 2, n.y - 2, n.w + 4, n.h + 4); }
  }
  function значок(c, з, x, y, размер, тон) {
    if (!з) return;
    const s = размер / з.рамка[2];
    c.save(); c.translate(x - размер / 2, y - размер / 2); c.scale(s, s); c.fillStyle = тон; c.fill(з.путь); c.restore();
  }
  function короткоеИмя(имя) { return имя.replace(', 2-я учётка', ' 2').replace('-прораб', ''); }

  // ---------- сам вид ----------
  const вид = {
    id: 'офис', имя: 'ОфИИс',

    создать(корень, Ф, api) {
      this.Ф = Ф; this.api = api; this.корень = корень;
      const стиль = document.createElement('style');
      стиль.textContent = `.офис-холст{position:absolute;inset:0;width:100%;height:100%;display:block}
        .офис-подсказка{position:absolute;pointer-events:none;padding:5px 10px;border-radius:8px;background:rgba(12,18,30,.94);
        border:1px solid #566c8c;color:#f0f4fd;font:600 12px/1.3 -apple-system,sans-serif;white-space:nowrap;transform:translate(-50%,-130%)}`;
      корень.appendChild(стиль);
      this.холст = document.createElement('canvas'); this.холст.className = 'офис-холст'; корень.appendChild(this.холст);
      this.подсказка = document.createElement('div'); this.подсказка.className = 'офис-подсказка'; this.подсказка.hidden = true; корень.appendChild(this.подсказка);
      this.к = this.холст.getContext('2d');
      this.фон = document.createElement('canvas');

      this.мир = разложить(Ф);
      this.провода = провода(Ф, this.мир);
      this.значки = Object.fromEntries(Object.entries(Ф.значки).map(([к, [box, path]]) => [к, { рамка: box.split(/\s+/).map(Number), путь: new Path2D(path) }]));
      this.имя = id => (Ф.п.узлы[id] && Ф.п.узлы[id].имя) || id;

      // соседи узла: связи из данных + питание (агент ↔ его учётка Claude)
      this.соседи = new Map();
      const связать = (а, б) => { if (!this.мир.узлы.has(а) || !this.мир.узлы.has(б)) return; for (const [p, q] of [[а, б], [б, а]]) { if (!this.соседи.has(p)) this.соседи.set(p, new Set()); this.соседи.get(p).add(q); } };
      for (const св of Ф.д.связи) связать(св.от, св.к);
      for (const [агент, ии] of Object.entries(Ф.питание)) if (ии) связать(агент, ии);
      // для обзора — настоящие связи, по которым ходят курьеры
      this.связиОбзора = Ф.д.связи.filter(св => this.мир.узлы.has(св.от) && this.мир.узлы.has(св.к) && св.от !== св.к);

      // спрайты: грузим из data:URI, неподвижный слой строим, когда все готовы
      this.спрайты = {}; СПР = this.спрайты;
      const С = window.СПРАЙТЫ_ОФИСА || {};
      this.готово = Promise.all(Object.entries(С).map(([имя, s]) => new Promise(ок => {
        const img = new Image(); img.onload = () => { this.спрайты[имя] = { img, w: s.w, h: s.h }; ок(); }; img.onerror = ок; img.src = s.src;
      }))).then(() => { this.спритыГотовы = true; this.перестроить(); });

      this.с = { сц: -1, шаг: 0, текущий: null, выбран: null, маршрут: null };
      this.акценты = null; this.ширина = 1200; this.высота = 560; this.рис = null; this.наведён = null;
      this.курьеры = []; this.пора = 0;
      // зона отдыха: кто из ждущих сейчас за столом, кто идёт (туда или обратно), кто болтает
      this.наМесте = new Set(); this.ходоки = []; this.реплика = null; this.пузыриОбзора = []; this.сменаПузырей = 0;

      // щелчок и наведение — по рамкам узлов (верхний выигрывает)
      const найти = ев => {
        const r = this.холст.getBoundingClientRect(), т = this.вМир(ев.clientX - r.left, ев.clientY - r.top);
        let нашёл = null;
        for (const n of this.мир.узлы.values()) if (т.x >= n.x && т.x <= n.x + n.w && т.y >= n.y && т.y <= n.y + n.h) нашёл = n;
        // сидящие на диванах — тоже щёлкаются (тот, кто сейчас в зоне отдыха)
        for (const [id, м] of this.мир.места) if (this.наДиване(id) && Math.abs(т.x - м.x) < 11.5 && т.y > м.y - 56 && т.y < м.y) нашёл = this.мир.узлы.get(id);
        return нашёл;
      };
      // телефон: офис вписан по высоте и листается пальцем вбок (вертикальный жест остаётся прокрутке страницы)
      let тащ = null, сдвинул = false;
      this.холст.style.touchAction = 'pan-y';
      this.холст.addEventListener('pointerdown', ев => { if (this.узко) { тащ = { x: ев.clientX, сx: this.сдвиг.x }; сдвинул = false; } });
      addEventListener('pointermove', ев => {
        if (!тащ) return;
        const dx = ев.clientX - тащ.x;
        if (!сдвинул && Math.abs(dx) < 6) return;
        сдвинул = true;
        this.центрX = (this.ширина / 2 - this.зажать(тащ.сx + dx)) / this.масштаб;
        this.сдвиг.x = this.зажать(тащ.сx + dx); this.перестроить(); if (!this.идёт) this.кадр(performance.now());
      });
      for (const имя of ['pointerup', 'pointercancel']) addEventListener(имя, () => { тащ = null; });
      this.холст.addEventListener('click', ев => { if (сдвинул) { сдвинул = false; return; } api.выбрать(найти(ев)?.id || null); });
      this.холст.addEventListener('mousemove', ев => {
        const n = найти(ев), id = n ? n.id : null;
        this.холст.style.cursor = n ? 'pointer' : 'default';
        if (id !== this.наведён) { this.наведён = id; if (!this.идёт) this.кадр(performance.now()); }
        if (n) { const r = this.холст.getBoundingClientRect(); this.подсказка.hidden = false; this.подсказка.textContent = this.имя(id); this.подсказка.style.left = (ев.clientX - r.left) + 'px'; this.подсказка.style.top = (ев.clientY - r.top) + 'px'; }
        else this.подсказка.hidden = true;
      });
      this.холст.addEventListener('mouseleave', () => { this.наведён = null; this.подсказка.hidden = true; });
    },

    вписать(w, h) {
      this.ширина = w; this.высота = h;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.dpr = dpr;
      for (const х of [this.холст, this.фон]) { х.width = Math.round(w * dpr); х.height = Math.round(h * dpr); }
      // на узком экране (телефон) — по высоте: офис крупнее, листается вбок и сам подъезжает к шагу сценария
      this.узко = w < 640;
      const поле = 14, k = this.узко ? Math.min(1, (h - 2 * поле) / H) : Math.min((w - 2 * поле) / W, (h - 2 * поле) / H);
      this.масштаб = k; this.сдвиг = { x: (w - W * k) / 2, y: (h - H * k) / 2 };
      if (this.узко) this.сдвиг.x = this.зажать(w / 2 - (this.центрX ?? W / 2) * k);
      this.перестроить();
    },
    // сдвиг по горизонтали в пределах офиса (если офис уже экрана — по центру)
    зажать(x) {
      const ш = W * this.масштаб, поле = 14;
      return ш <= this.ширина ? (this.ширина - ш) / 2 : Math.min(поле, Math.max(this.ширина - ш - поле, x));
    },
    навестиX(x) {
      if (!this.узко) return;
      this.центрX = x; this.сдвиг.x = this.зажать(this.ширина / 2 - x * this.масштаб); this.перестроить();
    },
    вМир(x, y) { return { x: (x - this.сдвиг.x) / this.масштаб, y: (y - this.сдвиг.y) / this.масштаб }; },
    вМировые(c) { c.setTransform(this.dpr * this.масштаб, 0, 0, this.dpr * this.масштаб, this.dpr * this.сдвиг.x, this.dpr * this.сдвиг.y); },

    // неподвижный слой: перерисовывается только при вписать / смене подсветки
    перестроить() {
      if (!this.масштаб) return;
      const c = this.фон.getContext('2d'), Ф = this.Ф, ак = this.акценты;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.фон.width, this.фон.height);
      this.вМировые(c); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      const яркий = id => !ак || ак.has(id);

      // общий пол здания и коридоры с ковровой дорожкой
      пол(c, 0, 0, W, H, '#4a3122', '#3f291c', 14);
      for (const кx of [КОР_Л, КОР_П]) {
        c.fillStyle = '#1f5a4a'; c.fillRect(кx - 13, M, 26, H - 2 * M);
        c.fillStyle = '#c9a54a'; c.fillRect(кx - 13, M, 2, H - 2 * M); c.fillRect(кx + 11, M, 2, H - 2 * M);
      }
      c.fillStyle = '#1f5a4a'; c.fillRect(КОР_Л, ХОЛЛ_ВЕРХ - 11, КОР_П - КОР_Л, 22); c.fillRect(КОР_Л, ХОЛЛ_НИЗ - 11, КОР_П - КОР_Л, 22);
      c.fillStyle = '#c9a54a'; for (const hy of [ХОЛЛ_ВЕРХ, ХОЛЛ_НИЗ]) { c.fillRect(КОР_Л, hy - 11, КОР_П - КОР_Л, 2); c.fillRect(КОР_Л, hy + 9, КОР_П - КОР_Л, 2); }
      рамка(c, 0, 0, W, H, '#24150b', 6);

      // вывеска «ОфИИс» в верхнем холле
      const вх = W / 2;
      c.fillStyle = '#2a1a10'; c.fillRect(вх - 92, 24, 184, 50);
      c.fillStyle = '#f4e4c4'; c.fillRect(вх - 88, 28, 176, 42);
      рамка(c, вх - 84, 32, 168, 34, '#c9a54a', 2);
      текст(c, 'ОфИИс', вх, 50, 27, '#3a2414', 900, 'center');
      лампа(c, вх - 130, 46); лампа(c, вх + 130, 46);

      // провода — до мебели, чтобы лежали на полу и не шли поверх лиц
      for (const п of this.провода) {
        const ярко = !ак || ак.has(п.ии) || п.комн.кв.агенты.some(id => ак.has(id));
        c.lineJoin = 'round';
        c.strokeStyle = 'rgba(10,8,6,.55)'; c.lineWidth = 3.2; c.beginPath(); п.т.forEach((т, i) => i ? c.lineTo(т.x, т.y) : c.moveTo(т.x, т.y)); c.stroke();
        c.strokeStyle = п.цвет; c.globalAlpha = ярко ? .85 : .2; c.lineWidth = 1.6; c.stroke(); c.globalAlpha = 1;
      }

      for (const комн of this.мир.комнаты) комната(c, комн, ак && !комн.кв.агенты.some(id => ак.has(id)));
      стеклоИИ(c);
      переговорная(c, this.спрайты['переговорная'], ак && !Ф.д.люди.some(ч => ак.has(ч.id)));

      // нижний холл — зона отдыха; растения у вывески наверху
      const раст = this.спрайты['растение'];
      отдыхФон(c, раст);
      if (раст) for (const [px, py] of [[ЦЕНТР.x + 18, 92], [ЦЕНТР.x + ЦЕНТР.w - 18, 92]]) c.drawImage(раст.img, px - раст.w * .26, py - раст.h * .52, раст.w * .52, раст.h * .52);

      // столы
      const цветИИ = id => { const ии = Ф.питание[id]; const н = ии && Ф.д.нейронки.find(x => x.id === ии); return н ? н.цвет : null; };
      for (const n of this.мир.узлы.values()) {
        if (n.вид === 'агент') { const s = this.спрайты[n.спрайт]; if (s) стол(c, n, s, цветИИ(n.id), яркий(n.id), !!ак, this.мир.места.has(n.id) && !this.наМесте.has(n.id)); }
      }
      // стойки нейросетей: значок и короткое имя над каждой
      for (const н of Ф.д.нейронки) {
        const n = this.мир.узлы.get(н.id), s = this.спрайты[n.спрайт];
        c.globalAlpha = яркий(н.id) ? 1 : .35;
        if (s) c.drawImage(s.img, n.x, n.y, n.w, n.h);
        значок(c, this.значки[Ф.п.ЗНАЧОК_ИИ[н.id]], n.x + n.w / 2 - 22, СТЕКЛО.y + 44, 13, н.id === 'gemini' ? '#9a8cff' : н.цвет);
        текст(c, короткоеИмя(н.имя), n.x + n.w / 2 - 12, СТЕКЛО.y + 44.5, 11.5, н.цвет, 800);
        c.globalAlpha = 1;
      }
      for (const ч of Ф.д.люди) табличкаРоли(c, this.мир.узлы.get(ч.id), ч.имя, яркий(ч.id), !!ак);
      if (!this.идёт) this.кадр(performance.now());
    },

    // сидит ли агент на диване прямо сейчас (не за столом и не в пути)
    наДиване(id) { return this.мир.места.has(id) && !this.наМесте.has(id) && !this.ходоки.some(х => х.id === id); },

    // ждущие задачи, до которых дошёл сценарий, идут к своему столу; остальные возвращаются на диван
    позвать(с) {
      const нужны = new Set();
      if (с.сц >= 0 && с.маршрут) for (const шаг of с.маршрут.шаги.slice(0, с.шаг + 1)) for (const id of [шаг.от, шаг.к]) if (this.мир.места.has(id)) нужны.add(id);
      const сейчас = performance.now();
      const туда = id => this.наМесте.has(id) || this.ходоки.some(х => х.id === id && х.туда);
      for (const id of нужны) if (!туда(id)) {
        this.ходоки = this.ходоки.filter(х => х.id !== id);
        const т = путьКСтолу(this.мир, id); if (т) this.ходоки.push({ id, т, L: длина(т), старт: сейчас, туда: true });
      }
      let перестроить = false;
      for (const id of [...this.мир.места.keys()]) if (!нужны.has(id) && туда(id)) {
        if (this.наМесте.delete(id)) перестроить = true;
        this.ходоки = this.ходоки.filter(х => х.id !== id);
        const т = путьКСтолу(this.мир, id); if (т) this.ходоки.push({ id, т: т.slice().reverse(), L: длина(т), старт: сейчас, туда: false });
      }
      if (перестроить) this.перестроить();
    },

    показать(с) {
      this.с = с;
      this.позвать(с);
      const Ф = this.Ф, выбор = с.выбран && this.мир.узлы.has(с.выбран) ? с.выбран : null;
      const новые = выбор ? new Set([выбор, ...(this.соседи.get(выбор) || [])]) : с.сц < 0 ? null : Ф.п.участники(с.сц);
      const ключ = новые ? [...новые].sort().join(',') : '';
      if (ключ !== this.ключАкцентов) { this.ключАкцентов = ключ; this.акценты = новые; this.перестроить(); }

      // курьеры: в сценарии — один, по текущему шагу; в обзоре — трое по случайным настоящим связям
      this.следы = [];
      if (выбор) {
        this.курьеры = [];
        for (const id of this.соседи.get(выбор) || []) { const т = путь(this.мир, выбор, id); if (т) this.следы.push({ т, цвет: Ф.п.цветУзла(id), яркий: true }); }
      } else if (с.сц >= 0 && с.текущий) {
        for (const шаг of с.маршрут.шаги.slice(0, с.шаг)) { const т = путь(this.мир, шаг.от, шаг.к); if (т) this.следы.push({ т, цвет: Ф.п.цветИсп(шаг.исполнитель) }); }
        const т = путь(this.мир, с.текущий.от, с.текущий.к);
        this.курьеры = т ? [{ т, L: длина(т), старт: performance.now(), цвет: Ф.п.цветИсп(с.текущий.исполнитель), повтор: true }] : [];
      } else {
        this.курьеры = [];
        for (let i = 0; i < 3; i++) this.новыйКурьер(performance.now() + i * 900);
      }
      // телефон: подъехать к агенту или к паре текущего шага
      if (this.узко) {
        const кто = выбор ? [выбор] : с.сц >= 0 && с.текущий ? [с.текущий.от, с.текущий.к] : [];
        const xs = кто.map(id => this.мир.узлы.get(id)).filter(Boolean).map(n => n.x + n.w / 2);
        if (xs.length) this.навестиX((Math.min(...xs) + Math.max(...xs)) / 2);
      }
      if (!this.идёт) this.кадр(performance.now());
    },
    новыйКурьер(старт) {
      const св = this.связиОбзора[Math.floor(Math.random() * this.связиОбзора.length)];
      const т = св && путь(this.мир, св.от, св.к);
      if (т) this.курьеры.push({ т, L: длина(т), старт, цвет: this.Ф.п.цветУзла(св.от), от: св.от, к: св.к });
    },

    включить() { if (this.идёт) return; this.идёт = true; const шаг = t => { if (!this.идёт) return; this.кадр(t); this.рис = requestAnimationFrame(шаг); }; this.рис = requestAnimationFrame(шаг); },
    выключить() { this.идёт = false; if (this.рис) cancelAnimationFrame(this.рис); this.рис = null; },

    // один кадр: неподвижный слой + живое (курьеры, мигание стоек, «zZ», ореолы, подписи)
    кадр(t) {
      if (!this.масштаб) return;
      // не чаще ~30 кадров в секунду — M1 8 ГБ, плавности хватает
      if (this.идёт && t - this.пора < 30) return; this.пора = t;
      const c = this.к, Ф = this.Ф, с = this.с, ак = this.акценты;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.холст.width, this.холст.height);
      c.drawImage(this.фон, 0, 0);
      this.вМировые(c);
      if (!this.спритыГотовы) { текст(c, 'Загружаю офис…', W / 2, H / 2, 20, '#f4e4c4', 700, 'center'); return; }
      const сек = t / 1000;

      // экраны стоек мягко пульсируют цветом нейросети
      for (const н of Ф.д.нейронки) {
        const n = this.мир.узлы.get(н.id), яр = !ак || ак.has(н.id);
        const a = (яр ? .22 : .06) + (яр ? .16 : .04) * Math.sin(сек * 2.2 + n.x * .05);
        const г = c.createRadialGradient(n.x + n.w * .66, n.y + n.h * .32, 2, n.x + n.w * .66, n.y + n.h * .32, 30);
        г.addColorStop(0, н.цвет); г.addColorStop(1, н.цвет + '00');
        c.globalAlpha = Math.max(0, a); c.fillStyle = г; c.fillRect(n.x - 10, n.y - 14, n.w + 20, n.h * .8); c.globalAlpha = 1;
      }
      // пар над кофемашиной
      for (let i = 0; i < 3; i++) {
        const ф = (сек * .6 + i / 3) % 1;
        c.globalAlpha = .5 * Math.sin(ф * Math.PI); c.fillStyle = '#f4e4c4';
        c.beginPath(); c.arc(ОТДЫХ.x + 16 + Math.sin(ф * 6 + i) * 3, ОТДЫХ.y + 12 - ф * 22, 2.2 + ф * 2, 0, 7); c.fill();
      }
      c.globalAlpha = 1;

      // идущие к столу и обратно: дошёл к столу — садится за стол (перестраиваем стол), дошёл назад — садится на диван
      let перестроить = false;
      for (let i = this.ходоки.length - 1; i >= 0; i--) {
        const х = this.ходоки[i];
        if (!this.идёт || t - х.старт >= х.L / СКОРОСТЬ) {
          this.ходоки.splice(i, 1);
          if (х.туда) { this.наМесте.add(х.id); перестроить = true; }
        }
      }
      if (перестроить) { this.перестроить(); return; }

      // диваны и сидящие (сиденье рисуем после людей — оно закрывает ноги)
      // не участвующих в шаге приглушаем яркостью, а не прозрачностью: сквозь прозрачное лицо просвечивал диван
      const тень = id => { c.filter = !ак || ак.has(id) ? 'none' : 'brightness(.5)'; };
      for (const ряд of [0, 1]) {
        c.filter = ак ? 'brightness(.6)' : 'none'; диванСпинка(c, ряд);
        for (const [id, м] of this.мир.места) if (м.ряд === ряд && this.наДиване(id)) {
          const n = this.мир.узлы.get(id), s = this.спрайты[n.спрайт];
          if (s) { тень(id); сидящий(c, s, м, Ф.п.цветУзла(id)); }
        }
        c.filter = ак ? 'brightness(.6)' : 'none'; диванСиденье(c, ряд);
        for (const [id, м] of this.мир.места) if (м.ряд === ряд && this.наДиване(id)) { тень(id); полоскаЦеха(c, м, Ф.п.цветУзла(id)); }
        c.filter = 'none';
      }

      // следы пройденных шагов и связи выбранного — пунктиром по коридорам
      for (const сл of this.следы || []) {
        c.save(); c.setLineDash(сл.яркий ? [] : [5, 5]); c.lineJoin = 'round';
        c.strokeStyle = сл.цвет; c.globalAlpha = сл.яркий ? .8 : .6; c.lineWidth = сл.яркий ? 2.4 : 2;
        if (сл.яркий) { c.shadowColor = сл.цвет; c.shadowBlur = 8; }
        c.beginPath(); сл.т.forEach((т, i) => i ? c.lineTo(т.x, т.y) : c.moveTo(т.x, т.y)); c.stroke(); c.restore();
      }

      // ореолы и подписи: участники текущего шага, выбранный, наведённый
      const подписи = new Map();
      if (с.сц >= 0 && с.текущий && !с.выбран) for (const id of [с.текущий.от, с.текущий.к]) подписи.set(id, Ф.п.цветИсп(с.текущий.исполнитель));
      if (с.выбран && this.мир.узлы.has(с.выбран)) подписи.set(с.выбран, Ф.п.цветУзла(с.выбран));
      if (this.наведён) подписи.set(this.наведён, Ф.п.цветУзла(this.наведён));
      for (const [id, цвет] of подписи) {
        const n = this.мир.узлы.get(id); if (!n) continue;
        c.save(); c.shadowColor = цвет; c.shadowBlur = 16 + 6 * Math.sin(сек * 4); c.strokeStyle = цвет; c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(n.x - 3, n.y - 3, n.w + 6, n.h + 6, 8); c.stroke(); c.restore();
      }

      // курьеры с папкой
      const цикл = 2600, пауза = 700;
      for (let i = this.курьеры.length - 1; i >= 0; i--) {
        const к = this.курьеры[i];
        let прошло = t - к.старт; if (прошло < 0) continue;
        if (прошло > цикл + пауза) {
          if (к.повтор) { к.старт = t; прошло = 0; }
          else { this.курьеры.splice(i, 1); this.новыйКурьер(t + 300); continue; }
        }
        const d = Math.min(1, прошло / цикл) * к.L, т = точкаНа(к.т, d);
        if (т.dx) к.влево = т.dx < 0;
        const кадр = прошло >= цикл ? 0 : Math.floor(d / 13) % 4;
        const s = this.спрайты['курьер-' + (кадр + 1)];
        // пятно света под ногами цветом исполнителя
        const г = c.createRadialGradient(т.x, т.y, 1, т.x, т.y, 22); г.addColorStop(0, к.цвет + 'aa'); г.addColorStop(1, к.цвет + '00');
        c.fillStyle = г; c.beginPath(); c.ellipse(т.x, т.y - 2, 24, 9, 0, 0, 7); c.fill();
        if (s) {
          const w = s.w * МАСШ_КУРЬЕР, h = s.h * МАСШ_КУРЬЕР;
          c.save(); c.translate(т.x, т.y);
          if (к.влево) c.scale(-1, 1);
          c.drawImage(s.img, -w / 2, -h, w, h); c.restore();
        }
      }
      // идущие: тот же человечек, что и курьер, но без света под ногами
      for (const х of this.ходоки) {
        const d = Math.min(х.L, (t - х.старт) * СКОРОСТЬ), т = точкаНа(х.т, d);
        if (т.dx) х.влево = т.dx < 0;
        const s = this.спрайты['курьер-' + ((Math.floor(d / 13) % 4) + 1)];
        if (s) { const w = s.w * МАСШ_КУРЬЕР, h = s.h * МАСШ_КУРЬЕР; c.save(); c.translate(т.x, т.y); if (х.влево) c.scale(-1, 1); c.drawImage(s.img, -w / 2, -h, w, h); c.restore(); }
        пилюля(c, короткоеИмя(this.имя(х.id)), т.x, т.y - 82, Ф.п.цветУзла(х.id), 'rgba(42,26,16,.92)', 10.5);
      }

      // подписи и пузыри «что делает»: агенту — пузырь с делом, нейросети и людям — пилюля с именем
      const делает = id => { const с0 = Ф.д.сотрудники.find(x => x.id === id); return с0 ? кратко(с0.делает) : ''; };
      const место = id => { const n = this.мир.узлы.get(id); if (this.наДиване(id)) { const м = this.мир.места.get(id); return { x: м.x, y: м.y - 44 }; } return { x: n.x + n.w / 2, y: n.y - 2 }; };
      const занято = [];
      for (const [id, цвет] of подписи) {
        const n = this.мир.узлы.get(id); if (!n) continue;
        if (n.вид === 'агент') { const т = место(id); пузырь(c, [this.имя(id), делает(id)], т.x, т.y, цвет, 1, занято); }
        else пилюля(c, this.имя(id), n.x + n.w / 2, n.y - 10, цвет);
      }
      // в обзоре — по очереди два работающих агента рассказывают, чем заняты
      if (с.сц < 0 && !с.выбран) {
        if (t > this.сменаПузырей) {
          const раб = [...this.мир.узлы.values()].filter(n => n.вид === 'агент' && n.статус === 'в работе');
          this.пузыриОбзора = [0, 1].map(() => раб[Math.floor(Math.random() * раб.length)].id).filter((v, i, a) => a.indexOf(v) === i);
          this.сменаПузырей = t + 4200;
        }
        const прозр = Math.min(1, (this.сменаПузырей - t) / 500, (t - this.сменаПузырей + 4200) / 400);
        for (const id of this.пузыриОбзора) if (!подписи.has(id)) { const т = место(id); пузырь(c, [this.имя(id), делает(id)], т.x, т.y, Ф.п.цветУзла(id), Math.max(0, прозр), занято); }
      }
      // болтовня в зоне отдыха: раз в несколько секунд кто-то с дивана роняет фразу
      if (!this.реплика || t > this.реплика.до) {
        const сидят = [...this.мир.места.keys()].filter(id => this.наДиване(id));
        this.реплика = сидят.length ? { id: сидят[Math.floor(Math.random() * сидят.length)], текст: БОЛТОВНЯ[Math.floor(Math.random() * БОЛТОВНЯ.length)], от: t + 900, до: t + 4600 } : { до: t + 3000 };
      }
      if (this.реплика.id && t > this.реплика.от && this.наДиване(this.реплика.id) && !подписи.has(this.реплика.id)) {
        const м = this.мир.места.get(this.реплика.id), прозр = Math.min(1, (t - this.реплика.от) / 300, (this.реплика.до - t) / 400);
        пузырь(c, [this.реплика.текст], м.x, м.y - 44, '#c9824a', Math.max(0, прозр), занято);
      }

      // счётчик над офисом: работают — за столами, отдыхают — на диванах и по пути к ним
      const отдыхают = [...this.мир.места.keys()].filter(id => !this.наМесте.has(id) && !this.ходоки.some(х => х.id === id && х.туда)).length;
      const всего = [...this.мир.узлы.values()].filter(n => n.вид === 'агент' && n.статус !== 'не установлен').length;
      пилюля(c, `Работают: ${всего - отдыхают}  ·  Отдыхают: ${отдыхают}`, W / 2, 86, '#f4e4c4', 'rgba(42,26,16,.95)', 12);
    },
  };

  window.ВИДЫ.push(вид);
})();
