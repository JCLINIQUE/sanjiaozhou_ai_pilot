// Prefer the project's installed packages. The desktop bundle can also run the build offline.
const {createRequire}=require('node:module');
const {homedir}=require('node:os');
const {join}=require('node:path');
const bundled=createRequire(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/entry.js'));
module.exports=name=>{
  let resolve;
  try{resolve=require.resolve(name)}
  catch(e){
    if(e.code!=='MODULE_NOT_FOUND')throw e;
    try{resolve=bundled.resolve(name)}
    catch{throw new Error('缺少构建依赖 '+name+'，请在项目目录执行 npm install。')}
  }
  return require(resolve);
};
