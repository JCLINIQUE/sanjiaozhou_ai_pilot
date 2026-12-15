const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),sharp=require('./dependencies.cjs')('sharp');
const {all,frames,zones}=require('./model.cjs'),launch=require('./chrome.cjs');
const {createServer}=require('./serve.cjs');
const html=path.resolve('output/零号大坝-地标卡.html');
const video=path.resolve(process.argv[2]||'../三角洲/materials/原始视频/普坝攻略0.mp4');
const sleep=n=>new Promise(ok=>setTimeout(ok,n));
async function test(){
  fs.mkdirSync('.work',{recursive:true});
  for(const c of all){
    assert(c.pin&&c.pin[2]&&Number.isFinite(c.pin[0])&&Number.isFinite(c.pin[1]));
    const meta=await sharp(path.resolve('output',c.file)).metadata();
    assert.deepEqual([meta.width,meta.height],[1440,2560]);
  }
  for(const t of frames)assert(fs.statSync('assets/frames/'+t+'.webp').size>1000);
  assert.equal(all.length,422);assert.equal(zones.length,14);
  assert.equal(new Set(all.map(c=>c.file)).size,all.length);
  assert.equal(all[0].id,1862);assert.equal(all[1].seen,'黄金瞪羚');
  assert.equal(all.find(c=>c.id===364).value,'U');
  assert(!all.slice(0,8).some(c=>c.secret||c.doubt));
  assert.equal(fs.readFileSync('output/物资核查.csv','utf8').trim().split('\n').length,all.length+1);
  console.log('OK: 422 JPGs, pins, metadata, ordering and CSV');
  const b=await launch();let server;
  try{
    const errors=[];
    const page=await b.newPage({viewport:{width:1440,height:950},acceptDownloads:true});
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    page.setDefaultTimeout(6500);
    const expectCard=id=>page.waitForSelector('#card[data-current="'+id+'"]');
    await page.goto(pathToFileURL(html).href);await expectCard(1862);
    await page.screenshot({path:'.work/desktop.png'});
    assert.equal(await page.locator('.entry').count(),422);
    if(fs.existsSync(video)){
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('video').readyState>=2||!document.querySelector('#pick').hidden);
      if(await page.isVisible('#pick'))await page.setInputFiles('#file',video);
      await page.waitForFunction(()=>document.querySelector('video').currentTime>=1855&&document.querySelector('video').readyState>=2);
      await page.click('#close');
      console.log('OK: local file playback');
    }
    await page.click('#next');await expectCard(1872);await page.click('#still');await page.click('#confirm');
    assert.match(await page.innerText('#context'),/黄金瞪羚/);await page.click('#close');
    await page.fill('#note','确认黄金瞪羚，仅一局');await page.click('#yes');
    await page.reload();await expectCard(1862);
    await page.selectOption('#status','已核实');await expectCard(1872);
    assert.equal(await page.inputValue('#note'),'确认黄金瞪羚，仅一局');
    await page.click('#no');assert.equal(await page.locator('.entry').count(),0);
    await page.click('#clear');await page.fill('#query','金条');
    assert((await page.locator('.entry').count())>=5);
    await page.click('#reset');await page.selectOption('#sort','time');await expectCard(21);
    await page.click('#reset');await page.selectOption('#filter','lead');assert.equal(await page.locator('.entry').count(),8);
    await page.click('#reset');await page.click('#map button[data-zone="野外"]');await expectCard(2612);
    assert.equal(await page.locator('.entry').count(),42);
    await page.click('#reset');await expectCard(1862);
    const csv=page.waitForEvent('download');await page.click('#export');const file=await (await csv).path();
    assert.match(fs.readFileSync(file,'utf8'),/有疑问","确认黄金瞪羚，仅一局/);
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'.work/mobile.png'});
    await page.click('#openCatalog');await page.fill('#query','黄金瞪羚');
    await page.locator('.entry').first().click();await expectCard(1872);
    await page.click('#openMap');await page.locator('#areas button[data-zone="养护站"]').click();await expectCard(661);
    await page.click('#more');await page.fill('#note','核对桌面');await page.click('#no');
    await page.locator('#inspector [data-dismiss]').click();
    for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[1024,768],[1280,720],[1440,900]]){
      await page.setViewportSize({width,height});await sleep(40);
      const bounds=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector('nav').getBoundingClientRect().bottom]);
      assert(bounds[0]<=width&&bounds[2]<=height+2,JSON.stringify({width,height,bounds}));
    }
    await page.click('#reset');await expectCard(1862);
    for(const id of ['lead','freq','value','seen','cond','doubt','all']){
      await page.selectOption('#filter',id);
      const n=await page.locator('.entry').count();assert(n>0,id);
      if(id==='seen')assert.equal(n,all.filter(c=>c.seen).length);
      if(id==='cond')assert.equal(n,10);
    }
    const n=await page.evaluate(async()=>{
      const temp=document.createElement('canvas');
      for(const c of all){
        const img=await photoAt(c.at),proof=await photoAt(c.confirm);
        drawSingle(temp,c,img,proof,1);
      }
      return all.length;
    });
    assert.equal(n,all.length);
    console.log('OK: all mobile cards and filters');
    console.log('OK: local HTML, search, map, sorts, state persistence, export, 7 viewports');
    if(fs.existsSync(video)){
      server=createServer(video);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
      await page.goto('http://127.0.0.1:'+server.address().port+'/');await expectCard(1862);
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('video').currentTime>=1855&&document.querySelector('video').readyState>=2);
      console.log('OK: video timestamp',await page.evaluate(()=>document.querySelector('video').currentTime));await page.click('#close');
    }else console.log('Skipped video test. Supply the MP4 path to test replay.');
    assert.equal(errors.length,0);
  }finally{await b.close();if(server)server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
