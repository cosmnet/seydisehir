// node tools/tour.mjs outPrefix '[[x,z,yaw,pitch,h,"day"],...]' [only]  — loads once, many views
import p from 'puppeteer-core'
const [,,out,js,only]=process.argv,V=JSON.parse(js)
const b=await p.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--hide-scrollbars'],defaultViewport:{width:1280,height:720}})
const pg=await b.newPage(),log=new Set();pg.on('console',m=>{if(['error','warn'].includes(m.type()))log.add(m.type()+': '+m.text().slice(0,500))});pg.on('pageerror',e=>log.add('PAGEERROR '+String(e.stack||e).slice(0,600)))
const t0=Date.now();try{await pg.goto('http://localhost:5199/?noui=1'+(only?'&only='+only:'')+(process.env.Q||''),{waitUntil:'domcontentloaded'});await pg.waitForFunction('window.__ready===true',{timeout:45000,polling:200})
console.log('load',Date.now()-t0,'ms');let i=0
for(const [x,z,yaw,pitch=3,h=1.7,t='day'] of V){i++;await pg.evaluate(async(x,z,yaw,pitch,h,t)=>{const g=window.__g;if(g.t!==t){await g.setTime(t);g.t=t}Object.assign(g.P,{x,z,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180,vx:0,vz:0,fly:h>3,y:g.ctx.H(x,z)+(h>3?h:h-1.7)});for(let k=0;k<500;k++){g.ctx.budget=80;for(const[,m]of g.mods)try{m.update?.(.016,g.P)}catch(e){}if(!g.ctx.managers.some(m=>m.pending))break;if(k%5==0)await new Promise(r=>setTimeout(r))}await new Promise(r=>setTimeout(r,900))},x,z,yaw,pitch,h,t)
const s=await pg.evaluate('JSON.stringify(window.__stats())');console.log(i,s);await pg.screenshot({path:`${out}_${i}.jpg`,type:'jpeg',quality:88})}}catch(e){log.add('ERR '+e.message)}
console.log([...log].slice(0,15).join('\n'));await b.close()
