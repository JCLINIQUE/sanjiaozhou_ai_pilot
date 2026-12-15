'use strict';
const $=id=>document.getElementById(id);
const {all,zones,labels,images}=JSON.parse($('data').textContent);
$('data').remove();
const key='dam-p0.review.v1';
let states={},persist=true;
try{states=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{persist=false}
let active,visible=[],paintToken=0,noticeTimeout;
const getStatus=c=>states[c.id]?.status||'待核查';
const phone=()=>matchMedia('(max-width:980px)').matches;
function toast(text){
  clearTimeout(noticeTimeout);$('toast').textContent=text;$('toast').hidden=false;
  noticeTimeout=setTimeout(()=>$('toast').hidden=true,2100);
}
function download(blob,filename){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),90000);
}
function saveImage(){
  if(!active)return;
  const name=num(active.rank)+'-'+active.zone+'-'+active.place+'.png';
  $('card').toBlob(blob=>{if(blob)download(blob,name)},'image/png');
}
$('export').onclick=()=>download(new Blob([reviewCSV(all,labels,states)],{type:'text/csv;charset=utf-8'}),'普坝攻略0-核查记录.csv');
$('save').onclick=$('mobileSave').onclick=saveImage;
function saveProgress(update){
  if(!active)return;
  states[active.id]={...states[active.id],...update};
  try{localStorage.setItem(key,JSON.stringify(states));persist=true}catch{persist=false}
  $('saveStatus').textContent=persist?'已保存到当前浏览器':'本页暂存，请导出备份';
}
function countReviews(){
  const yes=all.filter(c=>getStatus(c)==='已核实').length,no=all.filter(c=>getStatus(c)==='有疑问').length;
  $('progress').textContent='已核实 '+yes+'　·　有疑问 '+no+'　·　待核查 '+(all.length-yes-no);
  $('meter').style.width=(yes+no)/all.length*100+'%';
}
function markReview(status){
  if(!active)return;
  const i=visible.indexOf(active);saveProgress({status});countReviews();
  updateList(i);toast(status);
}
$('yes').onclick=()=>markReview('已核实');
$('no').onclick=()=>markReview('有疑问');
$('pending').onclick=()=>markReview('待核查');
$('note').oninput=()=>saveProgress({note:$('note').value});
const filters=['zone','filter','sort','status','query'];
function filterData(){
  const q=$('query').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter(c=>{
    if($('zone').value&&c.zone!==$('zone').value)return false;
    if($('status').value!=='all'&&getStatus(c)!==$('status').value)return false;
    const ok={all:true,lead:c.rank<=8,freq:c.freq==='H'&&!c.secret&&!c.once,value:c.value==='H'&&!c.doubt,seen:!!c.seen,cond:c.group===6,doubt:c.doubt}[$('filter').value];
    if(!ok)return false;
    const terms=[num(c.rank),c.zone,c.place,c.title,c.item,c.action,c.detail,c.pin[2],c.seen,mm(c.at),mm(c.proof),states[c.id]?.note].join(' ').toLowerCase();
    return q.every(word=>terms.includes(word));
  }).sort((a,b)=>$('sort').value==='time'?a.at-b.at:a.rank-b.rank);
}
const cache=new Map();
function photoAt(t){
  if(!cache.has(t)){
    const image=new Image();image.src=images[t];cache.set(t,image.decode().then(()=>image));
    if(cache.size>12)cache.delete(cache.keys().next().value);
  }
  return cache.get(t);
}
function dismiss(){
  $('catalog').classList.remove('open');$('inspector').classList.remove('open','review');
}
$('openCatalog').onclick=()=>{$('catalog').classList.add('open');scrollCurrent()};
function openPanel(review){
  $('inspector').classList.toggle('review',review&&!!active);$('inspector').classList.add('open');$('inspector').scrollTop=0;
}
$('openMap').onclick=()=>openPanel(false);
$('more').onclick=()=>openPanel(true);
document.querySelectorAll('[data-dismiss]').forEach(el=>el.onclick=dismiss);
function scrollCurrent(){
  const btn=$('list').querySelector('.active');if(!btn)return;
  const b=btn.getBoundingClientRect(),w=$('list').getBoundingClientRect();
  if(b.bottom>w.bottom||b.top<w.top)$('list').scrollTop+=b.top-w.top-(w.height-b.height)/2;
}
async function showCard(c){
  const token=++paintToken;active=c;
  const idx=visible.indexOf(c);
  $('empty').hidden=!!c;$('card').hidden=!c;$('evidence').hidden=!c;
  $('prev').disabled=idx<=0;$('next').disabled=idx<0||idx>=visible.length-1;
  $('position').textContent=(idx+1)+' / '+visible.length;
  $('save').disabled=$('mobileSave').disabled=true;
  $('list').querySelector('.active')?.classList.remove('active');
  if(!c)return;
  $('row'+c.id).classList.add('active');scrollCurrent();
  $('yes').classList.toggle('selected',getStatus(c)==='已核实');
  $('no').classList.toggle('selected',getStatus(c)==='有疑问');
  $('note').value=states[c.id]?.note||'';
  $('saveStatus').textContent=persist?'记录保存在当前浏览器':'本页暂存，请导出备份';
  $('category').textContent=labels[c.group]+'  /  '+getStatus(c);
  const fact=document.createElement('strong');fact.textContent=c.seen?'实拍可见 '+c.seen:'线索 '+c.item;
  $('facts').replaceChildren(fact,document.createElement('br'),document.createTextNode(c.detail||'片中标出位置，未说明具体掉落。'));
  if(c.zone==='金库')$('facts').append(document.createElement('br'),'进入大坝内部需开局大门已开或接破壁任务。');
  $('play').textContent='▶ '+mm(c.proof);
  $('card').setAttribute('aria-label',c.zone+'，'+c.place+'，'+c.title+'。'+c.action+'。点开原图。');
  const [img,proof]=await Promise.all([photoAt(c.at),photoAt(c.confirm)]);
  if(token!==paintToken)return;
  drawSingle($('card'),c,img,proof,3);
  $('card').dataset.current=c.id;
  $('save').disabled=$('mobileSave').disabled=false;
  if(visible[idx+1])photoAt(visible[idx+1].at);
}
function updateList(preferIndex){
  visible=filterData();
  $('count').textContent=visible.length+' 张';
  $('list').replaceChildren();
  const root=document.createDocumentFragment();
  visible.forEach(c=>{
    const btn=document.createElement('button');btn.className='entry';btn.id='row'+c.id;
    btn.innerHTML='<span class="id"></span><span><b></b><small></small></span><span class="meta"></span>';
    btn.children[0].textContent=num(c.rank);btn.querySelector('b').textContent=c.title;
    btn.querySelector('small').textContent=c.zone+' · '+c.place;
    const meta=btn.children[2];
    meta.textContent=getStatus(c)==='待核查'?mm(c.at):getStatus(c);
    if((c.group<2&&getStatus(c)==='待核查')||getStatus(c)==='有疑问')meta.classList.add('hi');
    if(getStatus(c)==='已核实')meta.classList.add('ok');
    btn.onclick=()=>{showCard(c);dismiss()};
    root.append(btn);
  });
  $('list').append(root);
  document.querySelectorAll('[data-zone]').forEach(el=>el.classList.toggle('selected',el.dataset.zone===$('zone').value));
  showCard(preferIndex!==undefined&&visible.includes(active)?active:visible[Math.min(preferIndex||0,visible.length-1)]);
}
function move(delta){
  const c=visible[visible.indexOf(active)+delta];if(c)showCard(c);
}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('clear').onclick=$('reset').onclick=()=>{
  $('query').value='';for(const id of filters.slice(0,4))$(id).selectedIndex=0;
  updateList();
};
for(const id of filters)$(id).addEventListener(id==='query'?'input':'change',()=>updateList());
function chooseZone(zone){
  $('zone').value=zone;
  if(!filterData().length){$('filter').value='all';$('status').value='all';$('query').value=''}
  updateList();dismiss();
}
$('allZones').onclick=()=>chooseZone('');
// Click targets cover only the region names in the supplied 00:08 overview.
const locations={'金库':[58.4,8.1,13],'行政辖区':[55.2,23.8,12],'变电站':[59.6,52,15],'游客中心':[76.5,78.6,16],
 '水泥厂':[31.2,41.2,16],'军营':[32.6,18.5,9],'东停车场':[67.7,32.7,12],'西工地':[45,18.7,10],
 '集装箱':[56.6,14.5,10],'坝顶':[78.5,26,9],'地下通道':[48,46,14],'管道区域':[22.6,14.8,11],'野外':[34.6,61,13]};
