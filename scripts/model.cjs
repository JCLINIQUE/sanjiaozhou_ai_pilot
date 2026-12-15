// Keys are stable source seconds. Frequency and value are deliberately ordinal.
// A photo of one find is never a denominator for a drop rate.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const observed = require('../data/evidence.json');
const zones = ['金库','行政辖区','变电站','游客中心','水泥厂','军营','东停车场','西工地','集装箱','坝顶','养护站','地下通道','管道区域','野外'];
const labels = ['优先核查','实拍高值','高频线索','高值线索','其他物资','普通点位','条件补充','存疑点位'];
const clock = t => [Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':');
const pad = x => String(x).padStart(3,'0');
const read = (file,n) => fs.readFileSync('data/'+file+'.tsv','utf8').trim().split(/\r?\n/).map((s,i)=>{
  const row = s.split('\t');
  assert(row.length===n && row.every(v=>v.trim()),file+' 行 '+(i+1)+' 字段错误');
  return row;
});
const parts=['first','middle','last'];
const pins=new Map();
for(const file of parts) for(const [id,x,y,name] of read(file+'-pins',4)){
  assert(!pins.has(+id) && x>=0 && x<=100 && y>=0 && y<=100, '标记 '+id);
  pins.set(+id, [+x,+y,name]);
}
// A real item, a possible reward and an empty container require different captions.
// For mixed statements, assign frequency to the named claim only.
const headline={
  1240:'摄影机',135:'运输机会议室房卡',151:'名贵机械表',353:'碳纤维板',364:'药品、手术剪刀',
  454:'微型反应炉、金条',573:'电子类大红、房卡',1277:'万足金条',1862:'万足金条',
  1872:'后排保险柜',2612:'露天红色物资',2625:'管底红色物资'
};
const emphasis = {
  1862:'金条高频',1872:'整排出货率高',531:'大红高频',2612:'刷红率较高',2625:'刷红率较高',
  135:'房卡高频',364:'药品常见',513:'相对较高',2506:'任务房卡',2718:'首次奖励',308:'首次奖励'
};
const lead=[1862,1872,531,2612,2625,1277,151,1240,1414,135,1020,1075,513,441,410,348];
function priority(c){
  if(c.doubt) return 7;
  if(c.secret||c.event) return 6;
  if(c.freq==='H' && c.value==='H') return 0;
  if(c.value==='H' && [1277,151,1240].includes(c.id) && c.seen) return 1;
  if(c.freq==='H' && !c.once) return 2;
  if(c.value==='H' && c.freq!=='L') return 3;
  if(c.value==='M'||c.value==='H'||c.seen||c.once||/燃料电池|非洲之心|房卡|雷达|高速阵列|机械表|电台|显卡|笔记本电脑|复苏呼吸机/.test(c.item)) return 4;
  return 5;
}
const all = parts.flatMap(file=>read(file,9)).map(([key,zone,place,item,action,detail,freq,value,proof])=>{
  const id=Number(key), at=({1862:1862.6,2579:2580.5,2670:2670.3})[id]??id;
  const [seen='',confirm=at]=observed[key]||[];
  const text=place+item+action+detail;
  const once=/首次|第一次/.test(detail);
  const secret=text.includes('机密');
  const event=detail.includes('活动箱');
  const doubt=/待核|传闻|未确认有掉落|物资未确认|从未见过|倾向不刷|倾向不刷新|自己没捡到|没见过|空车厢/.test(item+detail)&&!secret;
  const card={id,at,zone,place,item,title:headline[id]||item,action,detail:detail==='-'?'':detail,
    freq,value,proof:+proof,pin:pins.get(id),seen,confirm,once,secret,event,doubt};
  assert(zones.includes(zone)&&Number.isInteger(id)&&id>0&&id<2733&&card.proof>=0&&card.proof<2733, '点位无效 '+key+' '+zone);
  assert(['H','M','U','L'].includes(freq)&&['H','M','U'].includes(value),key);
  card.group=priority(card);
  card.badge=emphasis[id] || (secret?'机密提示':event?'活动期间':doubt?'存疑':once?'首次奖励':freq==='H'?'作者称常出':freq==='L'?'作者称少见':card.group===1?'实拍高值':value==='H'?'可能高值':value==='M'?'品质线索':seen?'实拍可见':'点位');
  return card;
});
const ids=new Set(all.map(c=>c.id));
assert.equal(ids.size,all.length,'重复时间');
for(const id of [...pins.keys(),...Object.keys(observed)]) assert(ids.has(+id), '无对应卡片 '+id);
const order = c=>lead.includes(c.id)?lead.indexOf(c.id):100+c.id;
all.sort((a,b)=>a.group-b.group||order(a)-order(b)).forEach((c,i)=>{
  c.rank=i+1;
  c.file='分区单卡/'+c.zone+'/'+pad(c.rank)+'-'+c.place.replace(/[\\/:*?"<>|]/g,'·')+'.jpg';
});
const frames=Array.from(new Set([8,1876,...all.flatMap(c=>[c.at,c.confirm])])).sort((a,b)=>a-b);
module.exports = {all,frames,zones,labels,clock,pad};
