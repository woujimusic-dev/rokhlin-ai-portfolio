import {calculator} from './effect.mjs'
import './art.mjs'
import {lead,example,report,parseCSV,csv,money,answer,handbook} from './core.mjs'
import {sheet} from './excel.mjs'
const $=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dlg=$('demo'),area=$('tool')
const bind=(id,fn)=>$(id).onclick=fn
const action=(id,label,style='btn primary')=>'<button class="'+style+'" id="'+id+'">'+label+'</button>'
const chips=arr=>'<div class="row">'+arr.map((x,i)=>action('ex'+i,x,'chip')).join('')+'</div>'
function view(title,intro,form,result,info,after=''){
 $('modalName').textContent=title
 area.innerHTML='<p>'+intro+'</p><div class="cols"><div>'+form+'<div role="status" id="status" class="notice"></div></div><div class="pane" aria-live="polite" id="result">'+result+'</div></div>'+after+'<details><summary>Как это работает</summary><p>'+info+'</p><p>Учебная демонстрация. Обработка выполняется в браузере без передачи данных внешним сервисам. После обновления страницы данные сбрасываются.</p></details>'
}
function note(s='',err=false){$('status').textContent=s;$('status').className='notice'+(err?' error':'')}
function download(name,data,kind='text/csv;charset=utf-8'){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([data],{type:kind}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
const sampleLeads=['Здравствуйте! Нужен чат-бот для приёма заявок на сайте. Бюджет 150 000 ₽, запустить до 20 мая. Пишите на demo@example.org.','Второй день не приходят заявки с сайта. Вчера всё работало, помогите срочно!','У нас дважды списали оплату за подписку. Просьба проверить платёж. Ответьте на billing@example.org.']
let deals=[]
function leads(){
 view('Разбор заявок','Вставьте сообщение клиента. Проверьте карточку, поправьте ответ и добавьте обращение в демо-CRM.',
 '<label for="message">Сообщение клиента</label><textarea rows="6" maxlength="4000" id="message"></textarea>'+chips(['Продажа','Проблема','Платёж'])+action('run','Разобрать заявку')+'<p class="muted below">Письма клиентам не отправляются.</p>','',
 'Локальная модель сопоставляет тройки букв с примерами обращений четырёх отделов по косинусному сходству. Если оценки близки, нужен ручной разбор. Правила извлекают контакт, срок, бюджет в рублях и подставляют подходящий шаблон ответа. Приоритет зависит от срочности и бюджета. Реестр можно импортировать в CRM через CSV.','<div id="crm"></div>')
 function list(){
 $('crm').innerHTML='<div class="row"><h3>Демо-CRM · '+deals.length+'</h3>'+(deals.length?action('export','Скачать CSV','link')+action('reset','Очистить','link'):'')+'</div>'+deals.map((l,i)=>'<div class="item"><strong>'+esc(l.type)+' · '+esc(l.contact||'Без контакта')+'</strong><select aria-label="Статус заявки '+(i+1)+'" id="stage'+i+'">'+['Новая','В работе','Закрыта'].map(s=>'<option '+(l.stage===s?'selected':'')+'>'+s+'</option>').join('')+'</select><p>'+esc(l.text.slice(0,200))+'</p></div>').join('')
 if(!deals.length)return
 deals.forEach((l,i)=>$('stage'+i).onchange=e=>l.stage=e.target.value)
 bind('reset',()=>{if(confirm('Очистить список заявок в этой вкладке?')){deals=[];list();note('Список очищен.')}})
 bind('export',()=>download('leads.csv',csv([['Отдел','Контакт','Сумма','Срок','Приоритет','Сообщение','Черновик','Статус'],...deals.map(x=>[x.type,x.contact,x.budget,x.deadline,x.priority,x.text,x.reply,x.stage])])))
 }
 function run(){
 note()
 try{
 const l=lead($('message').value)
 $('result').innerHTML='<h3>Карточка обращения</h3><dl>'+[['Отдел',l.type],['Приоритет',l.priority],['Контакт',l.contact],['Бюджет',l.budget!=null?money(l.budget):''],['Срок',l.deadline]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v||'Уточнить')+'</dd>').join('')+'</dl><label for="reply">Черновик ответа</label><textarea id="reply" rows="4">'+esc(l.reply)+'</textarea><div class="row">'+action('save','Добавить в CRM','btn')+'</div><p class="notice" role="status" id="saved"></p>'
 const target=$('result'),current=target.firstElementChild
 import('./llm.mjs?v=4').then(({attachModel})=>{if(target.isConnected&&target.firstElementChild===current)attachModel(target,()=>({text:l.text,type:l.type}))}).catch(()=>{})
 bind('save',()=>{
 if(deals.some(d=>d.text===l.text)){$('saved').textContent='Такое сообщение уже есть в списке.';return}
 l.reply=$('reply').value;deals.unshift(l);list();$('saved').textContent='Добавлено в демо-CRM. Реестр можно скачать ниже.'})
 }catch(e){note(e.message,true);$('result').textContent='Жду заявку.'}}
 bind('run',run);$('message').oninput=()=>{$('result').textContent='Нажмите «Разобрать заявку», чтобы обновить карточку.';note()}
 sampleLeads.forEach((s,i)=>bind('ex'+i,()=>{$('message').value=s;run()}))
 $('message').value=sampleLeads[0];run();list()
}
function sales(){
 const sample=example.map(r=>r.join(';')).join('\n')
 view('Аналитик продаж','Загрузите Excel или измените цифры в примере. Аналитик сравнит два последних периода и найдёт убыточные каналы.',
 '<label for="book">Первый лист XLSX или CSV · до 2 МБ</label><input id="book" type="file" accept=".xlsx,.csv"><div class="row"><a class="link" href="sales.xlsx" download>Скачать пример Excel</a>'+action('reset','Вернуть пример','link')+'</div><label for="raw">Данные продаж в рублях</label><textarea id="raw" rows="9" spellcheck="false" maxlength="2000000"></textarea><div class="row">'+action('run','Пересчитать')+'</div>','',
 'Группирую строки по месяцам и каналам. Прибыль равна выручке за вычетом указанных расходов. Маржа — доля прибыли в выручке. Вклад канала — изменение его прибыли между двумя последними доступными месяцами. Новый или исчезнувший канал в отсутствующем периоде учитывается с нулём. Используйте сопоставимые полные периоды. Читаю до 10 000 строк, для формул нужны сохранённые значения.')
 function render(data){
 const r=report(data),m=r.last,values=r.months.slice(-6),max=Math.max(...values.map(v=>Math.abs(v.profit)),1)
 $('result').innerHTML='<h3>Итоги за '+m.time+'</h3><div class="stats">'+[['Выручка',money(m.rev)],['Прибыль',money(m.profit)],['Маржа',m.rev>0?(100*m.profit/m.rev).toFixed(1)+'%':'—']].map(([k,v])=>'<div class="stat"><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div><b>Прибыль по месяцам</b>'+values.map(v=>'<div class="chart">'+v.time+'<div><div class="meter '+(v.profit<0?'negative':'')+'" style="width:'+100*Math.abs(v.profit)/max+'%"></div></div>'+money(v.profit)+'</div>').join('')+'<div class="item"><b>Что проверить</b><p>'+r.lines.map(esc).join(' ')+'</p></div>'+[...m.channels.values()].slice(0,8).map(x=>'<div class="row"><span>'+esc(x.ch)+'</span><b>'+money(x.profit)+'</b></div>').join('')+action('save','Скачать отчёт CSV','btn')
 bind('save',()=>download('report.csv',csv([['Месяц','Канал','Выручка','Расходы','Прибыль'],...r.months.flatMap(m=>[...m.channels.values()].map(x=>[m.time,x.ch,x.rev,x.cost,x.profit]))])))
 note('Обработано строк: '+r.count+'. Периодов: '+r.months.length+'.')
 }
 function bad(e){note(e instanceof RangeError?'Проверьте формат книги.':e.message,true);$('result').textContent='Исправьте данные и повторите расчёт.'}
 function run(){try{render(parseCSV($('raw').value))}catch(e){bad(e)}}
 bind('run',run)
 $('raw').oninput=()=>{note();$('result').textContent='Данные изменились. Нажмите «Пересчитать».'}
 bind('reset',()=>{$('book').value='';$('raw').value=sample;run()})
 $('book').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 const field=$('raw');note('Читаю таблицу…');$('result').textContent='Подготовка отчёта…'
 try{
 if(f.size>2e6)throw Error('Максимальный размер файла — 2 МБ.')
 const data=/\.xlsx$/i.test(f.name)?await sheet(await f.arrayBuffer()):parseCSV(await f.text())
 if(field!==$('raw')||e.target.files[0]!==f)return
 field.value=csv(data).slice(1);render(data)
 }catch(err){if(field===$('raw')){field.value='';bad(err)}}}
 $('raw').value=sample;run()
}
function docs(){
 const qs=['Сколько стоит доставка по Москве?','Как вернуть товар?','Когда отправляют закрывающие документы?','Есть ли рассрочка?']
 view('База знаний','Задайте вопрос по правилам учебного магазина или замените их своим текстом. В ответе будет цитата, которую можно проверить.',
 '<label for="source">Исходный документ</label><textarea rows="11" maxlength="80000" id="source"></textarea><div class="row">'+action('reset','Вернуть пример','link')+'</div><label for="file">Загрузить TXT или Markdown · до 80 000 знаков</label><input id="file" type="file" accept=".txt,.md">','<label for="q">Ваш вопрос</label><input id="q" maxlength="350">'+chips(['Доставка','Возврат','Документы','Рассрочка'])+action('run','Найти ответ')+'<div id="answer" class="below" role="status"></div>',
 'Поиск учитывает русские окончания, частые синонимы и редкость слов в документе. Заголовки задают тему раздела. Показываю наиболее близкий фрагмент дословно. Если совпадений мало, предлагаю уточнить запрос. Для удобства разделяйте абзацы переносами строк. Модель не дописывает факты за автора.')
 const src=$('source'),input=$('q'),out=$('answer')
 function run(){note();try{let a=answer(src.value,input.value);out.innerHTML=a?'<b>Цитата из документа</b><blockquote>'+esc(a.text)+'</blockquote><p class="muted">Источник — '+esc(a.title||'исходный текст')+'</p>'+action('locate','Показать в тексте','link'):'Не нашёл подтверждения в документе. Попробуйте уточнить вопрос или добавить нужный раздел.'
 if(a)bind('locate',()=>{let start=src.value.indexOf(a.text);src.focus();src.setSelectionRange(start,start+a.text.length);src.scrollTop=src.scrollHeight*start/src.value.length-35})
 }catch(e){out.textContent=e.message}}
 qs.forEach((q,i)=>bind('ex'+i,()=>{input.value=q;run()}))
 bind('run',run);input.onkeydown=e=>{if(e.key==='Enter')run()}
 src.oninput=input.oninput=()=>{out.textContent='';note()}
 $('file').onchange=async e=>{let f=e.target.files[0];if(!f)return
 if(f.size>320000)return note('Документ слишком большой.',true)
 const s=await f.text();if(src!==$('source'))return
 if(s.length>80000||!s.trim()||s.includes('\0'))return note('Нужен непустой текст UTF-8 до 80 000 знаков.',true)
 src.value=s;input.value='';out.textContent='';note('Документ загружен. Задайте вопрос.')}
 function reset(){src.value=handbook;input.value=qs[0];$('file').value='';run()}bind('reset',reset);reset()
}
calculator({root:$('calc'),money,csv,download})
const routes={leads,sales,docs}
function route(){
 const id=location.hash.slice(1)
 if(Object.hasOwn(routes,id)){routes[id]();if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
 else if(dlg.open)dlg.close()
}
bind('close',()=>dlg.close())
dlg.onclose=()=>{if(Object.hasOwn(routes,location.hash.slice(1)))history.replaceState(null,'','#projects');area.replaceChildren()}
window.addEventListener('hashchange',route);route()

