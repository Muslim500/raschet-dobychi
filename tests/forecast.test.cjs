// Run with Node.js 18+: node --test tests/forecast.test.cjs
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

function loadApp(html) {
 const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x => x[1]);
 const nodes = new Map(), events = {};
 const node = () => ({ addEventListener(){}, setAttribute(){}, style: {}, innerHTML: '', textContent: '', dataset: {}, classList: { add(){}, toggle(){}, contains(){return false}, remove(){} } });
 const document = { body: node(), querySelector: s => { if (!nodes.has(s)) nodes.set(s,node()); return nodes.get(s); }, querySelectorAll: () => [], addEventListener: (type, f) => (events[type] ||= []).push(f) };
 const window = { addEventListener(){}, matchMedia: () => ({ matches: false }), scrollTo(){} };
 const localStorage = {getItem(){return null;},setItem(){}};
 const xlsx = new Function(scripts[0] + '\nreturn XLSX;')();
 window.XLSX = xlsx;
 const code = scripts[1] + '\n' + scripts[2].replace(/}\s*$/, '').replace('async function saveFile(name, data) {', 'async function saveFile(name, data) { return capture(name, data);') + '\nreturn { Engine, blankProject, exampleProject, newField, newLayer, normalize, regionById, setPath, shiftStart, resizeProj, exportXlsx, buildPrint, download() { return getDownload(); }, setProject(p) {P=p; ui.scope="all"; compute();}, result() {return R;}, econFor, screen(step) {ui.step=step; renderAll(); return document.querySelector("#main").innerHTML;}, click(dataset, id) { (events.click || []).forEach(f => f({ target: { closest() { return { dataset, id }; } } })); }, change(dataset, value) { (events.change || []).forEach(f => f({ target: { dataset, value } })); }, project() { return P; }, readXlsx(bytes) { return XLSX.read(bytes,{type:"array"}); }, chartCount(bytes) { return XLSX.CFB.read(bytes,{type:"array"}).FullPaths.filter(p => /xl\\/charts\\/chart\\d+\\.xml$/.test(p)).length; } };}';
 let downloaded;
 const capture = (name, data) => { downloaded = {name, bytes:data.parts[0]}; };
 return new Function('XLSX','TextEncoder','TextDecoder','Blob','capture','getDownload','events','setTimeout','clearTimeout','document','window','navigator','localStorage','matchMedia','requestAnimationFrame','location','ResizeObserver',code)(xlsx, TextEncoder, TextDecoder, class { constructor(parts){this.parts=parts;} }, capture, () => downloaded, events, () => 1, () => {}, document,window,{userAgent:''},localStorage,window.matchMedia,()=>{}, {protocol:'file:',hostname:''}, class { observe(){} disconnect(){} });
}
const app = loadApp(readFileSync(join(__dirname, '..', 'index.html'), 'utf8'));
function run(app) {
const results = [];
const E = app.Engine;
const equal = (actual, expected) => {
  if (typeof expected === 'number' ? !Number.isFinite(actual) || Math.abs(actual - expected) > 1e-8 * Math.max(1, Math.abs(expected)) : actual !== expected)
    throw Error('expected ' + expected + ', got ' + actual);
};
const test = (name, fn) => { try { const result = fn(); results.push({name, status:'PASS', result}); } catch (e) { results.push({name, status:'FAIL', result:e.message}); } };
const series = (x, n) => Array.isArray(x) ? x : Array(n).fill(x);
function layer(n, x = {}) {
  const values = {nExpl:1, qNew:10, daysNew:100, wcNew:20, gor:100, gasUtil:80, depth:2000, kLiq:100, dWc:0, injRate:100, ...x.values};
  return {id:x.id || 'L', name:x.name || 'Пласт', reserves:{ngz:1000, niz:300, tiz:'', ...x.reserves}, coef:{kExpl:1,kInj:1,kPrevNew:1,kPower:1,rhoOil:.8,bo:1.2,rhoWater:1,bw:1.05,wcLimit:98,gsLen:500,...x.coef},
    history:{enabled:false,...x.history}, series:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,series(v,n)])), costMult:1, gasSale:x.gasSale ?? 30, ndpiCoef:x.ndpiCoef ?? 1};
}
const totals = a => a.reduce((x,y)=>x+y,0);
const params = {urals:50,fx:100,bblPerTon:8,discount:1000,gasPrice:2000,ndpiMode:'fixed',ndpiFixed:1000,opexLiq:400,opexOil:200,opexWell:1,opexInj:2,opexAdmin:3,transport:300,drillCost:20,drillCostGS:30,explorCost:40,arrCost:2,padCost:5,ppdCost:4,abandonCost:6,deprYears:2,propTax:0,profitTax:0,discountRate:10,discountShift:1,cutoff:false};
const y = [2027,2028];
const calc = (x={},Y=y) => E.calcLayer(layer(Y.length,x),Y);
const regions = [['hmao','Таёжное'],['tat','Ключевое'],['samara','Луговое'],['komi','Северный Кедр'],['irk','Саянское'],['yanao','Полярное']];
const shapes = [[1],[3],[1,1,1],[2,1,3]];
for (const [region, name] of regions) for (const shape of shapes) {
  test(name + ' — ' + shape.join('+') + ' пластов', () => {
    const p = app.blankProject(); p.name = 'Участок «' + name + '»'; p.year0=2027; p.nYears=2; p.fields=[]; p.econ={...params}; p.charts=[];
    const expected = [];
    let index = 0;
    for (const count of shape) {
      const field = app.newField(p, region, name + '-' + (p.fields.length + 1));
      field.pads=[1,0]; field.seis=[3,0]; field.seisRate=2; field.otherCapex=[4,0]; p.fields.push(field);
      for (let k=0;k<count;k++) {
        const reg=app.regionById(region); equal(reg.id,region);
        const type=reg.formations[k % reg.formations.length];
        const L=app.newLayer(p,type.id,region,'Пласт '+(++index));
        const countW=index, days=50 + 10*index, q=12+index, wc=10 + index*5, gor=50+index*10;
        L.coef.kExpl=1; L.series.nExpl=[countW,0]; L.series.qNew=[q,q]; L.series.daysNew=[days,days]; L.series.wcNew=[wc,wc]; L.series.gor=[gor,gor]; L.series.gasUtil=[80,80]; L.series.kLiq=[100,90]; L.series.dWc=[0,5]; L.gasSale=30;
        L.reserves={ngz:1000,niz:300,tiz:'',gasContent:gor}; field.layers.push(L);
        const oil0=countW*q*days/1000, liq0=oil0/(1-wc/100);
        const liq1=countW*366*q/(1-wc/100)*.9/1000, oil1=liq1*(1-(wc+5)/100);
        expected.push({field,L, oil:[oil0,oil1], liq:[liq0,liq1], gor, countW,days, drill:type.depth*countW/1000, cm:reg.cost});
      }
    }
    app.setProject(p); const output=app.result();
    function check(scope, rows, nf) {
      const prod = scope==='all' ? output.all : scope.startsWith('f:') ? output.fields[scope.slice(2)] : output.layers[scope.slice(2)];
      const ec=app.econFor(scope);
      for (let i=0;i<2;i++) {
        const o=totals(rows.map(x=>x.oil[i])), l=totals(rows.map(x=>x.liq[i])), gas=totals(rows.map(x=>x.oil[i]*x.gor/1000));
        equal(prod.oil[i],o); equal(prod.liq[i],l); equal(prod.gas[i],gas); equal(prod.wc[i],100*(l-o)/l); equal(prod.active[i],totals(rows.map(x=>x.countW)));
        equal(prod.tiz[i],300*rows.length-o-(i ? totals(rows.map(x=>x.oil[0])) : 0));
        const revenue=o*39 + gas*.3*2, well=totals(rows.map(x=>x.countW*(i ? 1 : x.days/365)));
        const cap=i ? 0 : totals(rows.map(x=>(x.drill*20+x.countW*2)*x.cm)) + nf*15;
        if (!scope.startsWith('l:')) { const work=totals(rows.map(x=>x.countW*(i ? 366 : x.days)))/1000; equal(prod.qL[i],l/work); equal(prod.depth[i],i ? 0 : totals(rows.map(x=>x.drill))*1000/totals(rows.map(x=>x.countW))); }
        equal(ec.revenue[i],revenue); equal(ec.price[i],39000); equal(ec.ndpiRate[i],1000); equal(ec.opex[i],l*.4+o*.2+well+nf*3);
        equal(ec.capex[i],cap); equal(ec.transport[i],o*.3); equal(ec.cf[i],revenue-o-l*.4-o*.2-well-nf*3-o*.3-cap);
      }
      equal(ec.npv,ec.cf[0]/1.1 + ec.cf[1]/1.21);
    }
    check('all',expected,p.fields.length);
    for (const f of p.fields) check('f:'+f.id,expected.filter(x=>x.field===f),1);
    for (const {L} of expected) check('l:'+L.id,expected.filter(x=>x.L===L),0);
    return {oil:totals(output.all.oil), liquid:totals(output.all.liq), gas:totals(output.all.gas), npv:app.econFor('all').npv};
  });
}
test('Пустой ТИЗ оставляет весь НИЗ',()=>equal(calc().reserves.tiz,300));
test('Нулевой ТИЗ блокирует добычу в прямом вводе',()=>{const r=calc({reserves:{tiz:0}}); equal(r.oil[0],0); equal(r.cumOil[0],300);});
test('Нулевой ТИЗ блокирует добычу при объёмном методе',()=>{const r=calc({reserves:{mode:'volumetric',area:2000,h:10,poro:.2,so:.7,theta:.8,rho:.85,kin:.3,tiz:0}}); equal(r.reserves.ngz,1904); equal(r.reserves.niz,571.2); equal(r.oil[0],0);});
test('Добыча ограничена остатком, жидкость и газ уменьшаются согласованно',()=>{const r=calc({reserves:{tiz:.5}}); equal(r.oil[0],.5); equal(r.liq[0],.625); equal(r.gas[0],.05); equal(r.oil[1],0); equal(r.tiz[1],0);});
test('Задан только остаток: не больше ТИЗ',()=>equal(calc({reserves:{ngz:0,niz:0,tiz:.3}}).oil[0],.3));
test('100% воды у новой скважины',()=>{const r=calc({values:{wcNew:100,qNewLiq:15}}); equal(r.oil[0],0); equal(r.liq[0],1.5); equal(r.wc[0],100);});
test('100% воды у действующей скважины',()=>{const r=calc({values:{nExpl:0},history:{enabled:true,activeFund:1,wc:100,qLiq:20}}); equal(r.oil[0],0); equal(r.liq[0],7.3); equal(r.wc[0],100);});
test('Високосный год и предел рабочих дней',()=>{const r=calc({values:{daysNew:400}}); equal(r.oilN[0],3.65); equal(r.oilN[1],3.66); equal(r.oilT[1],3.66);});
test('Коэффициент эксплуатации 0',()=>equal(calc({coef:{kExpl:0}}).oilT[1],0));
test('Нулевой дебит ГС введён явно',()=>equal(calc({values:{nExpl:0,nGS:1,qNewGS:0}}).oil[0],0));
test('Лишнее выбытие не создаёт отрицательную добычу',()=>{const r=calc({values:{retire:8,toInj:3}}); equal(r.retire[0],0); equal(r.oilT[0],0); equal(r.toInj[0],0); equal(r.toInj[1],1); equal(r.retireOther[1],0); equal(r.injFund[1],1);});
test('Выбытие учитывается в составе переходящего фонда',()=>{const r=calc({values:{nExpl:[2,1],qNew:[20,40],wcNew:[50,0],retire:[1,0]},history:{enabled:true,activeFund:2,qOil:10,wc:0}}); equal(r.qLT[1],30); equal(r.wcT[1],100/2.25); equal(r.oilT[1],(10+2*20)*366/1000);});
test('Метраж включает разведку, а перевод в ППД не добавляет метры',()=>{const r=calc({values:{nExpl:2,nGS:1,nExplor:1,nAux:1,nInjDrill:1,toInj:1},history:{enabled:true,activeFund:1}}); equal(r.drill[0],12.5); equal(r.drillInj[0],4);});
test('Наружный объём, закачка и компенсация при Bo и Bw',()=>{const r=calc({values:{nInjDrill:2}}); equal(r.inj[0],36.5); equal(r.resVolCur[0],1.7625); equal(r.compCur[0],3650/1.7625);});
test('Нулевой действующий нагнетательный фонд',()=>equal(calc({history:{enabled:true,injFund:3,injActive:0}}).inj[0],0));
test('Фактические накопленные газ и закачка',()=>{const r=calc({history:{enabled:true,cumGas:50,cumInj:800}}); equal(r.cumGas[0],50.1); equal(r.cumInj[0],800);});
test('Газовая выручка ограничена утилизацией и не зависит от цены нефти',()=>{const r=calc({gasSale:90}); const p=E.econParts(layer(2,{gasSale:90}),r,y,params,{p:2}); equal(p.revGas[0],.16); equal(p.soldGas[0],.08);});
test('Утилизация без договора продажи не создаёт выручку',()=>{const p=E.econParts({coef:{}},calc(),y,params); equal(p.revGas[0],0);});
test('Фиксированный НДПИ не меняется вместе с ценой или её ростом',()=>{const p=E.econParts(layer(2),calc(),y,{...params,priceIndex:12},{p:1.25}); equal(p.ndpiRate[0],1000); equal(p.ndpiRate[1],1000);});
test('Продажа нефти, транспорт и НДПИ на разных базах',()=>{const p=E.econParts(layer(2),calc(),y,{...params,oilPriceRub:21000,oilSale:90}); equal(p.soldOil[0],.9); equal(p.revOil[0],18); equal(p.transport[0],.27); equal(p.ndpi[0],1);});
test('Коэффициент баррелей в тонне из плотности пласта',()=>{const p=E.econParts(layer(2),calc(),y,{...params,bblPerTon:''}); equal(p.price[0],5000/.158987294928/.8-1000);});
test('Совокупный НДПИ взвешен по добыче, цена по продаже',()=>{const a=layer(2,{ndpiCoef:.5}),b=layer(2,{ndpiCoef:2,values:{qNew:30}});const prod=[a,b].map(l=>E.calcLayer(l,y));const e=E.addParts([a,b].map((l,i)=>E.econParts(l,prod[i],y,params)),prod,2); equal(e.ndpiRate[0],1625); equal(e.price[0],39000);});
function financial(rev, cap, e={}, opex=rev.map(()=>0)) {
  const Y=rev.map((_,i)=>2027+i), raw=Object.fromEntries(E.ECONKEYS.map(k=>[k,rev.map(()=>0)]));
  raw.revenue=rev; raw.opexVar=opex; raw.capOther=cap;
  return E.econFinish(raw,Y,{...params,...e});
}
test('ЧДД с моментами t=0,1,2',()=>{const e=financial([0,60,60],[100,0,0],{discountShift:0}); equal(e.npv,-100+60/1.1+60/1.21); equal(e.payback.years,1+40/60);});
test('ЧДД и окупаемость при потоках в конце каждого года',()=>{const e=financial([0,60,60],[100,0,0]); equal(e.npv,-100/1.1+60/1.21+60/1.331);equal(e.payback.years,2+40/60);});
test('Амортизация и перенос убытка',()=>{const e=financial([0,10,180],[100,0,0],{profitTax:20,lossLimit:20}); equal(e.deprec[0],0); equal(e.deprec[1],50); equal(e.deprec[2],50); equal(e.profitTax[2],20.8);});
test('Имущественный налог на среднегодовую остаточную стоимость',()=>{const e=financial([0,80,80],[100,0,0],{propTax:2}); equal(e.propTax[0],1); equal(e.propTax[1],1.5); equal(e.propTax[2],.5);});
test('Режим без налогов исключает прибыль и имущество из налоговой базы',()=>{const e=financial([0,100,100],[100,0,0],{ndpiMode:'off',profitTax:25,propTax:2}); equal(totals(e.profitTax)+totals(e.propTax),0);});
test('Экономический предел на максимуме накопленной маржи',()=>{const e=financial([100,0,30],[10,0,12],{cutoff:true},[0,50,0]); equal(e.econLimitIdx,0); equal(e.econLimitYear,2028); equal(e.revenue[2],0); equal(e.capex[2],12);});
test('Без отсечения сохраняется денежный поток по плану',()=>{const e=financial([100,0,30],[10,0,12],{cutoff:false},[0,50,0]); equal(e.revenue[2],30); equal(e.cf[1],-50); equal(e.econLimitYear,null);});
test('ВНД равна нулю для нулевой суммы потоков',()=>equal(E.irr([-100,100]),0));
test('Большая положительная ВНД',()=>equal(E.irr([-100,2000]),19));
test('Отрицательная ВНД',()=>equal(E.irr([-100,2]),-.98));
test('Поток с двумя корнями ВНД',()=>equal(E.irr([-100,230,-132]),null));
test('Индекс доходности без капвложений не определён',()=>equal(financial([10,20],[0,0]).pi,null));
test('Новый проект без демонстрационных запасов и бурения',()=>{const p=app.blankProject();equal(p.fields[0].layers.length,0);equal(p.econ.ndpiMode,'off');app.setProject(p);equal(app.result().all.oil[0],0);equal(app.econFor('all').npv,0);});
test('Старое сохранение сохраняет календарную базу расчёта',()=>{const p=app.exampleProject();delete p.econ.discountShift;delete p.econ.cutoff;app.normalize(p);equal(p.econ.discountShift,0);equal(p.econ.cutoff,true);});
test('Сдвиг начала за пределы горизонта сохраняет длину программы',()=>{const p=app.exampleProject();app.shiftStart(p,p.year0+40);equal(p.fields[0].layers[0].series.qNew.length,25);equal(totals(p.fields[0].layers[0].series.nExpl),0);});
for (const step of ['obj','res','wells','econ','result','ref','method']) test('Отрисовка HTML: '+step,()=>{app.setProject(app.exampleProject());const screen=app.screen(step);if(['obj','res','wells','econ','result'].includes(step)) equal(screen.includes('aria-current="step"'),true);equal(screen.length>500,true);equal(screen.includes('NaN'),false);});
test('Экспорт: HTML печатного отчёта',()=>{app.setProject(app.exampleProject());equal(app.buildPrint().includes('Прогноз по годам'),true);});

