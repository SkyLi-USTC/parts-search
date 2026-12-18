import net from 'node:net';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import '../assets/edge-extension/routes.js';
const local=process.env.LOCALAPPDATA||'';
let pipe;
for(const rel of ['parts-search','taobao-search/edge']){
  try{
    const config=JSON.parse(readFileSync(join(local,'CodexTools',rel,'settings.json'),'utf8'));
    if(config.id==='gjkgmpblobcjgkbgdihacdlipnkidcfp'&&/^TaobaoReader_[0-9a-f]{24}$/i.test(config.pipe)){pipe=config.pipe;break}
  }catch{}
}
// MISUMI can show an unresolved candidate while it is quoting a confirmed part.
// Retry only an existing-tab read. Never repeat a generation request automatically.
export async function ask(job){
  const out=await exchange(job);
  const cad=job.type==='misumi_cad';
  const detail=job.type==='market_detail'&&job.site==='misumi';
  const pending=detail&&out.status==='ok'&&out.source==='existing'&&out.requested_model&&!out.model;
  if(!(cad&&out.status==='sku_changed'||pending))return out;
  const wanted=cad?job.model:out.requested_model;
  await new Promise(resolve=>setTimeout(resolve,2400));
  const check=await exchange({type:'market_detail',site:'misumi',url:job.url,existing_only:true});
  if(pending)return check.status==='ok'?{...check,rechecked:true}:check;
  if(check.status==='ok'&&check.model===wanted){
    return {...out,recheck:'matched',confirmed_model:check.model,price_text:check.price_text,
      message:'同一页已解析出目标型号。先检查是否已有下载或生成任务，确认尚未触发下载后才可在此页继续。'};
  }
  return {...out,recheck:check.status==='ok'?(check.model?'different_model':'pending_model'):check.status};
}
function exchange(job){
  return new Promise(resolve=>{
    if(!pipe)return resolve({status:'not_installed'});
    const request=randomUUID();
    const data=Buffer.from(JSON.stringify({...job,request}));
    if(data.length>4096)return resolve({status:'invalid'});
    const frame=Buffer.alloc(4);frame.writeUInt32LE(data.length);
    const socket=net.createConnection('\\\\.\\pipe\\'+pipe);
    const done=out=>{socket.destroy();resolve(out)};
    socket.setTimeout(34000,()=>done({status:'timeout'}));
    socket.on('error',e=>done({status:e.code==='EBUSY'?'busy':'offline',reason:e.code}));
    socket.on('end',()=>done({status:'disconnected'}));
    socket.on('connect',()=>socket.write(Buffer.concat([frame,data])));
    let buf=Buffer.alloc(0);
    socket.on('data',part=>{
      buf=Buffer.concat([buf,part]);if(buf.length<4)return;
      const n=buf.readUInt32LE();
      if(n>524288)return done({status:'too_large'});
      if(buf.length<n+4)return;
      try{const msg=JSON.parse(buf.subarray(4,n+4));done(msg.request===request?msg.result:{status:'mismatch'})}catch{done({status:'invalid_response'})}
    });
  });
}
export function makeJob(name,args={}){
  if(name==='status'&&(args.site===undefined||['all','JLC','MSM','TB','TM','1688','JD'].includes(args.site)))return {type:'status',site:args.site,existing_only:!!args.existing_only};
  if(name==='ping')return {type:'ping'};
  if(name==='misumi_cad'){
    const job=misumiJob(args.item_url,args.model,args.format,args.version);
    if(job)return {...job,existing_only:!!args.existing_only};
    return;
  }
  if(name==='cad'){
    const item=partsRoute('jlcfa',args.item_url);
    if(!item||typeof args.model!=='string'||!/^[A-Za-z0-9_.+()×\/-]{2,150}$/.test(args.model)||!['STEP','STP','SLDPRT','DXF','DWG','IGES'].includes(args.format))return;
    const specified=new URL(item.url).searchParams.get('productModel');
    if(specified&&specified!==args.model)return;
    return {type:'cad',url:item.url,model:args.model,format:args.format,existing_only:!!args.existing_only};
  }
  if(args.site!==undefined&&args.site!=='taobao'){
    const site=args.site,existing_only=!!args.existing_only;
    if(name==='search'&&partsSearch(site,args.query))return {type:'market_search',site,query:args.query.trim(),limit:args.limit,existing_only};
    if(name==='detail'){
      const item=partsRoute(site,args.item_url);
      if(item)return {type:'market_detail',site,url:item.url,existing_only};
    }
    return;
  }
  if(name==='search'&&typeof args.query==='string'&&args.query.trim()&&args.query.length<=120)return {type:'search',query:args.query.trim(),limit:args.limit,existing_only:!!args.existing_only};
  if(name==='detail'&&typeof args.item_url==='string'){
    let url;try{url=new URL(args.item_url)}catch{return}
    if(!['https://item.taobao.com','https://detail.tmall.com'].includes(url.origin)||url.pathname!=='/item.htm'||url.username||url.password)return;
    const id=url.searchParams.get('id'),sku=url.searchParams.get('skuId')||'';
    if(!/^\d{1,24}$/.test(id)||(sku&&!/^\d{1,24}$/.test(sku)))return;
    return {type:'detail',id,sku,tmall:url.hostname==='detail.tmall.com',existing_only:!!args.existing_only};
  }
}

