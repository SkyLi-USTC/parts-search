importScripts('catalog.js','routes.js','markets.js','cad.js','misumi.js','misumi-cad.js');
const patterns=['https://s.taobao.com/search*','https://item.taobao.com/item.htm*','https://detail.tmall.com/item.htm*'];
patterns.push('https://www.misumi.com.cn/vona2/result*','https://www.misumi.com.cn/vona2/detail/*','https://search.jd.com/Search*','https://item.jd.com/*','https://www.jlcfa.com/search*','https://www.jlcfa.com/serial/*','https://www.jlcfa.com/item/*','https://s.1688.com/selloffer/offer_search.htm*','https://detail.1688.com/offer/*');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let connected=false,port,working=false,lastOpened=0,retry=0;
function indicator(label,color,title){
  chrome.action.setBadgeText({text:label});
  chrome.action.setBadgeBackgroundColor({color});
  chrome.action.setTitle({title:'材料选型助手 · '+title});
}
function match(tab,job){
  if(!tab.url||tab.incognito||tab.discarded)return false;
  if(job.site)return partsMatch(tab.url,job);
  const u=new URL(tab.url),p=u.searchParams;
  if(u.protocol!=='https:'||u.port)return false;
  if(job.type==='search')return u.hostname==='s.taobao.com'&&u.pathname==='/search'&&p.get('q')===job.query&&['1',null].includes(p.get('page'));
  return ['item.taobao.com','detail.tmall.com'].includes(u.hostname)&&u.pathname==='/item.htm'&&p.get('id')===job.id&&(!job.sku||p.get('skuId')===job.sku);
}
async function execute(input){
  if(input.type==='status')return loginStatus(input);
  if(input.type==='ping')return {status:'ok',version:chrome.runtime.getManifest().version};
  const digits=s=>typeof s==='string'&&/^\d{1,24}$/.test(s);
  let job,url;
  if(input.type==='misumi_cad'){
    const checked=misumiJob(input.url,input.model,input.format,input.version);
    if(!checked)return {status:'invalid'};
    url=checked.url;job={type:'market_detail',site:'misumi',url};
  }else if(input.type==='cad'){
    const item=partsRoute('jlcfa',input.url);
    if(!item||typeof input.model!=='string'||!/^[A-Za-z0-9_.+()×\/-]{2,150}$/.test(input.model)||!['STEP','STP','SLDPRT','DXF','DWG','IGES'].includes(input.format))return {status:'invalid'};
    const specified=new URL(item.url).searchParams.get('productModel');
    if(specified&&specified!==input.model)return {status:'sku_changed'};
    url=item.url;job={type:'market_detail',site:'jlcfa',url};
  }else if(input.type==='search'&&typeof input.query==='string'&&input.query.trim()&&input.query.length<=120){
    job={type:'search',query:input.query.trim(),limit:Number.isInteger(input.limit)?Math.max(1,Math.min(40,input.limit)):20};
    url='https://s.taobao.com/search?q='+encodeURIComponent(job.query);
  }else if(input.type==='detail'&&digits(input.id)&&(!input.sku||digits(input.sku))){
    job={type:'detail',id:input.id,sku:input.sku||''};
    url='https://'+(input.tmall===true?'detail.tmall.com':'item.taobao.com')+'/item.htm?id='+job.id+(job.sku?'&skuId='+job.sku:'');
  }else if(input.type==='market_search'||input.type==='market_detail'){
    const site=input.site, query=typeof input.query==='string'?input.query.trim():'';
    url=input.type==='market_search'?partsSearch(site,query):partsRoute(site,input.url)?.url;
    if(!url)return {status:'invalid'};
    job={type:input.type,site,url,query,limit:Number.isInteger(input.limit)?Math.max(1,Math.min(40,input.limit)):20};
  }else return {status:'invalid'};
  const tabs=(await chrome.tabs.query({url:patterns})).filter(t=>match(t,job));
  let tab=tabs.find(t=>t.active)||tabs[0],created=false;
  if(!tab){
    if(input.existing_only)return {status:'not_open'};
    if(Date.now()-lastOpened<10000)return {status:'please_wait',seconds:Math.ceil((10000-Date.now()+lastOpened)/1000)};
    lastOpened=Date.now();
    tab=await chrome.tabs.create({url,active:false});created=true;
  }
  const end=Date.now()+20000;
  let previous='';
  while(Date.now()<end){
    const view=await chrome.tabs.get(tab.id).catch(()=>null);
    if(!view)return {status:'closed'};
    if(!match(view,job)){
      if(view.status==='complete'&&Date.now()+17000<end)return {status:'check_tab',message:'请查看 Edge 中的商品标签，确认是否需要登录、验证或重新选择规格。'};
      await wait(400); continue;
    }
    let data;
    try{data=(await chrome.scripting.executeScript({target:{tabId:tab.id},func:job.site==='misumi'?readMisumi:job.site?readMarket:readCatalog,args:[job,view.url]}))[0]?.result}
    catch{if(view.status==='complete')return {status:'page_unavailable'};}
    if(data&&data.status!=='loading'){
      if(data.status!=='ok')return data;
      if(job.site&&data.items){
        const links=new Map();
        for(const row of data.items){
          const item=partsRoute(job.site,row.url);
          if(!item||links.has(item.url))continue;
          const offer=partsRoute(job.site,row.offer_url);
          links.set(item.url,{...row,...item,offer_url:offer?.id===item.id?offer?.url:undefined});
          if(links.size>=job.limit)break;
        }
        data.items=[...links.values()];
        if(!data.items.length)return {status:'unresolved'};
      }
      const tag=JSON.stringify([data.items?.length,data.options?.length,data.parameters?.length,data.price_cny,data.price_text,data.model,data.detail_images?.length]);
      if(previous===tag||(!created&&view.status==='complete'&&(data.items?.length||data.parameters?.length&&data.price_cny))){
        if(input.type==='misumi_cad'){
          if(!data.model||data.model!==input.model)return {status:'sku_changed'};
          if(Date.now()>end-2000)return {status:'check_tab'};
          const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:requestMisumiCad,args:[view.url,input.model,input.format,input.version||'']});
          return result[0]?.result||{status:'check_tab'};
        }
        if(input.type==='cad'){
          if(!data.model||data.model!==input.model)return {status:'sku_changed'};
          if(Date.now()>end-9000)return {status:'check_tab'};
          const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:requestCad,args:[view.url,input.model,input.format]});
          return result[0]?.result||{status:'check_tab'};
        }
        if(created&&!view.active&&!view.pinned){
          const live=await chrome.tabs.get(tab.id).catch(()=>null);
          if(live&&!live.active&&!live.pinned&&match(live,job)&&live.url===view.url)await chrome.tabs.remove(tab.id).catch(()=>{});
        }
        return {...data,site:job.site||'taobao',source:created?'background':'existing'};
      }
      previous=tag;
    }
    await wait(700);
  }
  return {status:'unresolved',message:'未得到可核对的结果，保留标签供检查。请勿反复刷新。'};
}
function connect(){
  if(port)return;
  const p=chrome.runtime.connectNative('cn.local.taobao_reader');port=p;
  p.onDisconnect.addListener(()=>{
    void chrome.runtime.lastError;
    connected=false;port=null;
    indicator('!','#ad4816','本机未连接，点击重连');
    if(retry++<2)setTimeout(connect,3000);
  });
  p.onMessage.addListener(async m=>{
    if(m?.ready){connected=true;retry=0;indicator('ON','#0c735a','已连接，按需选型');return}
    if(!m||typeof m.request!=='string')return;
    let result={status:'busy'};
    if(!working){
      working=true;
      try{result=await execute(m)}catch{result={status:'error'}}finally{working=false}
    }
    if(p===port)p.postMessage({request:m.request,result});
  });
}
if(chrome.runtime.onMessage)importScripts('status.js');
chrome.runtime.onStartup.addListener(connect);
chrome.runtime.onInstalled.addListener(connect);
connect();

