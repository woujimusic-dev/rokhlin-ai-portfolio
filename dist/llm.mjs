import {decision,grammar,localPrompt} from './qwen-recommend.mjs?v=4'
const modelURL='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf'
const expected='74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db'
const bytes=491400032
let engine,busy=false
async function load(file,show){
 let blob=file,cache
 if(!blob){
  try{cache=await caches.open('rokhlin-qwen-01');blob=await (await cache.match(modelURL))?.blob()}catch{}
 }
 if(!blob){
  const res=await fetch(modelURL,{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(600000)})
  if(!res.ok)throw Error('download')
  const reader=res.body.getReader(),chunks=[]
  let n=0
  for(;;){let {done,value}=await reader.read();if(done)break
   n+=value.length;if(n>bytes)throw Error('size')
   chunks.push(value);show('Загружаю Qwen · '+Math.floor(100*n/bytes)+'%')}
  blob=new Blob(chunks)
 }
 show('Проверяю файл модели…')
 if(blob.size!==bytes)throw Error('size')
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
 if(hash!==expected){await cache?.delete(modelURL);throw Error('hash')}
 if(cache)try{await cache.put(modelURL,new Response(blob))}catch{}
 show('Запускаю модель на устройстве…')
 const {Wllama}=await import('./wllama.mjs?v=4')
 const local=new Wllama({'single-thread/wllama.wasm':new URL('./wllama.wasm?v=4',import.meta.url).href},{suppressNativeLog:true,logger:{log(){},debug(){},warn(){},error(){}}})
 await local.loadModel([blob],{n_ctx:1536,n_threads:1,n_batch:128})
 engine=local
}
export function attachModel(target,context){
 const panel=document.createElement('details')
 panel.className='llm'
 panel.innerHTML='<summary>Эксперимент: сравнить с Qwen 2.5</summary><p class="muted">Qwen предлагает только отдел и может ошибаться. Это демонстрация, а не автоматическое решение: карточка не меняется, клиенту ничего не отправляется. Нажатие «Загрузить» скачает 491 МБ с Hugging Face; для ноутбука или компьютера. Текст заявки обрабатывается в браузере.</p><div class="row"><button class="btn primary" type="button"></button></div><details><summary>Использовать загруженный файл модели</summary><p>Нужен <a class="link" href="'+modelURL+'" rel="noreferrer" target="_blank">Qwen2.5-0.5B-Instruct Q4_K_M</a>. Перед запуском проверяется SHA-256.</p><input type="file" accept=".gguf" aria-label="Локальный файл Qwen"></details><p role="status" class="notice"></p><div class="draft"></div>'
 target.append(panel)
 const btn=panel.querySelector('button'),msg=panel.querySelector('[role=status]'),out=panel.querySelector('.draft'),file=panel.querySelector('input')
 const show=s=>{msg.textContent=s}
 const label=()=>{btn.textContent=engine?'Сравнить отделы':file.files[0]?'Проверить с локальным файлом':'Загрузить Qwen и проверить'}
 label();file.onchange=label
 btn.onclick=async()=>{
 if(busy)return show('Модель уже проверяет заявку. Повторите после завершения.')
 const {text,type}=context()
 const prompt=localPrompt(text)
 if(!prompt)return show('Сначала разберите заявку.')
 busy=true;btn.disabled=true;out.textContent=''
 try{
 if(!engine)await load(file.files[0],show)
 if(!panel.isConnected)return
 show('Модель проверяет отдел…')
 const raw=await engine.createCompletion(prompt,{nPredict:1,sampling:{temp:0,grammar},stopTokens:[151645,151643]})
 if(!panel.isConnected)return
 const result=decision(raw,type)
 if(result.route)out.textContent='Предложение Qwen: '+result.route+'. Основной разбор: '+type+'.'
 show(result.summary)
 }catch(e){show(['hash','size'].includes(e.message)?'Файл не совпадает с версией Qwen. Карточка не изменилась.':'Qwen не запустилась. Проверьте соединение и память или выберите файл модели. Основной разбор работает отдельно.')}
 finally{busy=false;btn.disabled=false;label()}
 }
}
