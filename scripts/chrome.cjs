const fs=require('node:fs');
const {chromium}=require('./dependencies.cjs')('playwright');
module.exports=()=>chromium.launch({
  executablePath:process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(s=>fs.existsSync(s)),
  headless:true
});
