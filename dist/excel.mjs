// Read only the first worksheet. Ignore links, scripts, formulas without cached values and embedded objects.
export async function sheet(bytes){
 const dv=new DataView(bytes),u16=n=>dv.getUint16(n,true),u32=n=>dv.getUint32(n,true),dec=new TextDecoder()
 const fail=()=>{throw Error('Не удалось прочитать книгу. Сохраните первый лист как XLSX или CSV без пароля.')}
 let e=bytes.byteLength-22
 while(e>=0&&e>bytes.byteLength-66000&&u32(e)!==0x06054b50)e--
 if(e<0||u32(e)!==0x06054b50||u16(e+10)>500)fail()
 const entries=new Map()
 for(let p=u32(e+16),i=0;i<u16(e+10);i++){
 if(u32(p)!==0x02014b50)fail()
 const name=dec.decode(new Uint8Array(bytes,p+46,u16(p+28)))
 entries.set(name,{pos:u32(p+42),method:u16(p+10),len:u32(p+20)})
 p+=46+u16(p+28)+u16(p+30)+u16(p+32)}
 let limit=6500000
 async function xml(name){
 const z=entries.get(name);if(!z||![0,8].includes(z.method))fail()
 const start=z.pos+30+u16(z.pos+26)+u16(z.pos+28)
 let stream=new Blob([bytes.slice(start,start+z.len)]).stream()
 if(z.method)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
 const reader=stream.getReader();let items=[]
 while(true){let {done,value}=await reader.read();if(done)break
 limit-=value.length;if(limit<0){reader.cancel();throw Error('Слишком большая книга. Выгрузите до 10 000 строк в CSV.')}items.push(value)}
 const s=await new Blob(items).text()
 if(/<!DOCTYPE|<!ENTITY/i.test(s))fail()
 let root=new DOMParser().parseFromString(s,'application/xml');if(root.querySelector('parsererror'))fail()
 return root}
 const wb=await xml('xl/workbook.xml'),id=wb.getElementsByTagNameNS('*','sheet')[0]?.getAttribute('r:id')
 const rel=await xml('xl/_rels/workbook.xml.rels'),ref=Array.from(rel.getElementsByTagNameNS('*','Relationship')).find(x=>x.getAttribute('Id')===id)?.getAttribute('Target')
 if(!ref)fail()
 const path=ref.startsWith('/')?ref.slice(1):'xl/'+ref
 if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))fail()
 const strings=entries.has('xl/sharedStrings.xml')?Array.from((await xml('xl/sharedStrings.xml')).getElementsByTagNameNS('*','si'),e=>e.textContent):[]
 const data=await xml(path),rows=[]
 for(let row of data.getElementsByTagNameNS('*','row')){
 let out=[]
 for(let c of row.getElementsByTagNameNS('*','c')){
 const name=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
 if(!name||name.length>2)continue
 const n=[...name].reduce((v,x)=>v*26+x.charCodeAt(0)-64,0)-1
 if(n>=100)continue
 const type=c.getAttribute('t'),v=c.getElementsByTagNameNS('*','v')[0]?.textContent??''
 out[n]=type==='s'?strings[+v]:type==='inlineStr'?c.textContent:v}
 rows.push(out)}
 return rows
}
