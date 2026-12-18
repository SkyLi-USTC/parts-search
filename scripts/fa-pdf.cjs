// Isolated public product page. No user profile, credentials or privileged APIs.
const fs=require('node:fs'),crypto=require('node:crypto');
const {chromium}=require('../assets/pw/index.js');
require('../assets/edge-extension/routes.js');
const [raw,model,file]=process.argv.slice(2);
(async()=>{
 const item=partsRoute('jlcfa',raw);
 if(!item||!model||!file||!file.toLowerCase().endsWith('.pdf')||fs.existsSync(file))throw Error('Provide an official item URL, exact model and a new .pdf path.');
 const expected=new URL(item.url).searchParams.get('productModel');
 if(expected&&expected!==model)throw Error('URL and model disagree');
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({acceptDownloads:false});
  const page=await context.newPage();
  await page.goto(item.url,{waitUntil:'domcontentloaded',timeout:25000});
  await page.waitForFunction(m=>[...document.querySelectorAll('article')].some(e=>e.innerText.match(/产品型号\s*[：:]?\s*([A-Za-z0-9_.+()×\/-]+)/)?.[1]===m),model,{timeout:18000});
  if(!partsMatch(page.url(),{url:item.url,type:'market_detail'}))throw Error('Product changed');
  const pdfButton=page.getByRole('button',{name:'PDF图档',exact:true});
  const [doc]=await Promise.all([page.waitForEvent('popup',{timeout:15000}),pdfButton.click({timeout:8000})]);
  await doc.waitForURL(/^https:\/\/static\.jlcfa\.com\/.+\.pdf(?:\?.*)?$/i,{waitUntil:'commit',timeout:12000});
  const u=new URL(doc.url());
  if(u.origin!=='https://static.jlcfa.com'||u.username||u.password||!u.pathname.toLowerCase().endsWith('.pdf'))throw Error('Unsupported file origin');
  const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(30000),credentials:'omit'});
  if(!response.ok)throw Error('PDF '+response.status);
  const chunks=[];let size=0;
  for await(const c of response.body){size+=c.length;if(size>64000000)throw Error('PDF too large');chunks.push(c)}
  const data=Buffer.concat(chunks);
  if(data.subarray(0,5).toString()!=='%PDF-'||!data.subarray(-2048).includes('%%EOF'))throw Error('Invalid PDF');
  fs.writeFileSync(file,data,{flag:'wx'});
  console.log(JSON.stringify({status:'saved',model,scope:'Verify model in the series drawing',url:u.origin+u.pathname,bytes:size,sha256:crypto.createHash('sha256').update(data).digest('hex'),file}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.split('\n')[0]);process.exitCode=1});
