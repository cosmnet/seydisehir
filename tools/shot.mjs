// node tools/shot.mjs "<query>" out.png [w] [h]
import p from 'puppeteer-core'
const [,,q='',out='shot.png',w='1280',h='720']=process.argv
const b=await p.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--hide-scrollbars',`--window-size=${w},${h}`],defaultViewport:{width:+w,height:+h}})
const pg=await b.newPage();const log=[]
pg.on('console',m=>{const t=m.text();if(m.type()==='error'||m.type()==='warn'||t.startsWith('[stat]'))log.push(m.type()+': '+t.slice(0,600))});pg.on('pageerror',e=>log.push('PAGEERROR '+(e.stack||e).toString().slice(0,900)))
try{await pg.goto('http://localhost:5199/?noui=1&'+q,{waitUntil:'domcontentloaded',timeout:20000});await pg.waitForFunction('window.__ready===true',{timeout:40000,polling:250})}catch(e){log.push('TIMEOUT '+e.message)}
console.log([...new Set(log)].slice(0,25).join('\n'));console.log(JSON.stringify(await pg.evaluate('window.__stats&&window.__stats()').catch(()=>null)))
await pg.screenshot({path:out});await b.close()
