// Optional real-browser smoke test. Install Playwright + its Chromium locally.
// node Tests/visual.cjs [path-to-screenshot-directory]
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
let chromium;
try{({chromium}=require('playwright'))}catch(e){
 console.log('SKIP · Playwright is not installed. Run npm install playwright and npx playwright install chromium.');process.exit(0)
}
const root=path.resolve(__dirname,'../Content/Valley');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.ogg':'audio/ogg'};
(async()=>{
 let browser;
 try{browser=await chromium.launch({headless:true})}catch(e){
  if(/executable doesn.t exist|browser executable|install.*browser/i.test(String(e))){console.log('SKIP · Chromium executable is unavailable. Install with npx playwright install chromium.');return}
  throw e
 }
 const server=http.createServer((req,res)=>{
  try{
   let n=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(n===root)n=path.join(root,'index.html');
   assert(n.startsWith(root+path.sep),'path outside game');
   const bytes=fs.readFileSync(n);res.writeHead(200,{'Content-Type':mime[path.extname(n)]||'application/octet-stream'});res.end(bytes)
  }catch(e){res.writeHead(404);res.end()}
 });
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let base='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  page.setDefaultTimeout(120000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const out=process.argv[2]?path.resolve(process.argv[2]):null;
  for(let mode of ['battle','realm']){
   await page.goto(base+'/?mode='+mode,{waitUntil:'load'});
   await page.waitForFunction(()=>document.getElementById('landscape3D')?.width>=1920&&document.getElementById('landscape3D')?.height>=1080);
   await page.waitForFunction(()=>typeof M==='object'&&M.count()>1000);
   const status=await page.evaluate(()=>({w:document.getElementById('landscape3D').width,h:document.getElementById('landscape3D').height,triangles:M.count(),software:view3.software,frame:now,camps:raidCamps(s).length}));
   assert(status.triangles>1000&&status.w>=1920&&status.h>=1080);
   if(mode==='realm'){assert(status.camps>=25);await page.keyboard.press('g');assert(await page.evaluate(()=>panel==='raids'))}
   else{await page.keyboard.press('Space');await page.waitForFunction(()=>animClock>.15)}
   if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,mode+'.png')})}
   assert.deepEqual(errors,[]);console.log('PASS · '+mode+' real Chromium scene: '+JSON.stringify(status))
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1})
