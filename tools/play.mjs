import p from 'puppeteer-core'
const out=process.argv[2];const b=await p.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'],defaultViewport:{width:1440,height:810}})
const pg=await b.newPage(),log=new Set();pg.on('console',m=>{if(['error'].includes(m.type()))log.add(m.text().slice(0,400))});pg.on('pageerror',e=>log.add('PAGEERROR '+String(e.stack||e).slice(0,500)))
await pg.goto('http://localhost:5199/');await pg.waitForFunction('window.__ready===true',{timeout:45000});const S=ms=>new Promise(r=>setTimeout(r,ms))
const pos=()=>pg.evaluate(()=>{const P=__g.P;return[+P.x.toFixed(2),+P.z.toFixed(2),+P.y.toFixed(2),Math.round(P.yaw*57.3)]})
await pg.click('#go');await S(500);console.log('start',await pos(),'lock',await pg.evaluate(()=>!!document.pointerLockElement))
await pg.keyboard.down('KeyW');await S(2000);console.log('walk 2s',await pos());await pg.keyboard.down('ShiftLeft');await S(6000);await pg.keyboard.up('ShiftLeft');await pg.keyboard.up('KeyW');console.log('run into station',await pos(),'fps',await pg.evaluate('window.__fps'))
await pg.screenshot({path:out+'_hud.jpg',type:'jpeg',quality:88})
// run along boulevard 10s north
await pg.evaluate(()=>{Object.assign(__g.P,{x:9.5,z:-40,yaw:0,pitch:.03})});await pg.evaluate(()=>{window.__ft=[];let l=performance.now();const f=()=>{const n=performance.now();__ft.push(n-l);l=n;window.__ft.length<900&&requestAnimationFrame(f)};f()})
await pg.keyboard.down('ShiftLeft');await pg.keyboard.down('KeyW');await S(9000);await pg.keyboard.up('KeyW');await pg.keyboard.up('ShiftLeft')
console.log('boulevard',await pos(),await pg.evaluate(()=>{const a=__ft.slice(5).sort((x,y)=>x-y);return{n:a.length,med:a[a.length>>1],p95:a[a.length*.95|0],max:a.at(-1)}}))
// wall test: run into nearest building from 6 directions
console.log('walls',await pg.evaluate(()=>{const c=__g.ctx;let bad=0,n=0;for(const b of c.data.buildings.filter(b=>!b.noCollide&&Math.hypot(b.cx,b.cz)<700).slice(0,400)){for(let a=0;a<6;a++){const q={x:b.cx+Math.cos(a)*40,z:b.cz+Math.sin(a)*40};if(c.buildingAt(q.x,q.z))continue;for(let i=0;i<220;i++){const dx=b.cx-q.x,dz=b.cz-q.z,l=Math.hypot(dx,dz)||1;q.x+=dx/l*.2;q.z+=dz/l*.2;c.collide(q,.36)}n++;const h=c.buildingAt(q.x,q.z);if(h&&!h.noCollide)bad++}}return{n,bad}}))
const pl=await pg.evaluate(async()=>{const m=await import('/src/hud.js');return m.PLACES});for(const[n,x,z]of pl){await pg.evaluate((x,z)=>__g.teleport(x,z,'t'),x,z);await S(250);const r=await pg.evaluate(()=>{const P=__g.P,b=__g.ctx.buildingAt(P.x,P.z);return[+P.x.toFixed(0),+P.z.toFixed(0),b?'IN BUILDING':'ok']});console.log(n,r.join(' '))}
await pg.keyboard.press('KeyM');await S(500);await pg.screenshot({path:out+'_map.jpg',type:'jpeg',quality:85});console.log([...log].join('\n'));await b.close()
