// One source of truth for the initial spreadsheet and browser review export.
function reviewCSV(all,labels,states={}){
  const header=['优先序','分层','区域','细分位置','物资或容器（含可能）','本片可见物品','频率线索','价值线索','动作','依据与限制','标注目标','讲解时间','地标画面','实物画面','原片起点秒','截图秒','图片相对路径','核查状态','核查备注'];
  const quote=value=>{
    let text=String(value??'');
    if(/^[\s]*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')+(t%1?'.'+Math.round(t%1*10):'');
  const rows=all.map(c=>[c.rank,labels[c.group],c.zone,c.place,c.item,c.seen||'未单独确认',
    c.id===364?'药品常见，大红未知':c.id===1872?'作者称整排较高，单品未知':c.once?'首次奖励另计':
    c.id===1458?'机密模式固定容器':({H:'作者称较高',M:'作者称一般',L:'作者称较低',U:'未知'})[c.freq],
    ({H:'高值线索',M:'品质线索',U:'未知'})[c.value],c.action,c.detail||'仅记录位置',c.pin[2],
    time(c.proof),time(c.at),c.seen?time(c.confirm):'',c.proof,c.at,c.file,states[c.id]?.status||'待核查',states[c.id]?.note||'']);
  return '\uFEFF'+[header,...rows].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
}
if(typeof module!=='undefined')module.exports=reviewCSV;
