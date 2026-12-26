// Геометрия карты задана в плане. Высота откладывается вертикально после проекции.
(() => {
  'use strict';
  const Ш = 1440, В = 560, уклон = .38;
  const флаги = {Kaspi: '#f14635', 'WB-Ozon': '#8f3df5', общий: '#8193ab'};
  const шрифт = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const план = [
    // Центр на экране, полуоси участка, длина ряда и шаг сетки по двум улицам.
    [269, 192, 104, 111, 2, 60, 54],
    [608, 101, 115, 116, 4, 46, 38],
    [1014, 127, 124, 88, 4, 50, 48],
    [1146, 353, 135, 79, 4, 55, 53],
    [753, 447, 135, 103, 4, 55, 49],
    [309, 389, 141, 82, 4, 58, 53],
  ];
  const местаСтанций = [[632, 242], [779, 232], [566, 303], [845, 300], [706, 337]];
  const плюс = ([x,y], dx, dy) => [x+dx, y+dy];
  const между = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
  const изо = (x,y,u,v,z=0) => [x+u-v, y+(u+v)*уклон-z];
  const цвет = (hex, a) => hex + Math.round(255*Math.max(0,Math.min(1,a))).toString(16).padStart(2,'0');
  function контур(точки) {
    const p = new Path2D();
    точки.forEach(([x,y],i) => i ? p.lineTo(x,y) : p.moveTo(x,y));
    p.closePath();
    return p;
  }
  function грань(c, точки, тон, обводка, толщина=.7) {
    const p = контур(точки);
    c.fillStyle=тон; c.fill(p);
    if (обводка) { c.strokeStyle=обводка; c.lineWidth=толщина; c.stroke(p); }
  }
  function линия(c, точки, тон, толщина=1) {
    c.beginPath();
    точки.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.strokeStyle=тон; c.lineWidth=толщина; c.stroke();
  }
  function овал(c,x,y,rx,ry,тон) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=тон; c.fill();
  }
  function сияние(c,x,y,r,тон,сила) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,цвет(тон,сила)); g.addColorStop(.42,цвет(тон,сила*.45)); g.addColorStop(1,цвет(тон,0));
    c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  }
  function ромб(x,y,u,v,z=0) {
    return [[-u,-v],[u,-v],[u,v],[-u,v]].map(([a,b])=>изо(x,y,a,b,z));
  }
  function короб(c,x,y,u,v,h,верх,лево,право) {
    const низ=ромб(x,y,u,v), крыша=ромб(x,y,u,v,h);
    грань(c,[низ[3],низ[2],крыша[2],крыша[3]],лево);
    грань(c,[низ[2],низ[1],крыша[1],крыша[2]],право);
    грань(c,крыша,верх);
  }
  function восьмиугольник(x,y,u,v,срез=14) {
    return [[-u+срез,-v],[u-срез,-v],[u,-v+срез],[u,v-срез],[u-срез,v],[-u+срез,v],[-u,v-срез],[-u,-v+срез]].map(([a,b])=>изо(x,y,a,b));
  }
  function габарит(n) {
    const {x,y,u,v,h}=n;
    const низ=ромб(x,y,u,v), верх=ромб(x,y,u,v,h);
    const p=контур([верх[0],верх[1],низ[1],низ[2],низ[3],верх[3]]);
    if(n.тип==='кран') {
      const X=x+u+v-2, Y=y-h-17;
      p.rect(X-3,Y-8,6,y-Y+8); p.rect(X-30,Y-2,44,8);
    }
    if(n.тип==='ратуша') p.rect(x-11,y-h-17,22,21);
    if(n.тип==='башня') p.rect(x-2,y-h-14,4,14);
    if(n.тип==='дом') p.addPath(контур([изо(x,y,-u,0,h+8),изо(x,y,u,0,h+8),верх[2],верх[3]]));
    return p;
  }
  function дуга(c,a,b,изгиб,тон,толщина) {
    c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...изгиб,...b);
    c.strokeStyle=тон; c.lineWidth=толщина; c.stroke();
  }
  function наДуге(a,b,k,t) {
    const s=1-t;
    return [s*s*a[0]+2*s*t*k[0]+t*t*b[0],s*s*a[1]+2*s*t*k[1]+t*t*b[1]];
  }
  function траектория(a,b) {
    const от=[a.x,a.y-a.h*.78], к=[b.x,b.y-b.h*.78];
    const подъём=Math.min(129,25+Math.abs(a.x-b.x)*.17);
    return {от,к,изгиб:[(a.x+b.x)/2,Math.max(5,Math.min(от[1],к[1])-подъём)]};
  }
  function табличка(c,x,y,текст,тон,значок=null,крупно=false) {
    c.save();
    c.font=(крупно?'700 15px ':'600 12px ')+шрифт;
    const h=крупно?25:21, w=Math.ceil(c.measureText(текст).width)+(значок?35:22);
    x=Math.max(w/2+3,Math.min(Ш-w/2-3,x)); y=Math.max(h/2+2,y);
    const l=x-w/2, t=y-h/2;
    c.beginPath(); c.roundRect(l,t,w,h,крупно?5:6);
    c.fillStyle='#0b182a'; c.fill(); c.strokeStyle=цвет(тон,.65); c.lineWidth=.9; c.stroke();
    if (значок) {
      const [vx,vy,vw,vh]=значок.рамка;
      c.save(); c.translate(l+7,t+(h-14)/2); c.scale(14/vw,14/vh); c.translate(-vx,-vy);
      c.fillStyle=тон; c.fill(значок.путь); c.restore();
    } else {
      c.fillStyle=тон; c.fillRect(l+7,t+6,2,h-12);
    }
    c.fillStyle=крупно?тон:'#edf3ff'; c.textBaseline='middle'; c.textAlign='left';
    c.fillText(текст,l+(значок?26:14),y+.5);
    c.restore();
    return [l,t,w,h];
  }

  function карта(Ф) {
    const узлы=[], районы=[], поId=new Map(), сети=[], соседи=new Map();
    function поставить(id,x,y,u,v,h,тип,доп={}) {
      const данные=Ф.п.узлы[id];
      const n={...данные,x,y,u,v,h,тип,тон:Ф.п.цветУзла(id),номер:узлы.length,...доп};
      n.силуэт=габарит(n); узлы.push(n); поId.set(id,n); соседи.set(id,new Set()); return n;
    }
    Ф.кварталы.forEach((к,i)=>{
      const [x,y,u,v,длина,шагU,шагV]=план[i];
      const район={...к,x,y,u,v,край:восьмиугольник(x,y,u,v),дома:[],ряды:[]};
      к.подгруппы.forEach(г=>{
        for(let j=0;j<г.агенты.length;j+=длина) район.ряды.push(г.агенты.slice(j,j+длина));
      });
      район.ряды.forEach((ряд,r)=>ряд.forEach((id,j)=>{
        const a=Ф.п.узлы[id], этажи=1+Math.round(11*Math.log(Math.max(2,a.дел||2)/2)/Math.log(288/2));
        const склад=a.модель==='без ИИ', башня=a.модель==='Opus 5.5', дом=a.модель==='Haiku 5.5', стройка=a.модель==='—';
        const тип=склад?'склад':башня?'башня':дом?'дом':стройка?'кран':'офис';
        const h=стройка?27:6+этажи*3.75;
        const aU=(j-(ряд.length-1)/2)*шагU, aV=(r-(район.ряды.length-1)/2)*шагV;
        const u=склад?15+этажи*.38:дом?10:башня?11:10.5+(j+r)%3*1.4;
        const v=склад?11:дом?9:башня?10.8:12-(j+r)%3;
        const n=поставить(id,...изо(x,y,aU,aV),u,v,h,тип,{aU,aV,этажи,район,питание:Ф.питание[id]});
        район.дома.push(n);
      }));
      районы.push(район);
    });
    Ф.д.нейронки.forEach((н,i)=>поставить(н.id,...местаСтанций[i],18,18,47,'станция'));
    Ф.д.люди.forEach((л,i)=>поставить(л.id,...(i?[1068,256,12,11,20]:[1020,243,22,17,40]),i?'управа':'ратуша'));
    function связать(a,b) { соседи.get(a).add(b); соседи.get(b).add(a); }
    for(const l of Ф.д.связи) связать(l.от,l.к);
    for(const [id,исток] of Object.entries(Ф.питание)) if(исток) связать(исток,id);
    for(const р of районы) {
      for(const н of Ф.д.нейронки) {
        const адресаты=р.дома.filter(n=>Ф.питание[n.id]===н.id ||
          (['codex','codex2','gemini'].includes(н.id) && соседи.get(н.id).has(n.id)));
        if(адресаты.length) сети.push({станция:поId.get(н.id),район:р,адресаты});
      }
    }
    узлы.sort((a,b)=>a.y-b.y || a.x-b.x);
    return {узлы,поId,районы,сети,соседи};
  }

  const площадьГорода={x:708,y:272,край:[[472,247],[611,190],[758,159],[898,213],[950,252],[950,283],[762,370],[649,375],[483,310]]};
  // Остров Руководства — вплотную к площади нейросетей, в проливе между Карточкой и Отзывами (правка 24.12: руководство рядом с ИИ)
  const сквер={x:1030,y:248,u:40,v:30,край:восьмиугольник(1030,248,40,30,10)};
  function улица(край) {
    let длина=0;
    const отрезки=край.map((a,i)=>{
      const b=край[(i+1)%край.length], шаг=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const от=длина; длина+=шаг; return {a,b,от,шаг};
    });
    return {отрезки,длина};
  }
  function периметр(дорога,доля) {
    const пройдено=дорога.длина*доля;
    const s=дорога.отрезки.find(s=>пройдено<=s.от+s.шаг)||дорога.отрезки[0];
    return между(s.a,s.b,(пройдено-s.от)/s.шаг);
  }
  function благоустройство(мир) {
    const предметы=[], машины=[];
    for(const [i,р] of [...мир.районы,сквер].entries()) {
      const {x,y,u,v}=р;
      const дорожка=улица(восьмиугольник(x,y,u-11,v-11,13));
      for(let j=0;j<12;j++) {
        const [X,Y]=периметр(дорожка,(j+.4)/12);
        предметы.push({тип:'фонарь',x:X,y:Y,h:8});
      }
      const кандидаты=[];
      for(let a=-u+31;a<=u-30;a+=18) for(let b=-v+30;b<=v-30;b+=18) {
        if(Math.abs(a)>u-53 || Math.abs(b)>v-49 || i===0 || i===6 || i===3)
          кандидаты.push(изо(x,y,a,b));
      }
      const дома=р.дома||мир.узлы.filter(n=>n.вид==='человек');
      for(const [j,[X,Y]] of кандидаты.entries()) {
        const seed=i*937+j*3;
        if(шум(seed)>.57 || дома.some(n=>Math.abs(X-n.x)/(n.u+n.v+7)+Math.abs(Y-n.y)/((n.u+n.v)*уклон+5)<1.45)) continue;
        предметы.push({тип:'дерево',x:X,y:Y,h:9+шум(seed+1)*13,семя:seed});
      }
      if(р.дома) {
        const работают=р.дома.filter(n=>n.статус==='в работе');
        for(let j=0;j<Math.ceil(работают.length/3);j++)
          машины.push({дорога:дорожка,n:работают[Math.floor(j*работают.length/Math.ceil(работают.length/3))],фаза:шум(i*59+j),темп:17000+шум(47+i+j)*15000});
      }
    }
    return {предметы,машины};
  }
  function дерево(c,d) {
    const {x,y,h,семя}=d, узкое=шум(семя+19)<.31;
    овал(c,x+2,y+1,h*.34,h*.10,'#0d222c9e');
    линия(c,[[x,y],[x-.3,y-h*.64]],'#6e6a54',1.7);
    const оттенок=шум(семя+2);
    if(узкое) {
      грань(c,[[x,y-h],[x+h*.21,y-h*.3],[x,y-h*.18],[x-h*.21,y-h*.3]],'#234a42');
      грань(c,[[x,y-h],[x-1,y-h*.22],[x-h*.21,y-h*.30],[x-h*.14,y-h*.58]],'#486847');
      return;
    }
    const крона=(dx,dy,r,тон)=>{
      const точки=[];
      for(let j=0;j<9;j++) {
        const a=j*Math.PI*2/9, радиус=r*(.83+.17*шум(семя+j));
        точки.push([x+dx+Math.cos(a)*радиус,y+dy+Math.sin(a)*радиус*1.11]);
      }
      грань(c,точки,тон);
    };
    крона(0,-h*.51,h*.4,'#193e3b');
    крона(-h*.14,-h*.63,h*.32,оттенок>.45?'#416346':'#365c45');
    крона(h*.16,-h*.57,h*.25,оттенок>.45?'#35583f':'#2c5143');
    крона(-h*.11,-h*.77,h*.19,оттенок>.45?'#617747':'#456b48');
  }
  function фонарь(c,d) {
    const {x,y,h}=d;
    овал(c,x,y,2.2,1,'#15263a');
    линия(c,[[x,y],[x,y-h],[x+1.6,y-h-.2]],'#879295',1);
    сияние(c,x+1.5,y-h,8,'#ffa348',.65);
    овал(c,x+1.5,y-h,1.1,1.25,'#ffe4a5');
  }
  function вода(c,границы) {
    const [x,y,w,h]=границы;
    c.fillStyle=градиент(c,0,y,0,y+h,['#07162d','#0c2341','#0c3052','#071d36']);
    c.fillRect(x,y,w,h);
    for(let i=0;i<Math.min(6400,Math.round(w*h/290));i++) {
      const X=x+шум(i*4)*w, Y=y+шум(i*4+1)*h, len=1+шум(i*4+2)*10;
      const свет=шум(i*4+3);
      линия(c,[[X,Y],[X+len*.5,Y-.35],[X+len,Y]],свет>.68?'#79aedc36':'#5b92ba1b',свет>.8?.8:.6);
    }
    const горизонт=Math.min(14,y+h*.075);
    c.fillStyle=градиент(c,0,y,0,горизонт,['#071327','#14263b']);
    c.fillRect(x,y,w,горизонт-y);
    for(let j=0;j<24;j++) {
      const X=x+шум(j+34)*w, Y=y+шум(j+71)*(горизонт-y)*.65;
      овал(c,X,Y,.4,.4,'#b5c9ea77');
    }
    const даль=[[x,горизонт]];
    for(let j=0;j<=64;j++) даль.push([x+w*j/64,горизонт-2-4*шум(j+520)-2*Math.cos(j*.64)]);
    грань(c,[...даль,[x+w,горизонт]],'#0c1a2b');
    // Дальние берега обрамляют акваторию и задают её масштаб.
    for(const [X,Y,направление] of [[-10,72,1],[Ш+12,49,-1]]) {
      const берега=[];
      for(let j=0;j<24;j++) берега.push([X+направление*j*9,Y-j*2.5+Math.sin(j*.54)*6]);
      грань(c,[[X-20*направление,y-20],[X+направление*231,y-20],...берега.slice().reverse()], '#102c37');
      линия(c,берега,'#386175',1.5);
      for(let j=берега.length-1;j>=0;j--) {
        const [a,b]=берега[j]; дерево(c,{x:a,y:b-3,h:9+шум(j+14)*16,семя:j*7+12});
      }
    }
  }
  function берег(c,р) {
    const край=р.край;
    for(let i=0;i<край.length;i++) {
      const a=край[i],b=край[(i+1)%край.length];
      if(b[0]>=a[0]) continue;
      // Полоски отражения распадаются на ряби ниже каменного причала.
      const длина=Math.hypot(b[0]-a[0],b[1]-a[1]), число=Math.ceil(длина/24);
      for(let j=0;j<число;j++) {
        const p=между(a,b,(j+.45)/число);
        const фонарь=j%3===0;
        for(let k=0;k<(фонарь?14:7);k++) {
          const seed=Math.floor(p[0])+k*13;
          const Y=p[1]+8+k*1.8, X=p[0]+шум(seed)*4-2, w=2+шум(seed+2)*5;
          линия(c,[[X-w,Y],[X+w,Y-.2]],цвет(фонарь?'#ffb960':'#7fb1cc',(фонарь?.52-k*.031:.24-k*.025)*(.4+.6*шум(seed+4))),1);
        }
      }
    }
    грань(c,край.map(p=>плюс(p,0,8)),'#24374c','#48627a');
    for(let i=0;i<край.length;i++) {
      const a=край[i],b=край[(i+1)%край.length];
      if(b[0]>=a[0]) continue;
      грань(c,[a,b,плюс(b,0,7),плюс(a,0,7)],b[1]>a[1]?'#42516a':'#354760');
      const число=Math.ceil(Math.abs(b[0]-a[0])/12);
      for(let j=0;j<число;j++) {
        const p=между(a,b,j/число); линия(c,[плюс(p,0,1),плюс(p,0,6)],'#1e32465e',.8);
      }
      линия(c,[плюс(a,0,6),плюс(b,0,6)],'#8697a046',.65);
    }
  }
  function квартал(c,р) {
    const {x,y,u,v}=р;
    грань(c,р.край,'#6c7987','#93a2ab',.85);
    грань(c,восьмиугольник(x,y,u-3,v-3),'#263345');
    const полоса=восьмиугольник(x,y,u-11,v-11);
    c.save(); c.setLineDash([6,9]); линия(c,[...полоса,полоса[0]],'#a1b1ba68',.7); c.restore();
    грань(c,восьмиугольник(x,y,u-20,v-20,10),'#858d91');
    const газон=восьмиугольник(x,y,u-23,v-23,9);
    грань(c,газон,градиент(c,x-u,y-v*.3,x+u,y+v*.3,['#365448','#304d46','#263e3e']));
    c.save(); c.clip(контур(газон));
    for(let j=0;j<300;j++) {
      const p=изо(x,y,(шум(j*3)-.5)*2*u,(шум(j*3+1)-.5)*2*v);
      линия(c,[p,плюс(p,2.4,-.7)],'#99a87f25',.6);
    }
    const ряды=р.ряды||[];
    for(let i=1;i<ряды.length;i++) {
      const верх=р.дома.find(n=>n.id===ряды[i-1][0]), низ=р.дома.find(n=>n.id===ряды[i][0]);
      const vРяда=(верх.aV+низ.aV)/2;
      const путь=[изо(x,y,-u,vРяда),изо(x,y,u,vРяда)];
      линия(c,путь,'#7d898a',5.2); линия(c,путь,'#3f4a56',3.8);
    }
    for(const n of р.дома||[]) {
      грань(c,ромб(n.x,n.y,n.u+5.3,n.v+5.3),'#68777d','#88938f',.55);
      линия(c,[изо(n.x,n.y,n.u+4,n.v+1),изо(n.x,n.y,n.u+10,n.v+1)],'#83908a',2.6);
    }
    c.restore();
  }
  function площадь(c) {
    const {край,x,y}=площадьГорода;
    грань(c,край,'#75859a','#a3aebc');
    const плитка=край.map(p=>между(p,[x,y],.03));
    грань(c,плитка,градиент(c,x-20,y-100,x+30,y+105,['#3a4a62','#535369','#3d4a61']));
    c.save(); c.clip(контур(плитка));
    for(let i=-100;i<1400;i+=19) {
      линия(c,[[i,145],[i+660,396]],'#202d402e',.85);
      линия(c,[[i+660,145],[i,396]],'#29334749',.85);
      линия(c,[[i+661,145],[i+1,396]],'#e3e8ee11',.55);
    }
    c.restore();
  }
  function точкаБерега(от,к) {
    const dx=к.x-от.x,dy=к.y-от.y;
    for(let i=0;i<от.край.length;i++) {
      const a=от.край[i],b=от.край[(i+1)%от.край.length];
      const sx=b[0]-a[0],sy=b[1]-a[1],det=dx*sy-dy*sx;
      if(Math.abs(det)<.001) continue;
      const ax=a[0]-от.x,ay=a[1]-от.y,t=(ax*sy-ay*sx)/det,s=(ax*dy-ay*dx)/det;
      if(t>0 && s>=0 && s<=1) return [от.x+dx*t,от.y+dy*t];
    }
    return [от.x,от.y];
  }
  function мост(c,от,к) {
    let a=точкаБерега(от,к), b=точкаБерега(к,от);
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<6) return;
    const угол=Math.atan2((b[1]-a[1])/уклон,b[0]-a[0]);
    const dx=-Math.sin(угол)*6.6,dy=Math.cos(угол)*6.6*уклон;
    const край=[плюс(a,dx,dy),плюс(b,dx,dy),плюс(b,-dx,-dy),плюс(a,-dx,-dy)];
    const пролёты=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/28));
    for(let j=1;j<пролёты;j++) {
      const [x,y]=между(a,b,j/пролёты); короб(c,x,y+11,3,3,10,'#81909f','#596a7a','#334b5d');
      линия(c,[[x-4,y+13],[x+5,y+13]],'#7192a633',1.4);
    }
    грань(c,край.map(p=>плюс(p,0,3.5)),'#455a6e');
    грань(c,край,'#344153','#a7acac',1.4);
    c.save(); c.setLineDash([5.5,7.5]); линия(c,[a,b],'#c6c9bf88',.8); c.restore();
    for(const сторона of [-1,1]) {
      const n=плюс(a,dx*сторона,dy*сторона),m=плюс(b,dx*сторона,dy*сторона);
      for(let j=0;j<=пролёты*2;j++) {
        const p=между(n,m,j/(пролёты*2)); линия(c,[p,плюс(p,0,-3.6)],'#9dacae',.85);
      }
      линия(c,[плюс(n,0,-3.6),плюс(m,0,-3.6)],'#acb6b7',.85);
    }
  }

  // Несколько потребителей пользуются одним пролётом. Список домов на нём
  // сохраняется, чтобы при выборе подсветить путь до конкретного ввода.
  function электросеть(мир) {
    const кольцо=[[485,267],[530,229],[623,191],[751,169],[851,207],[927,245],
      [937,278],[840,325],[750,363],[654,365],[554,326],[493,302]];
    const входы={прораб:2,клод2:4,codex:0,codex2:6,gemini:8}, выходы=[1,2,4,6,8,10];
    const отступ={прораб:-3,клод2:-1.4,codex:0,codex2:1.5,gemini:3};
    const опоры=new Map(), пролёты=new Map(), сигналы=[];
    const ключ=p=>p.map(x=>x.toFixed(1)).join(',');
    function опора(p,сдвиг,h=12) {
      const k=ключ(p);
      if(!опоры.has(k)) опоры.set(k,{p,h});
      return плюс(p,сдвиг,-h+сдвиг*.16);
    }
    function провод(a,b,станция,дома,размер) {
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<1) return;
      const k=станция.id+' '+[ключ(a),ключ(b)].sort().join(' ');
      if(!пролёты.has(k)) {
        const длина=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const изгиб=плюс(между(a,b,.5),0,Math.min(13,длина*.10));
        пролёты.set(k,{a,b,изгиб,станция,размер,дома:new Set(),длина});
      }
      const span=пролёты.get(k);
      for(const n of дома) span.дома.add(n.id);
    }
    for(const сеть of мир.сети) {
      const {станция:s,район:р}=сеть;
      const адресаты=сеть.адресаты.filter(n=>n.питание);
      // У программы может быть обмен с Gemini при отсутствии учётки питания.
      // Такая связь показана пунктиром, без столба и ввода на фасаде.
      for(const n of сеть.адресаты.filter(n=>!n.питание)) {
        const a=[s.x,s.y-18], b=[n.x,n.y-n.h+1];
        сигналы.push({a,b,изгиб:плюс(между(a,b,.5),0,-23),станция:s,агент:n});
      }
      if(!адресаты.length) continue;
      const см=отступ[s.id], вход=входы[s.id], выход=выходы[мир.районы.indexOf(р)];
      const верх=i=>опора(кольцо[i],см,13);
      const вести=(a,b,дома,размер)=>провод(a,b,s,дома,размер);
      const контакт=[s.x+(кольцо[вход][0]>s.x?18:-18),s.y-16];
      вести(контакт,верх(вход),адресаты,1.45);
      const длина=кольцо.length, ход=(выход-вход+длина)%длина<=длина/2?1:-1;
      for(let i=вход;i!==выход;) {
        const j=(i+ход+длина)%длина; вести(верх(i),верх(j),адресаты,1.3); i=j;
      }
      const [X,Y]=кольцо[выход], uЗнак=Math.sign(X-р.x+(Y-р.y)/уклон)||1;
      const uБорт=uЗнак*(р.u-16), местная=(u,v)=>опора(изо(р.x,р.y,u,v),см*.68,9);
      const поРядам=new Map();
      for(const n of адресаты) {
        if(!поРядам.has(n.aV)) поРядам.set(n.aV,[]);
        поРядам.get(n.aV).push(n);
      }
      const первыйV=Math.max(-р.v+17,Math.min(р.v-17,((Y-р.y)/уклон-(X-р.x))/2));
      const конец=местная(uБорт,первыйV), начало=верх(выход);
      const длинаВвода=Math.hypot(конец[0]-начало[0],конец[1]-начало[1]);
      if(длинаВвода>105) {
        const средняя=опора(между(кольцо[выход],изо(р.x,р.y,uБорт,первыйV),.5),см,13);
        вести(начало,средняя,адресаты,1.35); вести(средняя,конец,адресаты,1.35);
      } else вести(начало,конец,адресаты,1.35);
      for(const знак of [-1,1]) {
        const ветви=[...поРядам].filter(([v])=>(v-16-первыйV<0?-1:1)===знак)
          .sort(([a],[b])=>(a-b)*знак);
        let борт=конец;
        ветви.forEach(([v,дома],номер)=>{
          const распределитель=местная(uБорт,v-16);
          вести(борт,распределитель,ветви.slice(номер).flatMap(ряд=>ряд[1]),.92);
          борт=распределитель;
          дома.sort((a,b)=>(b.aU-a.aU)*uЗнак);
          let предыдущая=распределитель;
          дома.forEach((n,j)=>{
            const точка=местная(n.aU+n.u*uЗнак,v-16);
            вести(предыдущая,точка,дома.slice(j),.83);
            const ввод=изо(n.x,n.y,n.u*uЗнак,-n.v,Math.min(n.h-1,10));
            вести(точка,ввод,[n],.9); предыдущая=точка;
          });
        });
      }
    }
    return {опоры:[...опоры.values()],пролёты:[...пролёты.values()],сигналы};
  }
  function столб(c,{p:[x,y],h}) {
    овал(c,x,y,2.4,1.1,'#73818c');
    линия(c,[[x,y],[x,y-h]],'#202a39',2.1);
    линия(c,[[x-.6,y-.5],[x-.6,y-h]],'#92a1a8',.7);
    линия(c,[[x-4,y-h-.7],[x+4,y-h+.7]],'#a7aeb0',1.3);
    for(const dx of [-3,3]) линия(c,[[x+dx,y-h],[x+dx,y-h-1.5]],'#bfd1cd',1.15);
  }
  function сетьНаКарте(c,вид) {
    for(const p of вид.мир.опоры) столб(c,p);
    вид.искры=[];
    c.save(); c.setLineDash([2,4]);
    for(const l of вид.мир.сигналы) {
      const активна=вид.яркий(l.станция) && вид.яркий(l.агент);
      дуга(c,l.a,l.b,l.изгиб,цвет(l.станция.тон,активна?.7:.16),1);
      if(!вид.акценты) вид.искры.push(l);
    }
    c.restore();
    for(const l of вид.мир.пролёты) {
      const тон=l.станция.тон, выбор=вид.с.выбран, обзор=!вид.акценты;
      const включён=выбор?(выбор===l.станция.id || l.дома.has(выбор)):
        обзор || (вид.яркий(l.станция) && [...l.дома].some(id=>вид.акценты.has(id)));
      const яркость=включён?(l.размер>1?.74:.46):.13;
      дуга(c,l.a,l.b,l.изгиб,'#111d307a',l.размер+1.05);
      if(l.размер>1 && включён) дуга(c,l.a,l.b,l.изгиб,цвет(тон,.12),l.размер+2.5);
      дуга(c,l.a,l.b,l.изгиб,цвет(тон,яркость),l.размер);
      if(обзор && l.длина>27) вид.искры.push(l);
    }
  }

  function градиент(c,x,y,X,Y,цвета) {
    const g=c.createLinearGradient(x,y,X,Y);
    цвета.forEach((тон,i)=>g.addColorStop(i/(цвета.length-1),тон)); return g;
  }
  function шум(i) {
    const n=Math.sin(i*127.1+311.7)*43758.5453; return n-Math.floor(n);
  }
  function карниз(c,n,z,u,v,верх) {
    короб(c,n.x,n.y-z,u,v,1.7,верх,'#a5aec0','#59687e');
  }
  function флаг(c,n,z) {
    const [x,y]=изо(n.x,n.y,n.u-3,n.v-1,z);
    линия(c,[[x,y+1],[x,y-10]],'#d7d9d7',.95);
    грань(c,[[x+.5,y-10],[x+4,y-10.6],[x+8,y-9.6],[x+8,y-4.8],[x+4,y-5.6],[x+.5,y-5]],флаги[n.площадка]);
  }
  function окна(c,n,огни) {
    const {x,y,u,v,h,этажи,тип}=n, открыт=n.статус==='в работе', стекло=тип==='башня';
    const этаж=(h-4)/этажи;
    for(let бок=0;бок<2;бок++) {
      const ось=бок?v:u, число=стекло?5:3, шаг=(2*ось-3)/число;
      const точка=(a,z)=>бок?изо(x,y,u,a,z):изо(x,y,a,v,z);
      for(let i=0;i<этажи;i++) {
        for(let j=0;j<число;j++) {
          const семя=n.номер*318+бок*74+i*17+j;
          const a=-ось+1.5+j*шаг, b=a+шаг*(стекло?.85:.68);
          const z=2+i*этаж, верх=z+Math.min(этаж-1,открыт?5.7:4.2);
          const рама=[точка(a,z),точка(b,z),точка(b,верх),точка(a,верх)];
          const свет=открыт && шум(семя)>(стекло?.59:.31);
          const палитра=бок?['#f8c87c','#e6a958','#ffd99b']:['#ffe09a','#ffcb70','#ffe5b4'];
          const тон=свет?палитра[Math.floor(шум(семя+7)*3)]:стекло?(бок?'#264265':'#496f94'):(бок?'#243448':'#33455a');
          грань(c,рама,тон);
          if(!открыт) линия(c,[точка(a,верх-1),точка(b,верх-1)],'#667083',.55);
          if(свет && !бок && j===1 && i===Math.floor(этажи/2)) огни.push({n,рама});
        }
        if(стекло) линия(c,[точка(-ось,2+i*этаж),точка(ось,2+i*этаж)],'#9bb5d06e',.65);
      }
      if(стекло) {
        for(const a of [-ось,ось]) линия(c,[точка(a,2),точка(a,h)],открыт?'#a5dcfd':'#60798b',1);
      }
    }
  }
  function стройка(c,n) {
    const {x,y,u,v,h}=n;
    for(let z=0;z<h;z+=8) {
      короб(c,x,y-z,u,v,1.6,'#77828e','#b69f89','#616e7d');
      const низ=ромб(x,y,u-1,v-1,z), верх=ромб(x,y,u-1,v-1,z+8);
      for(let j=0;j<4;j++) линия(c,[низ[j],верх[j]],'#af9b80',1.6);
      линия(c,[низ[2],верх[1]],'#7d8a96',.75);
    }
    const X=x+u+v-2,Y=y+1,H=y-h-17;
    линия(c,[[X-2,Y],[X-2,H],[X+1,H],[X+1,Y]],'#eab056',1.4);
    for(let z=Y;z>H+4;z-=5) линия(c,[[X-2,z],[X+1,z-4],[X-2,z-5]],'#c98a3c',.8);
    линия(c,[[X-29,H+3],[X+12,H+3],[X+12,H],[X-29,H],[X-29,H+3]],'#ffbd57',1.3);
    линия(c,[[X-26,H],[X,H-8],[X+12,H]],'#eda247',.9);
    линия(c,[[X-21,H+3],[X-21,H+14],[X-19,H+14]],'#e2b585',.8);
    c.fillStyle='#d29d50'; c.fillRect(X+7,H+1,6,6);
    флаг(c,n,8);
  }
  function ангар(c,n) {
    const {x,y,u,v,h,этажи}=n, работает=n.статус==='в работе';
    const док=Math.min(h,10+этажи*.55);
    короб(c,x,y-2,u,v,док-2,'#7c8794','#687380','#3a495e');
    карниз(c,n,док-1,u+.8,v+.8,'#7c889a');
    const [X,Y]=изо(x,y,0,-v*.36), a=u*.80, b=v*.55;
    // У высокого автоматического склада ярусы стеллажей стоят за низкой погрузочной галереей.
    короб(c,X,Y-док,a,b,Math.max(1,h-док),'#738093',
      градиент(c,X,Y-h,X,Y-док,['#7f899a','#516073']),'#3a4c63');
    for(let этаж=1;этаж<этажи;этаж++) {
      const z=4+этаж*3.75;
      if(z<=док+1 || z>=h-1) continue;
      линия(c,[изо(X,Y,-a,b,z),изо(X,Y,a,b,z),изо(X,Y,a,-b,z)],'#a4b1b368',.8);
    }
    for(let j=-a+3;j<a;j+=6.5) {
      const z=Math.max(док,h-4);
      if(h-z>1) грань(c,[изо(X,Y,j,b,z),изо(X,Y,j+3.2,b,z),изо(X,Y,j+3.2,b,h-2),изо(X,Y,j,b,h-2)],работает?'#f1c284':'#283a4f');
    }
    for(const [l,r] of [[-u+2,-1],[1,u-2]]) {
      const верх=док-2;
      грань(c,[изо(x,y,l,v,2),изо(x,y,r,v,2),изо(x,y,r,v,верх),изо(x,y,l,v,верх)],'#344354','#9b9da1',.8);
      for(let k=3;k<верх;k+=1.8) линия(c,[изо(x,y,l,v,k),изо(x,y,r,v,k)],работает?'#93958e':'#576578',.7);
      if(работает) линия(c,[изо(x,y,l,v,верх+1),изо(x,y,r,v,верх+1)],'#ffcd80',1.4);
    }
    for(let j=-7;j<=7;j+=7) {
      const [a,b]=изо(X,Y,j,0,h+1); короб(c,a,b,2.1,3.2,1.1,'#c1c9d0','#7e8995','#4a5c71');
    }
    флаг(c,n,док+.8);
  }

  function агент(c,n,огни) {
    const {x,y,u,v,h,тип}=n, активен=n.статус==='в работе';
    короб(c,x,y,u+2,v+2,2.2,'#96a1a9','#67778b','#46566e');
    if(тип==='кран') { стройка(c,n); return; }
    if(тип==='склад') { ангар(c,n); return; }
    const башня=тип==='башня', дом=тип==='дом';
    const стены=['#475d79','#60667c','#656475','#4c6777'];
    const лево=башня?'#406181':дом?'#92929b':стены[n.номер%4];
    const право=башня?'#213853':дом?'#666a79':'#3a495f';
    короб(c,x,y-2,u,v,h-2,'#64758a',
      градиент(c,x-u,y-h,x+v*.5,y+5,[лево,лево,'#354960']),
      градиент(c,x,y-h,x+u,y,[право,право,'#26354b']));
    окна(c,n,огни);
    const дверь=[изо(x,y,u-5,v,2),изо(x,y,u-1,v,2),изо(x,y,u-1,v,7),изо(x,y,u-5,v,7)];
    грань(c,дверь,активен?'#e9b773':'#334053');
    if(активен) линия(c,[дверь[2],дверь[3]],'#ffe5b4',1);
    if(дом) {
      const a=ромб(x,y,u+1.6,v+1.6,h), л=изо(x,y,-u-1,0,h+8), п=изо(x,y,u+1,0,h+8);
      грань(c,[a[0],a[1],п,л],'#71839e'); грань(c,[л,п,a[2],a[3]],'#394e70');
      for(let j=-u;j<u;j+=3) линия(c,[изо(x,y,j,0,h+8),изо(x,y,j,v+1,h)],'#7b8da24d',.8);
      грань(c,[п,a[1],a[2]],'#a4a1a2'); линия(c,[л,п],'#a0adc2',1);
      const [cx,cy]=изо(x,y,-u+5,0,h+6); короб(c,cx,cy,2,1.7,5,'#af9284','#806c65','#5d5357');
    } else {
      карниз(c,n,h-1,u+1,v+1,башня?'#b5c6da':'#8b95a6');
      грань(c,ромб(x,y,u-1.2,v-1.2,h+.8),башня?'#40557a':'#4a566d');
      if(башня) {
        короб(c,x,y-h-1,u*.59,v*.59,3.5,'#90a0b9','#53627c','#394762');
        линия(c,[[x,y-h-4],[x,y-h-13]],'#a7bed0',.95);
        овал(c,x,y-h-13,1,1,активен?'#ffaf85':'#758591');
        линия(c,[изо(x,y,-u,v,h),изо(x,y,u,v,h),изо(x,y,u,-v,h)],активен?'#9ddbff':'#718aa4',1.4);
      } else {
        const [a,b]=изо(x,y,-2,-2,h+1);
        короб(c,a,b,4.5,3,2.6,'#99a6b7','#69788d','#4b596e');
        линия(c,[[a-2,b-3],[a+1.6,b-1.7]],'#5f7083',1);
      }
    }
    флаг(c,n,h+.8);
  }

  function станция(c,n) {
    const {x,y,тон}=n;
    c.save(); c.translate(x,y);
    сияние(c,0,-18,51,тон,.20);
    короб(c,0,0,20,19,4.7,'#768195','#435166','#273649');
    короб(c,0,-4.7,17.8,17,2,'#3b4959','#8e9aa5','#516071');
    function цилиндр(z,h,r,тело,верх) {
      const g=градиент(c,-r,0,r,0,тело);
      c.fillStyle=g; c.fillRect(-r,-z-h,r*2,h);
      овал(c,0,-z,r,r*.29,g); овал(c,0,-z-h,r,r*.29,верх);
    }
    цилиндр(7,5,20,['#2b3949','#9ba9b6','#596772','#293746'],'#788897');
    цилиндр(12,4,17,['#5b6978','#e3dacc','#647486','#283b4f'],'#b7c4c6');
    цилиндр(16,22,14,['#293749',тон,'#e4e7d5',тон,'#22374c'],тон);
    for(const s of [-1,1]) {
      const стойка=[[s*12,-40],[s*19,-37],[s*19,-19],[s*24,-16],[s*24,-7]];
      линия(c,стойка,'#192a3c',4.6); линия(c,стойка,'#8e9aa4',1.5);
      линия(c,[[s*24,-13],[s*24,-8]],тон,1.6);
      линия(c,[[s*10,-36],[s*10,-17]],'#d8e7e59c',1.2);
    }
    цилиндр(38,4.5,17,['#2e4053','#adbacb','#5f6c80','#2a3c50'],'#a7b2c3');
    цилиндр(42,3.5,13.8,['#38495d','#8697ab','#3d4a62'],'#41546b');
    овал(c,0,-45.8,9.8,3.4,тон); овал(c,0,-46.3,6.8,2.2,'#d1dce2');
    цилиндр(46,1.6,4.7,['#667785','#c4d1dc','#53677a'],'#899aa8');
    c.restore();
  }
  function ратуша(c,n) {
    const {x,y,u,v,h,тип}=n, большая=тип==='ратуша';
    for(let j=0;j<3;j++) короб(c,x,y-j*1.5,u+5-j*2,v+5-j*2,1.8,'#aaaab1','#797e8b','#535e71');
    const верх=h*.56+4;
    короб(c,x,y-4,u,v,верх-4,'#8c99a8','#bab0a6','#83858f');
    for(let j=-u+3;j<u;j+=6.4) {
      грань(c,[изо(x,y,j,v,6),изо(x,y,j+3,v,6),изо(x,y,j+3,v,верх-5),изо(x,y,j,v,верх-5)],'#f7d699');
      линия(c,[изо(x,y,j-1.5,v+1,5),изо(x,y,j-1.5,v+1,верх-2)],'#eee1cc',1.9);
    }
    for(let j=-v+3;j<v-1;j+=6.5) {
      линия(c,[изо(x,y,u,j,7),изо(x,y,u,j,верх-5)],'#e6be8b',2.6);
    }
    карниз(c,n,верх,u+1,v+1,'#7b8aa2');
    короб(c,x,y-верх-2,u*.82,v*.82,2.4,'#536989','#77869e','#41556d');
    if(!большая) return;
    const л=изо(x,y,-9,v+1,верх), п=изо(x,y,9,v+1,верх);
    грань(c,[л,п,изо(x,y,0,v+1,верх+6)],'#d9cbb9','#a6adb3');
    const cy=y-верх-5;
    c.fillStyle='#bcb8b1'; c.fillRect(x-10,cy-6,20,7); овал(c,x,cy+1,10,3.4,'#aaadb4');
    for(let j=-6;j<=6;j+=4) линия(c,[[x+j,cy],[x+j,cy-5]],'#f5d092',2);
    c.beginPath(); c.moveTo(x-11,cy-5); c.bezierCurveTo(x-10,cy-14,x-3,cy-17,x,cy-18);
    c.bezierCurveTo(x+7,cy-15,x+10,cy-12,x+11,cy-5); c.closePath();
    c.fillStyle=градиент(c,x-10,0,x+10,0,['#576b8b','#9eabbf','#425573','#283c56']); c.fill();
    for(const j of [-6,0,6]) {
      c.beginPath(); c.moveTo(x,cy-18); c.quadraticCurveTo(x+j,cy-12,x+j,cy-5);
      c.strokeStyle='#bec0bc'; c.lineWidth=.7; c.stroke();
    }
    овал(c,x,cy-5,11,2,'#9b9fac'); линия(c,[[x,cy-18],[x,cy-24]],'#efd8a0',1.3);
  }

  // Обе версии корпуса помещаются рядом на прозрачном холсте. Тонировка
  // затрагивает только нарисованные пиксели, в том числе тонкие леса крана.
  function корпуса(вид) {
    вид.всеОкна=[];
    const масштаб=вид.dpr*вид.k;
    for(const n of вид.мир.узлы) {
      const поле=Math.max(54,n.u+n.v+14);
      const l=(Math.floor((n.x-поле)*масштаб+вид.dx*вид.dpr)-вид.dx*вид.dpr)/масштаб;
      const t=(Math.floor((n.y-n.h-39)*масштаб+вид.dy*вид.dpr)-вид.dy*вид.dpr)/масштаб;
      const w=Math.ceil(поле*2*масштаб), h=Math.ceil((n.y+23-t)*масштаб);
      const cv=n.корпус?.cv||document.createElement('canvas');
      cv.width=w*2; cv.height=h;
      const c=cv.getContext('2d');
      c.save(); c.setTransform(масштаб,0,0,масштаб,-l*масштаб,-t*масштаб);
      c.lineJoin='round'; c.lineCap='round';
      if(n.тип==='станция') станция(c,n);
      else if(n.вид==='человек') ратуша(c,n);
      else агент(c,n,вид.всеОкна);
      c.restore();
      if(n.статус==='ждёт задачи') {
        c.globalCompositeOperation='source-atop'; c.fillStyle='#17273f3d'; c.fillRect(0,0,w,h);
      }
      c.globalCompositeOperation='source-over'; c.drawImage(cv,0,0,w,h,w,0,w,h);
      c.globalCompositeOperation='source-atop'; c.fillStyle='#071426c9'; c.fillRect(w,0,w,h);
      n.корпус={cv,w,h,l,t,ширина:w/масштаб,высота:h/масштаб};
    }
  }
  function ядро(c,n,время) {
    const {x,y,тон}=n,t=время/1200+n.номер*1.8,амплитуда=(1+Math.sin(t*2))/2;
    сияние(c,x,y-27,25,тон,.20+амплитуда*.22);
    for(let спираль=0;спираль<2;спираль++) {
      const точки=[];
      for(let i=0;i<=19;i++) {
        const a=i/19*Math.PI*2.4+t+спираль*Math.PI;
        точки.push([x+7.6*Math.sin(a),y-35.5+i+.8*Math.cos(a)]);
      }
      линия(c,точки,цвет(тон,.6),3.2);
      линия(c,точки,спираль?'#f8ffeadb':'#d6f8e6ac',спираль?1.4:1);
    }
    овал(c,x,y-47.8,2.8,1.5,цвет('#ecfff5',.53+амплитуда*.45));
  }
  function автомобиль(c,вид,машина,время) {
    const {дорога,фаза,темп,n}=машина;
    const t=(время/темп+фаза)%1, a=периметр(дорога,t), b=периметр(дорога,(t+.002)%1);
    if(вид.заслонена(a,a[1])) return;
    c.save(); c.translate(...a); c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
    грань(c,[[2,-1],[10,-2.7],[10,1.8],[2,1]],'#ffdaa725');
    овал(c,0,.5,4,1.7,'#162133'); c.fillStyle=n.номер%2?'#658099':'#834957'; c.fillRect(-2.7,-1.5,5.7,2.6);
    c.fillStyle='#afb7c1'; c.fillRect(-1.2,-1.4,1.8,2);
    c.fillStyle='#fff3bf'; c.fillRect(2,-1.7,1.35,1); c.fillRect(2,.35,1.35,1);
    c.fillStyle='#fd7054'; c.fillRect(-3,-1,1,1.4); c.restore();
  }
  function искра(c,вид,l,t) {
    const p=наДуге(l.a,l.b,l.изгиб,t), след=наДуге(l.a,l.b,l.изгиб,Math.max(0,t-.09));
    if(вид.заслонена(p,p[1]+10)) return;
    линия(c,[след,p],цвет(l.станция.тон,.78),1.5);
    сияние(c,...p,5,l.станция.тон,.65); овал(c,...p,1.35,1.05,'#fff8cf');
  }
  function груз(c,рейс,t) {
    const {от,к,изгиб,тон}=рейс;
    for(let i=5;i>=1;i--) {
      const p=наДуге(от,к,изгиб,Math.max(0,t-i*.010));
      овал(c,...p,4.7-i*.49,3.4-i*.36,цвет(тон,.7-i*.095));
    }
    const [x,y]=наДуге(от,к,изгиб,t);
    сияние(c,x,y,19,тон,.88); короб(c,x,y+3.4,4.3,4.3,6.5,'#fff3d2',тон,'#c1c8bc');
    линия(c,[изо(x,y+3.4,0,4.3),изо(x,y+3.4,0,4.3,6.5),изо(x,y+3.4,0,-4.3,6.5)],'#fff3bc',1.2);
  }
  function подсветить(c,n,тон) {
    c.save(); c.translate(n.x,n.y+1); c.scale(1,уклон);
    const r=n.u+n.v+5;
    сияние(c,0,0,r*1.65,тон,.42);
    c.strokeStyle=цвет(тон,.90); c.lineWidth=2; c.beginPath(); c.arc(0,0,r,0,2*Math.PI); c.stroke();
    c.restore();
  }
  function подписьУзла(c,n,тон,занято) {
    c.font='600 12px '+шрифт;
    const w=Math.ceil(c.measureText(n.имя).width)+22,h=21;
    const крыша=n.y-n.h-(n.u+n.v)*уклон-2;
    const места=[[0,-15],[0,-40],[-w*.52-8,-14],[w*.52+8,-14],[0,-66],[0,20]];
    const пересекает=([x,y,w,h],[X,Y,W,H])=>x<X+W+2 && x+w>X-2 && y<Y+H+2 && y+h>Y-2;
    let лучший, помех=Infinity;
    for(const [dx,dy] of места) {
      const x=Math.max(w/2+4,Math.min(Ш-w/2-4,n.x+dx));
      const y=Math.max(h/2+3,крыша+dy), коробка=[x-w/2,y-h/2,w,h];
      const число=занято.filter(p=>пересекает(p,коробка)).length;
      if(число<помех) { лучший=[x,y]; помех=число; }
      if(!число) break;
    }
    линия(c,[[n.x,крыша+4],лучший],цвет(тон,.8),1);
    занято.push(табличка(c,...лучший,n.имя,тон));
  }

  window.ВИДЫ.push({
    id:'город', имя:'Город',
    создать(корень,Ф,api) {
      this.Ф=Ф; this.мир=карта(Ф); this.с={сц:-1,шаг:0,выбран:null};
      Object.assign(this.мир,благоустройство(this.мир),электросеть(this.мир));
      this.мир.черёд=[...this.мир.узлы,...this.мир.предметы].sort((a,b)=>a.y-b.y);
      this.значки=Object.fromEntries(Object.entries(Ф.значки).map(([id,[box,path]])=>
        [id,{рамка:box.split(/\s+/).map(Number),путь:new Path2D(path)}]));
      this.холст=document.createElement('canvas'); this.слой=document.createElement('canvas');
      this.огоньки=document.createElement('canvas'); this.земля=document.createElement('canvas');
      Object.assign(this.огоньки.style,{position:'absolute',inset:'0',pointerEvents:'none'});
      корень.append(this.холст); корень.append(this.огоньки);
      this.анимация=this.огоньки.getContext('2d');
      this.c=this.холст.getContext('2d',{alpha:false});
      this.фон=this.слой.getContext('2d',{alpha:false});
      this.акценты=null; this.фаза=0; this.идёт=false; this.кадров=0;
      const найти=ев=>{
        const r=this.холст.getBoundingClientRect();
        const x=((ев.clientX-r.left)*this.w/r.width-this.dx)/this.k;
        const y=((ев.clientY-r.top)*this.h/r.height-this.dy)/this.k;
        for(let i=this.мир.узлы.length-1;i>=0;i--) {
          const n=this.мир.узлы[i];
          if(this.c.isPointInPath(n.силуэт,x,y)) return n;
        }
        return null;
      };
      // телефон: город нарисован шире окна (вписан по высоте), палец двигает готовый холст средствами CSS — здания не перерисовываются
      let тащ=null, сдвинул=false;
      this.холст.style.touchAction='pan-y';
      this.холст.addEventListener('pointerdown',ев=>{ if(this.узко) { тащ={x:ев.clientX,п:this.пан}; сдвинул=false; } });
      addEventListener('pointermove',ев=>{
        if(!тащ) return; const dx=ев.clientX-тащ.x;
        if(!сдвинул && Math.abs(dx)<6) return; сдвинул=true; this.сдвинуть(тащ.п+dx);
      });
      for(const имя of ['pointerup','pointercancel']) addEventListener(имя,()=>{ тащ=null; });
      this.холст.addEventListener('click',ев=>{ if(сдвинул) { сдвинул=false; return; } api.выбрать(найти(ев)?.id||null); });
      const навести=n=>{
        if(n===this.наведён) return;
        this.наведён=n; this.холст.style.cursor=n?'pointer':'default'; this.экран();
      };
      this.холст.addEventListener('pointermove',ев=>навести(найти(ев)));
      this.холст.addEventListener('pointerleave',()=>навести(null));
      this.цикл=t=>{
        if(!this.идёт) return;
        if(this.прошлый==null || t-this.прошлый>=1000/30-.5) {
          if(this.прошлый!=null) this.фаза+=Math.min(t-this.прошлый,100);
          this.прошлый=t; this.кадров++; this.кадр();
        }
        this.raf=requestAnimationFrame(this.цикл);
      };
    },
    вписать(w,h) {
      if(w<=0 || h<=0) return;
      // на узком экране рисуем город шириной «по высоте окна» и показываем его часть
      this.окно=w; this.узко=w<640;
      if(this.узко) w=Math.max(w,Math.round(h*Ш/В));
      this.w=w; this.h=h; this.k=Math.min(w/Ш,h/В);
      this.dx=(w-Ш*this.k)/2; this.dy=(h-В*this.k)/2;
      // на телефоне холсты шире окна — плотность не выше 2, иначе на iPhone (×3) четыре холста съедят ~100 МБ
      this.dpr=Math.min(window.devicePixelRatio||1, this.узко ? 2 : 4);
      for(const cv of [this.холст,this.слой,this.огоньки]) {
        cv.width=Math.round(w*this.dpr); cv.height=Math.round(h*this.dpr);
      }
      for(const cv of [this.холст,this.огоньки]) { cv.style.width=w+'px'; cv.style.height=h+'px'; }
      корпуса(this); this.ландшафт(); this.перестроить(); this.экран(); this.кадр();
      this.сдвинуть(this.узко ? (this.пан ?? (this.окно-w)/2) : 0);
    },
    сдвинуть(п) {
      this.пан=this.узко ? Math.min(0,Math.max(this.окно-this.w,п)) : 0;
      for(const cv of [this.холст,this.огоньки]) cv.style.transform=this.пан ? `translateX(${this.пан}px)` : '';
    },
    // телефон: подъехать к агенту или к паре текущего шага
    подъехать(ids) {
      if(!this.узко || !ids.length) return;
      const xs=ids.map(id=>this.мир.поId.get(id)).filter(Boolean).map(n=>this.dx+n.x*this.k);
      if(xs.length) this.сдвинуть(this.окно/2-(Math.min(...xs)+Math.max(...xs))/2);
    },
    показать(с) {
      const выбор=с.выбран, смена=выбор!==this.с.выбран || с.сц!==this.с.сц;
      if(с.сц!==this.с.сц || с.шаг!==this.с.шаг) this.начало=this.фаза;
      this.с=с;
      if(смена) {
        this.акценты=выбор?new Set([выбор,...this.мир.соседи.get(выбор)]):с.сц<0?null:this.Ф.п.участники(с.сц);
        this.перестроить();
      }
      this.линии=[];
      const добавить=(a,b,тон,w)=>this.линии.push({...траектория(this.мир.поId.get(a),this.мир.поId.get(b)),тон,w});
      if(выбор) {
        for(const id of this.мир.соседи.get(выбор)) добавить(выбор,id,this.Ф.п.цветУзла(id),1.5);
      } else if(с.маршрут) {
        for(const шаг of с.маршрут.шаги.slice(0,с.шаг)) добавить(шаг.от,шаг.к,this.Ф.п.цветИсп(шаг.исполнитель),1);
      }
      this.рейс=null;
      if(!выбор && с.текущий) {
        const {от,к,исполнитель}=с.текущий;
        this.рейс={...траектория(this.мир.поId.get(от),this.мир.поId.get(к)),тон:this.Ф.п.цветИсп(исполнитель)};
      }
      this.подъехать(выбор ? [выбор] : с.текущий ? [с.текущий.от,с.текущий.к] : []);
      this.экран(); this.кадр();
    },
    включить() {
      if(this.идёт || document.hidden || document.body.classList.contains('still')) return;
      this.идёт=true; this.прошлый=null; this.raf=requestAnimationFrame(this.цикл);
    },
    выключить() {
      this.идёт=false; cancelAnimationFrame(this.raf); this.raf=null;
      this.прошлый=null;
      if(this.наведён) { this.наведён=null; this.холст.style.cursor='default'; this.экран(); }
    },
    яркий(n) { return !this.акценты || this.акценты.has(n.id); },
    заслонена([x,y],глубина) {
      return this.мир.узлы.some(n=>n.y>глубина && Math.abs(x-n.x)<n.u+n.v+5 &&
        y>n.y-n.h-18 && this.c.isPointInPath(n.силуэт,x,y));
    },
    камера(c) {
      c.setTransform(this.dpr*this.k,0,0,this.dpr*this.k,this.dx*this.dpr,this.dy*this.dpr);
    },
    ландшафт() {
      // Мелкая рябь и мостовая не меняются при выборе. Для этого слоя достаточно
      // полутора физических пикселей на экранный, вывески и окна остаются в полном DPR.
      const плотность=Math.min(this.dpr,1.5), cv=this.земля;
      cv.width=Math.round(this.w*плотность); cv.height=Math.round(this.h*плотность);
      const c=cv.getContext('2d',{alpha:false});
      c.setTransform(плотность*this.k,0,0,плотность*this.k,this.dx*плотность,this.dy*плотность);
      c.lineJoin='round'; c.lineCap='round';
      вода(c,[-this.dx/this.k,-this.dy/this.k,this.w/this.k,this.h/this.k]);
      const районы=this.мир.районы, участки=[...районы,сквер,площадьГорода];
      for(const р of участки) берег(c,р);
      for(const р of [...районы,сквер]) квартал(c,р);
      площадь(c);
      for(const [a,b] of [[0,1],[1,2],[2,6],[6,3],[3,4],[4,5],[5,0],
        [0,7],[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]]) мост(c,участки[a],участки[b]);
    },
    перестроить() {
      if(!this.w) return;
      const c=this.фон, районы=this.мир.районы;
      this.таблички=[]; c.save();
      c.drawImage(this.земля,0,0,this.слой.width,this.слой.height);
      this.камера(c); c.lineJoin='round'; c.lineCap='round';
      for(const n of this.мир.узлы) if(n.тип==='станция' && this.яркий(n)) {
        c.save(); c.translate(n.x,n.y-1); c.scale(1,.48); сияние(c,0,0,70,n.тон,.55); c.restore();
      }
      сетьНаКарте(c,this);
      for(const n of this.мир.черёд) {
        if(n.тип==='дерево') { дерево(c,n); continue; }
        if(n.тип==='фонарь') { фонарь(c,n); continue; }
        const низ=ромб(n.x,n.y,n.u,n.v), вынос=n.h*.32;
        грань(c,[низ[3],низ[2],плюс(низ[2],вынос,1.4),плюс(низ[1],вынос,1.4),низ[1]],'#101c327a');
        овал(c,n.x+2,n.y+1,n.u+n.v+2,(n.u+n.v)*уклон,'#101b3240');
        if(n.статус==='в работе' && this.яркий(n)) {
          c.save(); c.translate(n.x-7,n.y+4); c.scale(1,.38);
          сияние(c,0,0,24,'#ffbd70',.24); c.restore();
        }
        const {cv,w,h,l,t,ширина,высота}=n.корпус;
        c.drawImage(cv,this.яркий(n)?0:w,0,w,h,l,t,ширина,высота);
      }
      for(const р of районы) {
        const продажи=р===районы[1], x=р.x-(продажи?121:0);
        // у Карточки снизу теперь остров Руководства — её табличка уходит к верхнему краю квартала
        const сверху=р===районы[2];
        const y=сверху?р.y-(р.u+р.v-14)*уклон-12:р.y+(р.u+р.v-14)*уклон+(продажи?-37:10);
        this.таблички.push(табличка(c,x,y,р.имя+' · '+р.агенты.length,р.цвет,null,true));
      }
      for(const n of this.мир.узлы.filter(n=>n.тип==='станция')) {
        c.globalAlpha=this.яркий(n)?1:.46;
        this.таблички.push(табличка(c,n.x,n.y-63,n.имя,n.тон,this.значки[this.Ф.п.ЗНАЧОК_ИИ[n.id]]));
      }
      c.restore();
      this.огни=this.всеОкна.filter(({n,рама})=>{
        const [x,y]=между(рама[0],рама[2],.5);
        return this.яркий(n) && !this.заслонена([x,y],n.y);
      });
    },
    экран() {
      if(!this.w) return;
      const c=this.c, с=this.с;
      c.drawImage(this.слой,0,0); c.save(); this.камера(c); c.lineCap='round'; c.lineJoin='round';
      for(const l of this.линии||[]) {
        if(с.выбран) дуга(c,l.от,l.к,l.изгиб,цвет(l.тон,.11),5);
        дуга(c,l.от,l.к,l.изгиб,цвет(l.тон,с.выбран ? .85 : .64),l.w);
      }
      const подписи=new Set(), занято=this.таблички.slice();
      if(this.рейс) {
        const {от,к,изгиб,тон}=this.рейс;
        подписи.add(с.текущий.от); подписи.add(с.текущий.к);
        дуга(c,от,к,изгиб,цвет(тон,.18),7); дуга(c,от,к,изгиб,тон,1.8);
      }
      if(с.выбран) подписи.add(с.выбран);
      if(this.наведён) подписи.add(this.наведён.id);
      for(const id of подписи) {
        const n=this.мир.поId.get(id), тон=this.рейс?.тон||n.тон;
        подсветить(c,n,тон);
        if(n.тип==='станция') табличка(c,n.x,n.y-63,n.имя,n.тон,this.значки[this.Ф.п.ЗНАЧОК_ИИ[n.id]]);
        else подписьУзла(c,n,n.тон,занято);
      }
      c.restore();
    },
    кадр() {
      if(!this.w) return;
      const c=this.анимация,t=this.фаза;
      c.clearRect(0,0,this.огоньки.width,this.огоньки.height);
      c.save(); this.камера(c); c.lineCap='round'; c.lineJoin='round';
      for(const машина of this.мир.машины) if(this.яркий(машина.n)) автомобиль(c,this,машина,t);
      for(const {n,рама} of this.огни) грань(c,рама,цвет('#634e43',.21+.20*Math.sin(t/1700+n.номер*1.8)));
      for(const n of this.мир.узлы) {
        if(!this.яркий(n)) continue;
        if(n.тип==='станция') ядро(c,n,t);
        if(n.тип==='кран' && t%2200<1100) {
          const x=n.x+n.u+n.v-2, y=n.y-n.h-25;
          сияние(c,x,y,7,'#ff453a',.75); овал(c,x,y,1.55,1.5,'#ff8a64');
        }
      }
      const пути=this.искры;
      if(пути.length) for(let i=0;i<5;i++) {
        const время=t+i*967, номер=Math.floor(время/2930), доля=(время%2930)/1850;
        if(доля<1) искра(c,this,пути[(i*29+номер*17)%пути.length],доля);
      }
      if(this.рейс) груз(c,this.рейс,((t-(this.начало||0))/1550)%1);
      c.restore();
    },
  });
})();
