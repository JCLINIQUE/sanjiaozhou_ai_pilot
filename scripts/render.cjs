const fs=require('node:fs'),path=require('node:path');
const {all,pad}=require('./model.cjs');
const launch=require('./chrome.cjs');
const thumb=process.argv.includes('--proof');
const duo=[
  ['金库两处','金库',['黑柜下方','进圆门，查看四个隔间的地面'],['后排保险柜','接破壁任务后，查亮绿灯的柜门'],1862,1872],
  ['野外两处','野外 · 河边工地',['蓝包前木板','从蓝包往里看斜木板，作者称刷红率较高'],['长管地面','从鸟窝转身看管底，作者说这里容易出红'],2612,2625],
  ['金条两处','万足金条',['金库 · 隔间','圆门开启后，逐间查黑柜前地面'],['东楼 · 二层','经理室侧卧，查蓝墙下的黑色皮凳'],1862,1277]
];
const url=t=>'data:image/webp;base64,'+fs.readFileSync('assets/frames/'+t+'.webp').toString('base64');
function save(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(data.split(',')[1],'base64'))}
async function run(){
  const browser=await launch();
  try{
    const queue=thumb?all.slice(0,10):[...all];
    const init=async()=>{
      const page=await browser.newPage();
      await page.setContent('<!doctype html><html lang="zh-CN"><canvas></canvas></html>');
      await page.addScriptTag({path:'web/card.js'});return page;
    };
    const work=async()=>{
      const page=await init();
      while(queue.length){
        const c=queue.shift(),a=url(c.at),b=c.at!==c.confirm?url(c.confirm):'';
        const out=await page.evaluate(async({c,a,b,thumb})=>{
          const img=new Image(),proof=new Image();img.src=a;if(b)proof.src=b;await img.decode();if(b)await proof.decode();
          const canv=document.querySelector('canvas');drawSingle(canv,c,img,b?proof:img,thumb?2:4);
          return [canv.toDataURL('image/jpeg',.91),!thumb&&c.rank<=8?canv.toDataURL('image/png'):null];
        },{c,a,b,thumb});
        save(thumb?'.work/check-'+c.rank+'.jpg':'output/'+c.file,out[0]);
        if(out[1])save('output/优先核查/'+pad(c.rank)+'-'+c.zone+'-'+c.title+'.png',out[1]);
        if(c.rank%50===0)console.log(c.rank);
      }
      await page.close();
    };
    await Promise.all(Array.from({length:3},work));
    const page=await init();
    for(const [name,heading,first,last,...ids] of duo){
      const data=ids.map((id,i)=>{
        const c=all.find(x=>x.id===id),[caption,tip]=i?last:first;
        return {c,img:url(c.at),proof:url(({1872:1876,2612:2608,2625:2620})[id]??c.confirm),caption,tip};
      });
      const png=await page.evaluate(async({data,heading,thumb})=>{
        const entries=await Promise.all(data.map(async d=>{
          const img=new Image(),proof=new Image();img.src=d.img;proof.src=d.proof;
          await Promise.all([img.decode(),proof.decode()]);return {...d,img,proof};
        }));
        const cv=document.querySelector('canvas');drawPair(cv,entries,heading,thumb?2:4);
        return cv.toDataURL('image/png');
      },{data,heading,thumb});
      save((thumb?'.work/':'output/')+name+'-同屏.png',png);
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
