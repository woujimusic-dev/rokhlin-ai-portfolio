export const money=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n)+' ₽'
const norm=s=>s.toLowerCase().replaceAll('ё','е')
const words=s=>norm(s).match(/[a-zа-я0-9]+/g)||[]
// Character n-gram nearest-centroid classifier, fitted on short synthetic requests.
const train={
 'Продажи':['Нужна стоимость разработки сайта заказать лендинг','Интересует внедрение CRM интеграция бота','Хочу купить подписку подобрать тариф цена','Рассчитайте стоимость проекта пришлите коммерческое предложение','Планируем заказать автоматизацию отдела продаж нужен расчет бюджета','Сколько стоит подключение хотим приобрести лицензии','Нужен чат бот для заявок разработка под ключ','Хочу узнать условия покупки системы для компании'],
 'Техподдержка':['Не могу войти в личный кабинет пароль доступ','Ошибка при загрузке документов не работает','Перестали приходить заявки с сайта пропали данные','Бот перестал отвечать не отправляет сообщения','Сбой выгрузки не открывается отчет зависает','Невозможно подключиться к сервису проблема с авторизацией','Помогите восстановить доступ к аккаунту не получается зайти'],
 'Бухгалтерия':['Двойное списание оплаты списали деньги повторно','Не пришел счет на оплату выставить счет реквизиты','Нужны закрывающие документы и акт за месяц','Как получить возврат денег верните средства','Прошу выслать чек платеж не прошел','Оплатили заказ пришлите накладную сверка задолженности бухгалтерия','Оплата картой списалась дважды верните платеж'],
 'Партнёрства':['Предлагаем сотрудничество стать партнером','Хотим обсудить совместный проект коллаборацию','Обмен аудиторией рекламная интеграция','Партнерская программа ваша комиссия для агентств','Предложение о партнерстве хотим продавать ваши продукты']}
