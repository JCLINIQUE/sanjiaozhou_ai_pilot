// Shared by the mobile viewer, offline individual cards and two-card sheets.
// All positions are in a 360 × 640 reference viewport. No map coordinates are inferred.
const mint='#54f0c6', gold='#ffd059', white='#f4f9f9', dim='#aec2c6', dark='#0a1116', plate='#19252b';
const mm=t=>[Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')+(Number.isInteger(t)?'':'.'+Math.round((t%1)*10));
const num=n=>String(n).padStart(3,'0');
function drawAPI(canvas,scale){
  canvas.width=360*scale;canvas.height=640*scale;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.scale(scale,scale);ctx.imageSmoothingQuality='high';ctx.lineJoin='round';ctx.lineCap='round';
  function rect(x,y,w,h,r,fill,stroke,lw=1){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}
  }
  function font(size,weight=600){ctx.font=weight+' '+size+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif'}
  function text(s,x,y,size,color=white,weight=600,max=350,align='left'){
    font(size,weight); const w=ctx.measureText(s).width;
    if(w>max)font(size*max/w,weight);
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);
  }
  function lines(s,w,sz,wt){
    font(sz,wt);
    const out=[];let line='';
    for(const ch of s){
      if(line&&ctx.measureText(line+ch).width>w&&!/[。！？，、）】]/.test(ch)){out.push(line);line=''}
      line+=ch;
    }
    if(line)out.push(line);
    return out;
  }
  function wrap(s,x,y,w,h,size,wt,color,maxRows){
    while(size>9 && lines(s,w,size,wt).length>maxRows)size-=.4;
    let rows=lines(s,w,size,wt);
    if(rows.length===2){
      font(size,wt);
      const options=[];
      for(let i=1;i<s.length;i++){
        const a=s.slice(0,i),b=s.slice(i);
        if(/^[，。、！：）·]/.test(b))continue;
        const u=ctx.measureText(a).width,v=ctx.measureText(b).width;
        if(u>w||v>w)continue;
        options.push({rows:[a,b],cost:Math.abs(u-v)+(/[，。]/.test(a.slice(-1))?-w*.58:0)});
      }
      if(options.length)rows=options.sort((a,b)=>a.cost-b.cost)[0].rows;
    }
    const gap=size*1.36;
    if(rows.length>maxRows)throw Error('文案过长 '+s);
    rows.forEach((row,i)=>text(row,x,y+h/2+gap*(i-(rows.length-1)/2),size,color,wt,w));
  }
  function photo(img,sx,sy,sw,sh,x,y,w,h,r=0,fx=.5,fy=.5){
    let iw=img.naturalWidth,ih=img.naturalHeight;
    let a=sw*iw,b=sh*ih,cw=Math.min(a,b*w/h),ch=Math.min(b,a*h/w);
    let left=sx*iw+(a-cw)*fx,top=sy*ih+(b-ch)*fy;
    ctx.save();rect(x,y,w,h,r);ctx.clip();ctx.drawImage(img,left,top,cw,ch,x,y,w,h);ctx.restore();
    return [left/iw,top/ih,cw/iw,ch/ih]
  }
  function stamp(t,x,y){
    const w=t%1?76:63;rect(x-w,y-12,w,23,5,'#060c10ed');
    ctx.fillStyle=white;ctx.beginPath();ctx.moveTo(x-w+8,y-5);ctx.lineTo(x-w+8,y+4);ctx.lineTo(x-w+15,y-.5);ctx.fill();
    text(mm(t),x-6,y,13,white,650,w-24,'right');
  }
  // Use arrows as pointers only. Their tip stops short of the item and never claims a route.
  function mark(x,y,x0,y0,w,h,label,ink,small){
    const sz=small?13:14; font(sz,700);
    const tw=Math.ceil(ctx.measureText(label).width)+18;
    const side=x>x0+w*.47?-1:1,up=y>y0+h*.56?-1:1;
    let tx=Math.min(x0+w-tw-8,Math.max(x0+8,x+side*(small?67:78)-tw/2));
    let ty=Math.min(y0+h-18,Math.max(y0+18,y+up*(small?47:64)));
    if(side===1 && ty>y0+h-39 && tx+tw>x0+w-91)ty=y0+h-49;
    let bx=tx+tw*.5,by=ty;
    const d=Math.hypot(bx-x,by-y);
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(by-y,bx-x));
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(30,-11);ctx.lineTo(28,-4.8);ctx.lineTo(d,-4.8);ctx.lineTo(d,4.8);ctx.lineTo(28,4.8);ctx.lineTo(30,11);ctx.closePath();
    ctx.strokeStyle=dark;ctx.lineWidth=3.8;ctx.stroke();ctx.fillStyle=ink;ctx.fill();ctx.restore();
    rect(tx,ty-13,tw,26,5,'#091217f5',ink,1.2);text(label,bx,ty+.6,sz,white,700,tw-10,'center');
  }
  function hero(c,img,x,y,w,h,ink,small=false){
    const [px,py,name]=c.pin,fy=Math.max(.1,Math.min(.9,py/100));
    // The original split-screen has a map on the left 36.3%. Keep its unannotated version below.
    const [u,v,cw,ch]=photo(img,.363,.085,.637,.813,x,y,w,h,0,px/100,fy);
    const a=x+(.363+.637*px/100-u)*w/cw,b=y+(py/100-v)*h/ch;
    if(a<x||a>x+w||b<y||b>y+h)throw Error('标点越界 '+c.id);
    mark(a,b,x,y,w,h,name,ink,small);stamp(c.at,x+w-8,y+h-19);
  }
  function pin(x,y,ink){
    ctx.save();ctx.translate(x,y);ctx.strokeStyle=ink;ctx.lineWidth=1.65;ctx.beginPath();
    ctx.moveTo(0,8);ctx.bezierCurveTo(-2,6,-6.2,1,-6.2,-2);ctx.arc(0,-2,6.2,Math.PI,2*Math.PI);ctx.bezierCurveTo(6,1,2,6,0,8);ctx.stroke();
    ctx.beginPath();ctx.arc(0,-2,1.8,0,7);ctx.stroke();ctx.restore();
  }
  function check(x,y,ink){
    ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y,9,0,7);ctx.fill();
    ctx.strokeStyle=dark;ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x-1,y+3);ctx.lineTo(x+4.5,y-3);ctx.stroke();
  }
  return {ctx,rect,text,wrap,photo,pin,hero,check,stamp};
}
function drawSingle(canvas,c,img,proof,scale=3){
  const {rect,text,wrap,photo,hero,pin,check}=drawAPI(canvas,scale);
  const ink=c.group===1||c.group===3||c.group>=6||c.rank===2||c.rank===5?gold:mint;
  rect(0,0,360,640,0,dark);
  pin(20,24,ink);text('零号大坝',35,24,15,white,650);text('/',103,24,14,'#6e838a');
  text(c.zone,118,24,15,white,650,110);
  text('物资地标  /  '+num(c.rank),347,24,12,dim,550,104,'right');
  rect(10,46,340,558,12,plate,'#314149',.8);
  text(c.place,23,68,15.5,white,600,218);
  const bw=15+c.badge.length*11.5;
  rect(337-bw,56,bw,23,5,ink+'1c');
  text(c.badge,337-bw/2,68,11.5,ink,650,bw-9,'center');
  text(c.title,22,103,28,ink,750,315);
  hero(c,img,10,126,340,239,ink);
  check(31,397,ink);wrap(c.action,49,369,287,56,17,650,white,2);
  rect(21,429,318,.8,0,'#34454d');
  photo(img,0,0,.359,.902,21,441,95,149,6);
  rect(25,445,51,18,3,'#060c10dd');text('片中地图',50.5,454,10,white,600,45,'center');
  const showConfirm=c.seen && c.confirm!==c.at;
  if(showConfirm){
    const isBox=c.id===1240;
    photo(proof,...(isBox?[.805,.072,.195,.22]:[.363,.07,.637,.86]),128,441,210,76,6,.5,
      c.id===1862?.83:c.id===1277?.78:c.id===135?.28:.5);
    rect(132,493,88,20,4,'#061116ef');
    text('实拍  '+mm(c.confirm),138,503,11.5,white,600,87);
    wrap(c.detail,129,521,207,68,13.4,500,white,4);
  }else{
    text(c.seen?'画面可见':c.doubt?'待复核':c.secret?'模式限制':c.detail?'视频说明':'核对位置',129,454,12,ink,650,201);
    if(c.seen)text(c.seen,129,479,16,white,650,206);
    const detail=c.detail||'片中只标出了位置，具体掉落需在局内核对。';
    wrap(detail,129,c.seen?493:471,205,c.seen?75:88,14,500,white,4);
    text(c.secret?'普通模式未核实':c.freq==='H'?'频率依据为作者经验':c.freq==='L'?'作者称较少见':'掉落概率未提供',129,581,11.5,dim,500,204);
  }
  text('普坝攻略0  ·  讲解 '+mm(c.proof),14,622,12.2,dim,550,165);
  text('护航向导  /  '+(c.group===0?'爆率仅为作者经验':c.seen?'单次画面仅供核对':'以本局刷新为准'),346,622,11.4,dim,500,166,'right');
}
function drawPair(canvas,entries,heading,scale=4){
  const {rect,text,pin,hero,check,photo,wrap}=drawAPI(canvas,scale);
  rect(0,0,360,640,0,dark);pin(20,23,white);text('零号大坝',35,23,15,white,650);text('/',103,23,14,dim);
  text(heading,118,23,15,white,650,152);text('护航向导',347,23,13,dim,600,70,'right');
  entries.forEach(({c,img,proof,caption,tip},i)=>{
    const ink=i?gold:mint,top=46+i*291;
    rect(10,top,340,281,11,plate,'#35444a',.8);
    text('0'+(i+1),24,top+26,21,ink,700);
    rect(57,top+15,1,22,0,'#405158');
    text(caption,68,top+26,17.4,white,700,128);
    text(c.seen||c.title,336,top+26,22,ink,700,135,'right');
    hero(c,img,10,top+51,340,163,ink,true);
    check(30,top+247,ink);wrap(tip,47,top+218,175,58,15,650,white,2);
    photo(proof,.363,.08,.637,.84,231,top+220,112,54,6,.5,c.id===1862?.85:.5);
  });
  text('普坝攻略0   /   '+mm(entries[0].c.proof)+'  ·  '+mm(entries[1].c.proof),13,629,10.8,dim,500,172);
  text(entries[0].c.seen?'实拍仅代表本次掉落':'小图为来向地标，掉落待核',347,629,10.8,dim,500,147,'right');
}