test('Добыча воды: разность жидкости и нефти',()=>{const r=calc(); equal(r.water[0],.25); equal(E.aggregate([r,r],y).water[0],.5);});
test('Восстановление при различной утилизации между пластами',()=>{const a=calc({values:{gasUtil:50,gor:200}}), b=calc({values:{gasUtil:100,gor:100}}); equal(E.aggregate([a,b],y).gasUtil[0],200/3);});
test('Одна и та же физическая модель по календарю: 60 лет',()=>{const Y=Array.from({length:60},(_,i)=>2027+i),r=calc({values:{qNew:0,nExpl:0},history:{enabled:true,activeFund:1,wc:0,qOil:1}},Y); equal(totals(r.oil),21.915);});
test('Дебиты пласта после ограничения совпадают со сводом одного пласта',()=>{const r=calc({reserves:{tiz:.5}}), all=E.aggregate([r],y); for(const k of ['qNew','qL','qLT','qLN','qOT','wcN','wcT']) equal(all[k][0],r[k][0]);});
test('Навигация нового проекта и добавление пласта через обработчики приложения',()=>{app.click({},'bNew');const p=app.project(),f=p.fields[0];equal(f.layers.length,0);app.change({act:'fregion',id:f.id},'irk');app.change({act:'addLayer',id:f.id},app.regionById('irk').formations[0].id);equal(f.layers.length,1);app.click({step:'res'});equal(app.screen('res').includes('ТИЗ'),true);app.change({k:'E.discountShift'},'0.5');equal(p.econ.discountShift,.5);});
test('Excel: файл открывается, сводка и 4 диаграммы присутствуют',()=>{app.setProject(app.exampleProject());app.exportXlsx();const file=app.download(), wb=app.readXlsx(file.bytes);equal(wb.SheetNames.length,9);equal(app.chartCount(file.bytes),4);equal(wb.Sheets['Сводка'].B4.v,Math.round(totals(app.result().all.oil)*10)/10);});
return results;
}
for (const row of run(app)) {
  test(row.name, () => assert.equal(row.status, 'PASS', typeof row.result === 'string' ? row.result : undefined));
}