function grams(s){let g=new Set;for(let w of words(s))if(w.length>3)for(let k=0;k<w.length-2;k++)g.add(w.slice(k,k+3));return g}
const classes=Object.entries(train).map(([label,rows])=>[label,rows.map(grams)])
function classify(text){
 const v=grams(text),scores=classes.map(([name,docs])=>{
 const sim=docs.map(d=>[...v].filter(x=>d.has(x)).length/Math.sqrt(Math.max(1,v.size*d.size))).sort((a,b)=>b-a)
 return {name,score:sim[0]+sim[1]*.45}})
 scores.sort((a,b)=>b.score-a.score)
 return scores[0].score>=.155&&scores[0].score>scores[1].score*1.12?scores[0].name:'Ручная проверка'
}
export function lead(text){
 if(!text.trim())throw Error('Введите текст заявки.')
 const s=norm(text),email=s.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0],tg=s.match(/(?:^|\s)(@[a-z]\w{3,31})\b/i)?.[1],phone=s.match(/(?:\+7|8)(?:[ ()-]*\d){10}(?!\d)/)?.[0]
 const contact=email||tg||phone||''
 const m=s.replaceAll('\u00a0',' ').match(/(\d+(?:[ ]\d{3})*(?:[.,]\d+)?)\s*(тыс(?:яч[иу]?)?|к|млн|миллион[аов]*)?\.?\s*(?:₽|руб|р\.|(?<=тыс|млн|к)(?![а-яa-z]))/u)
 const budget=m?Math.round(Number(m[1].replace(/ /g,'').replace(',','.'))*(m[2]?m[2].startsWith('м')?1e6:1000:1)):null
 const deadline=s.match(/(?:до|к|на)\s+\d{1,2}(?:\.\d{1,2}(?:\.\d{2,4})?|\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря))|(?:за|через|в течение)\s+\d+\s+(?:дн[еяй]+|недел[ьюия]|месяц[аев]*)|(?:на |к )?завтра|сегодня/)?.[0]||''
 const type=classify(s),sale=type==='Продажи'
 const urgent=/срочно|сегодня|завтра|перестал|не работает|не приходят|дважды|повторно/.test(s.replace(/не срочно/g,''))
 const priority=urgent?'Срочный':type==='Ручная проверка'?'Уточнить':sale&&budget>=100000&&contact?'Высокий':'Обычный'
 const request={'Продажи':'Для расчёта уточните, пожалуйста, какой результат вы хотите получить'+(!budget?', какой бюджет планируете':'')+(!deadline?' и к какому сроку':'')+'.','Техподдержка':'Уточните, пожалуйста, когда появилась проблема и на каком шаге её можно повторить. Если есть сообщение об ошибке, пришлите его текст без личных данных.','Бухгалтерия':'Для сверки подскажите номер заказа и дату операции. Реквизиты карты присылать не нужно.','Партнёрства':'Пришлите, пожалуйста, короткое описание формата сотрудничества и вашей аудитории.','Ручная проверка':'Расскажите, пожалуйста, подробнее, какую задачу нужно решить.'}[type]
 return {type,contact,budget,deadline,priority,reply:'Здравствуйте! '+request+(contact?'':' Как с вами лучше связаться?'),text:text.trim(),stage:'Новая'}
}
export function csv(rows){return '\uFEFF'+rows.map(row=>row.map(v=>{let s=String(v??'');if(typeof v!=='number'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(';')).join('\r\n')}
export function parseCSV(s){
 s=s.replace(/^\uFEFF/,'').trim();let rows=[],r=[],f='',q=false,sep=[';','\t',','].sort((a,b)=>s.split('\n')[0].split(b).length-s.split('\n')[0].split(a).length)[0]
 for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){f+='"';i++}else q=!q}
 else if(!q&&(c===sep||c==='\n')){r.push(f.trim());f='';if(c==='\n'){rows.push(r);r=[]}}
 else f+=c
 if(rows.length>10000||r.length>100)throw Error('До 10 000 строк и 100 столбцов.')}
 if(q)throw Error('Незакрытые кавычки в CSV.');return [...rows,[...r,f.trim()]]
}
export const example=[['Месяц','Канал','Выручка','Расходы'],['2026-09','Сайт',240000,160000],['2026-09','Партнёры',160000,94000],['2026-09','Реклама',140000,103000],['2026-10','Сайт',285000,182000],['2026-10','Партнёры',175000,95000],['2026-10','Реклама',170000,121000],['2026-11','Сайт',315000,193000],['2026-11','Партнёры',190000,101000],['2026-11','Реклама',174000,182000]]
export function report(data){
 const rows=data.filter(r=>r.some(c=>String(c??'').trim()))
 if(rows.length<2||rows.length>10001)throw Error('Добавьте заголовки и от 1 до 10 000 строк продаж.')
 const headers=rows[0].map(x=>norm(String(x).trim())),idx=[['месяц','период','дата','month','date'],['канал','категория','товар','channel','product'],['выручка','доход','продажи','revenue','sales'],['расходы','затраты','себестоимость','cost','costs']].map(names=>headers.findIndex(h=>names.includes(h)))
 if(idx.includes(-1))throw Error('Нужны столбцы «Месяц», «Канал», «Выручка», «Расходы». Скачайте пример ниже.')
 let byMonth=new Map()
 for(let i=1;i<rows.length;i++){
 let [time,ch,...vals]=idx.map(j=>String(rows[i][j]??'').trim())
 if(/^\d{5}$/.test(time)&&+time>20000&&+time<95000)time=new Date((+time-25569)*864e5).toISOString().slice(0,7)
 time=time.replace(/^(?:\d{2}[./])?(\d{2})[./](\d{4})$/,'$2-$1').replace(/^(\d{4}-\d\d)-\d\d.*$/,'$1')
 if(!/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(time)||!ch)throw Error('Строка '+(i+1)+'. Проверьте канал и месяц (ГГГГ-ММ).')
 const [rev,cost]=vals.map(v=>{let n=v.replace(/[\s₽]/g,'').replace(',','.');if(!/^-?\d+(\.\d{1,2})?$/.test(n)||Math.abs(+n)>1e12)throw Error('Строка '+(i+1)+'. Проверьте суммы в рублях.');return Math.round(+n*100)/100})
 if(!byMonth.has(time))byMonth.set(time,{time,rev:0,cost:0,profit:0,channels:new Map})
 let m=byMonth.get(time);if(!m.channels.has(ch))m.channels.set(ch,{ch,rev:0,cost:0,profit:0})
 for(let obj of [m,m.channels.get(ch)]){obj.rev+=rev;obj.cost+=cost;obj.profit=Math.round((obj.rev-obj.cost)*100)/100}
 }
 const months=[...byMonth.values()].sort((a,b)=>a.time.localeCompare(b.time)),last=months.at(-1),prev=months.at(-2)
 const delta=prev?last.profit-prev.profit:null
 let changes=[...new Set([...last.channels.keys(),...prev?.channels.keys()||[]])].map(ch=>({ch,diff:(last.channels.get(ch)?.profit||0)-(prev?.channels.get(ch)?.profit||0)})).sort((a,b)=>a.diff-b.diff)
 let worst=changes[0],best=changes.at(-1),cue=prev?(delta<0?worst:best):worst
 const lines=[prev?'Прибыль '+(delta<0?'снизилась на '+money(-delta):delta>0?'выросла на '+money(delta):'не изменилась')+' по сравнению с '+prev.time+'.':'Для сравнения добавьте второй месяц.']
 if(prev&&cue.diff)lines.push('Наибольший вклад в '+(cue.diff<0?'снижение':'рост')+' — «'+cue.ch+'» ('+(cue.diff>0?'+':'')+money(cue.diff)+').')
 for(let x of [...last.channels.values()].filter(x=>x.profit<0).slice(0,3))lines.push('Проверьте «'+x.ch+'». Расходы превысили выручку на '+money(-x.profit)+'.')
 return {months,last,prev,delta,lines,count:rows.length-1}
}

