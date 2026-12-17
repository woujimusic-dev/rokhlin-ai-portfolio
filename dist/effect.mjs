export const defaults = [
  ['Заявки', 1000, 5, 1],
  ['Отчёты', 30, 60, 5],
  ['Поиск ответов', 500, 6, 1]
]
export function estimate(rows, rate, fixed, setup, share) {
  function valid(n,max=1e9) {
    if(!Number.isFinite(n)||n<0||n>max)throw Error('Проверьте значения. Все поля должны быть заполнены, затраты и объёмы не могут быть отрицательными.')
  }
  valid(rate,1e6); valid(fixed); valid(setup); valid(share,100)
  let before=0,after=0
  const lines=rows.map(([name,count,from,to])=>{
    valid(count,1e6);valid(from,10000);valid(to,10000)
    if(!Number.isInteger(count))throw Error('Число операций должно быть целым.')
    before+=count*from
    after+=count*to
    return {name,count,from,to,hours:count*(from-to)/60}
  })
  const hours=(before-after)/60
  const value=hours*rate
  const gross=value>0?value*share/100:value
  const net=gross-fixed
  const year=net*12-setup
  return {lines,hours,before:before/60,after:after/60,value,gross,net,year,roi:setup+fixed*12?100*year/(setup+fixed*12):null,payback:net>0?setup/net:null}
}
export function calculator({root,money,csv,download}){
 const num=(n,k=1)=>n.toLocaleString('ru-RU',{maximumFractionDigits:k})
 const field=(id,desc,val,step=1,max=1e9)=>'<input aria-label="'+desc+'" id="'+id+'" type="number" step="'+step+'" min="0" max="'+max+'" value="'+val+'" required>'
 const head=['Процесс','Раз в месяц','Было, мин','Стало, мин']
 root.innerHTML='<div class="calcform"><div class="process">'+head.map(t=>'<small>'+t+'</small>').join('')+defaults.map(([title,...v],i)=>'<b>'+title+'</b>'+v.map((n,j)=>field('p'+i+j,title+' · '+head[j+1],n,j?'0.1':'1',j?10000:1e6)).join('')).join('')+'</div><div class="costs">'+[['rate','Цена часа, ₽',800],['share','Доля времени с отдачей, %',75],['fixed','Сервисы в месяц, ₽',6000],['setup','Внедрение, ₽',90000]].map(([id,label,n])=>'<label>'+label+field(id,label,n,1,id==='share'?100:1e9)+'</label>').join('')+'</div><button class="link" id="restore">Вернуть пример</button></div><div class="balance"><div id="totals" aria-live="polite"></div><button id="roiCsv" class="btn">Скачать расчёт CSV</button></div>'
 const el=id=>root.querySelector('#'+id)
 const read=id=>el(id).valueAsNumber
 const round=n=>Math.round(n*100)/100
 function update(){
   let t=el('totals')
   try{
    const rows=defaults.map(([title],i)=>[title,...[0,1,2].map(j=>read('p'+i+j))])
    const [rate,fixed,setup,share]=['rate','fixed','setup','share'].map(read)
    const r=estimate(rows,rate,fixed,setup,share)
    const stats=[['Стоимость времени в месяц',money(r.value)],['Эффект в месяц после расходов',money(r.net)],['Окупаемость',r.payback===null?'Не окупается':r.payback===0?'Без вложений':num(r.payback,2)+' мес.'],['ROI за год',r.roi==null?'Нет затрат':num(r.roi)+'%']]
    t.innerHTML='<small>Эффект за первый год</small><strong>'+money(Math.round(r.year))+'</strong><p>'+num(Math.abs(r.hours))+' ч в месяц '+(r.hours>=0?'освободится':'добавится')+'</p>'+stats.map(([a,b])=>'<div><span>'+a+'</span><b>'+b+'</b></div>').join('')
    el('roiCsv').disabled=false
    el('roiCsv').onclick=()=>download('roi.csv',csv([[...head,'Разница, ч'],...r.lines.map(x=>[x.name,x.count,x.from,x.to,round(x.hours)]),[],['Ставка',rate],['Доля, %',share],['Внедрение',setup],['В месяц',fixed],['Стоимость времени',round(r.value)],['Эффект за месяц',round(r.net)],['Первый год',round(r.year)],['ROI, %',r.roi==null?'—':round(r.roi)],['Окупаемость, мес.',r.payback==null?'—':round(r.payback)]]))
   }catch(e){t.textContent=e.message;el('roiCsv').disabled=true}
 }
 root.oninput=update;el('restore').onclick=()=>{root.querySelectorAll('input').forEach(x=>x.value=x.defaultValue);update()};update()
}