$('mapPic').src=images[8];
for(const zone of zones){
  const count=all.filter(c=>c.zone===zone).length;
  $('zone').add(new Option(zone+' · '+count,zone));
  const el=document.createElement('button');el.textContent=zone+' '+count;el.dataset.zone=zone;
  el.onclick=()=>chooseZone(zone);$('areas').append(el);
  if(!locations[zone])continue;
  const [x,y,w]=locations[zone];const pin=document.createElement('button');
  pin.dataset.zone=zone;pin.title=zone+' '+count+' 张';pin.setAttribute('aria-label',zone);
  Object.assign(pin.style,{left:x+'%',top:y+'%',width:w+'%',height:['金库','集装箱'].includes(zone)?'6%':'11%'});
  pin.onclick=el.onclick;$('map').append(pin);
}
const modal=$('modal'),video=$('player');
let localURL='',cue=0;
function openModal(title,help){
  $('modalTitle').textContent=title;$('instructions').hidden=!help;$('media').hidden=help;
  if(!modal.open)modal.showModal();
}
$('help').onclick=()=>openModal('排序与证据说明',true);
$('close').onclick=()=>modal.close();
modal.onclose=()=>video.pause();
function showFrame(confirm=false){
  if(!active)return;
  const c=active;
  openModal(c.zone+' · '+c.place,false);
  $('player').hidden=$('pick').hidden=true;$('original').hidden=false;
  $('original').src=images[confirm?c.confirm:c.at];$('frameNav').hidden=false;
  $('base').textContent='地标 '+mm(c.at);$('confirm').textContent='实拍 '+mm(c.confirm);
  $('confirm').hidden=c.at===c.confirm;
  $('base').classList.toggle('solid',!confirm);$('confirm').classList.toggle('solid',confirm);
  $('context').textContent=(c.seen?'画面可见 '+c.seen+'。':'')+(c.detail||c.action);
}
$('base').onclick=()=>showFrame();$('confirm').onclick=()=>showFrame(true);$('still').onclick=()=>showFrame();
let startX=0,startY=0,swiped=false;
$('card').addEventListener('touchstart',e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY;swiped=false},{passive:true});
$('card').addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6){move(dx<0?1:-1);swiped=true;setTimeout(()=>swiped=false,450)}
},{passive:true});
$('card').onclick=e=>{
  if(swiped||!active)return;
  const r=$('card').getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  if(x>.73&&y>.495&&y<.578){playSource();return}
  showFrame(x>.35&&y>.68&&y<.82&&active.confirm!==active.at);
};
function pickVideo(message){
  $('pick').hidden=false;$('pickMsg').textContent=message;$('player').hidden=true;$('original').hidden=false;
}
function playSource(){
  if(!active)return;
  cue=Math.max(0,active.proof-1);openModal('原片回放 · '+mm(cue),false);
  $('frameNav').hidden=true;$('original').src=images[active.at];$('context').textContent=active.zone+' · '+active.place+'　'+active.action;
  $('pick').hidden=true;$('original').hidden=true;video.hidden=false;
  const direct=location.protocol==='file:'?'../../三角洲/materials/原始视频/普坝攻略0.mp4':'/source.mp4';
  const source=localURL||direct;
  if(!localURL&&location.protocol!=='file:'&&!['localhost','127.0.0.1'].includes(location.hostname)){
    pickVideo('选择原片后，自动定位到 '+mm(cue)+'。文件留在本机。');return;
  }
  function seek(){
    if(Math.abs(video.duration-2733.167)>1){pickVideo('视频时长与原片不符，请重新选择。');return}
    video.currentTime=cue;
    if(modal.open)video.play().catch(()=>{});
  }
  video.onerror=()=>pickVideo('未找到原片。选择一次后即可在本页跳转，视频不会上传。');
  if(video.getAttribute('src')===source&&video.readyState>0){seek();return}
  video.onloadedmetadata=seek;video.src=source;video.load();
}
$('file').onchange=()=>{
  const file=$('file').files[0];if(!file)return;
  if(localURL)URL.revokeObjectURL(localURL);
  localURL=URL.createObjectURL(file);playSource();
};
$('play').onclick=playSource;
document.addEventListener('keydown',e=>{
  if(modal.open)return;
  if(e.key==='Escape'){dismiss();return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||phone()&&document.querySelector('.sidebar.open'))return;
  if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1);
  if(e.key==='Enter'&&e.target===$('card'))showFrame();
});
countReviews();updateList();
if(location.hash){const c=all.find(item=>'#t='+item.id===location.hash);if(c)showCard(c)}