export const handbook='Доставка\nПо Москве доставка занимает 2 рабочих дня и стоит 450 ₽. При заказе от 10 000 ₽ доставка по Москве бесплатная.\nВ регионы отправляем заказы за 5–7 рабочих дней. Стоимость доставки по России рассчитывается при оформлении.\n\nВозврат\nВернуть товар можно в течение 30 дней после получения. Для возврата заполните форму в личном кабинете и приложите номер заказа.\n\nДокументы\nЗакрывающие документы отправляем через ЭДО до 5-го числа следующего месяца.\n\nОптовые скидки\nПри заказе от 50 штук скидка составляет 10%. Для заказа от 100 штук действует скидка 15%.'
const stop=new Set(words('а на и от с в во да как какой какая какие каких за по перед через можно нужно надо мой мне для при до я из чтобы ли к у вы сколько стоит когда где дней день после это чем что или мы будет будут о об чтобы получить есть нас вас он их этот этой такой пожалуйста расскажите подскажите'))
const groups=[/^(москв|мск$)/,/^(регион|росси|област|город)/,/^(достав|привез|отправк|вез|привоз)/,/^(возврат|верну|возвращ|сдать)/,/^(оплат|платеж|платить|платим)/,/^(скид|опт)/,/^(документ|акт$|закрывающ|эдо)/,/^(отпуск|отдых)/,/^(удален|дистанц)/,/^(парол|доступ)/,/^(заявк|запрос)/,/^(бесплат|бесплатн)/,/^(график|режим|расписан)/,/^(телефон|позвон|контакт)/]
const terms=s=>[...new Set(words(s).filter(x=>!stop.has(x)).map(w=>{const n=groups.findIndex(r=>r.test(w));return n===-1?(w.length<=4?w:w.replace(/(иями|ами|ями|ому|ему|ого|его|ить|ать|ять|ется|ться|ают|яют|ов|ев|ам|ом|ем|ой|ая|ые|ый|ий|их|ах|ях|ие|ую|ое|а|и|ы|у|е|о|я|ю)$/,'')):'~'+n}))]
// Extractive search. No document text is executed or sent to a service.
export function answer(doc,q){
 if(!q.trim())throw Error('Напишите вопрос.')
 if(!doc.trim())throw Error('Добавьте текст документа.')
 const parts=[];let title=''
 for(let raw of doc.split(/\r?\n/)){
 let line=raw.trim();if(!line)continue
 if((line.startsWith('#')||line.length<55&&!/[.!?;\d]/.test(line))&&doc.includes('\n')&&doc.trim().split('\n').some(l=>l.trim().length>54)){title=line.replace(/^#+\s*/,'');continue}
 for(const text of line.match(/.{1,450}(?:\s+|$)|.{1,450}/g)||[]){let tags=terms(text);parts.push({title,text:text.trim(),tags,all:new Set([...terms(title),...tags])})}
 }
 const query=terms(q);if(!query.length||!parts.length)return null
 const weights=query.map(t=>Math.log(1+(parts.length+.5)/(.5+parts.filter(p=>p.all.has(t)).length)))
 for(let p of parts){let score=0,hit=0;query.forEach((t,i)=>{if(p.all.has(t)){hit++;score+=weights[i]*(p.tags.includes(t)?1.35:1)}})
 p.score=score/(1+0.006*p.tags.length);p.hit=hit}
 const top=parts.sort((a,b)=>b.score-a.score)[0]
 if(!top.hit||top.hit/query.length<.5||query.some(t=>/^\d+$/.test(t)&&!top.all.has(t)))return null
 return {text:top.text,title:top.title,hit:top.hit}
}
