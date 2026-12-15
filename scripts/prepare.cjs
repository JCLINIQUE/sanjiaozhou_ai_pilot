// Usage: node scripts/prepare.cjs /path/to/普坝攻略0.mp4
const {frames}=require('./model.cjs');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const sharp=require('./dependencies.cjs')('sharp');
const src=process.argv[2];
async function prepare(){
  fs.mkdirSync('.work/raw',{recursive:true});
  if(src){
    const input=path.resolve(src), stat=fs.statSync(input);
    const signature=JSON.stringify([input,stat.size,stat.mtimeMs]);
    const same=fs.existsSync('.work/source')&&fs.readFileSync('.work/source','utf8')===signature;
    const todo=frames.filter(t=> !same|| !fs.existsSync('.work/raw/'+t+'.jpg'));
    if(todo.length){
      execFileSync('clang',['-O3','-fobjc-arc','-Wno-deprecated-declarations',...['Foundation','AVFoundation','CoreMedia','CoreGraphics','ImageIO'].flatMap(f=>['-framework',f]),'scripts/frames.m','-o','.work/frames']);
      const pts=execFileSync('.work/frames',[input,'.work/raw',...todo.map(String)],{encoding:'utf8'});
      fs.writeFileSync('.work/pts.tsv',pts,{flag:same?'a':'w'});
      fs.writeFileSync('.work/source',signature);
    }
  }
  const queue=[...frames];
  fs.mkdirSync('assets/frames',{recursive:true});
  await Promise.all(Array.from({length:5},async()=>{
    while(queue.length){
      const t=queue.shift(), raw='.work/raw/'+t+'.jpg', target='assets/frames/'+t+'.webp';
      if(fs.existsSync(target)&&fs.statSync(target).mtimeMs>=fs.statSync(raw).mtimeMs)continue;
      const img=sharp(raw), meta=await img.metadata();
      if(meta.width!==1920||meta.height!==1080) throw Error('需要原片 1920×1080 '+t);
      await img.resize(t===8||[1862.6,1872,1277,1240,151,1241,1864,1875.4,531,2612,2625].includes(t)?1920:1440).webp({quality:86,effort:4}).toFile(target);
    }
  }));
  console.log(frames.length+' 张视频帧就绪');
}
prepare().catch(e=>{console.error(e);process.exitCode=1});
