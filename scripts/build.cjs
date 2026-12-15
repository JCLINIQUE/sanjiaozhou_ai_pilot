// Build one offline HTML file. Do not embed an absolute path to the author's computer.
const fs=require('node:fs');
const {all,frames,labels,zones}=require('./model.cjs');
const reviewCSV=require('../web/review.js');
const sharp=require('./dependencies.cjs')('sharp');
const load=file=>fs.readFileSync('web/'+file,'utf8');
async function run(){
  fs.mkdirSync('.work/small',{recursive:true});
  fs.mkdirSync('output',{recursive:true});
  const img={},queue=[...frames];
  await Promise.all(Array.from({length:5},async()=>{
    while(queue.length){
      const t=queue.shift(),f='assets/frames/'+t+'.webp',target='.work/small/'+t+'.webp';
      const big=all.some(c=>c.rank<=10&&(c.at===t||c.confirm===t))||t===8;
      if(!big&&(!fs.existsSync(target)||fs.statSync(f).mtimeMs>fs.statSync(target).mtimeMs)){
        await sharp(f).resize(1088).webp({quality:77,effort:4}).toFile(target);
      }
      img[t]='data:image/webp;base64,'+fs.readFileSync(big?f:target).toString('base64');
    }
  }));
  const data=JSON.stringify({all,zones,labels,images:Object.fromEntries(frames.map(k=>[k,img[k]]))}).replace(/</g,'\\u003c');
  fs.writeFileSync('output/物资核查.csv',reviewCSV(all,labels));
  fs.writeFileSync('output/地标索引.json',JSON.stringify({source:'普坝攻略0.mp4',duration:2733.167,zones,labels,all},null,2));
  const html=load('index.html').replace('/*STYLE*/',()=>load('style.css'))
    .replace('/*CODE*/',()=>['card.js','review.js','app.js'].map(load).join('\n')).replace('/*DATA*/',()=>data);
  fs.writeFileSync('output/零号大坝-地标卡.html',html);
  console.log(all.length+' 张卡，'+zones.length+' 区，'+frames.length+' 个图像资源，'+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
}
run().catch(e=>{console.error(e);process.exitCode=1});
