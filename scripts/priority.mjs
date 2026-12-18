import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ask,makeJob} from './client.mjs';

const sites=Object.freeze({JLC:'jlcfa',MSM:'misumi',TB:'taobao','1688':'1688',JD:'jd'});
const here=fileURLToPath(import.meta.url),folder=path.dirname(here);
const defaults=path.join(folder,'..','assets','priority-defaults.json');
const root=path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'parts-search');
const file=path.join(root,'priorities.json');
const fail=s=>{throw new Error(s)};
function name(s){
  if(typeof s!=='string'||!/^[\p{L}0-9][\p{L}0-9_.+()（）/、& -]{0,39}$/u.test(s)||s.trim()!==s||Object.hasOwn(Object.prototype,s))fail('品类名应为 1 至 40 个字符，以字母、数字或汉字开头。');
  return s;
}
function order(arr){
  if(!Array.isArray(arr)||!arr.length||arr.length>5)fail('每个品类请选择 1 至 5 个渠道。');
  const ids=arr.map(v=>{
    const id=String(v).trim().toUpperCase();
    if(!Object.hasOwn(sites,id))fail('仅支持 JLC、MSM、TB、1688、JD。');
    return id;
  });
  if(new Set(ids).size!==ids.length)fail('同一品类不能重复填写渠道。');
  return ids;
}
function validate(input){
  if(!input||typeof input!=='object'||Array.isArray(input))fail('请使用 JSON 对象保存品类及渠道顺序。');
  const result=Object.create(null);
  for(const [k,v] of Object.entries(input))result[name(k)]=order(v);
  return result;
}
export function current(){
  const exists=fs.existsSync(file);
  const raw=fs.readFileSync(exists?file:defaults,'utf8').replace(/^\uFEFF/,'');
  let data;
  try{data=JSON.parse(raw)}catch{fail('优先级文件 JSON 格式错误，原文件保持不变。')}
  return {config:validate(data),revision:createHash('sha256').update(raw).digest('hex')};
}
export function save(data,revision){
  const checked=validate(data);
  fs.mkdirSync(root,{recursive:true});
  const temp=path.join(root,'.priority-'+randomUUID()+'.tmp');
  const lock=file+'.lock';
  const fd=fs.openSync(lock,'wx');
  try{
    if(current().revision!==revision)fail('配置已被修改，请重新打开设置再保存。');
    fs.writeFileSync(temp,JSON.stringify(checked,null,2)+'\n',{flag:'wx'});
    if(fs.existsSync(file))fs.copyFileSync(file,file+'.bak');
    fs.renameSync(temp,file);
  } finally {fs.closeSync(fd);fs.unlinkSync(lock);if(fs.existsSync(temp))fs.unlinkSync(temp)}
}
export function priorities(category){
  try{
    const {config}=current();
    if(category===undefined)return {status:'ok',categories:config,sites};
    const key=name(category);
    if(!Object.hasOwn(config,key))return {status:'unconfigured',category:key,available:Object.keys(config)};
    return {status:'ok',category:key,order:config[key],sites:config[key].map(code=>sites[code])};
  }catch(e){return {status:'config_error',message:e.message}}
}
export async function searchRank(args){
  if(!args||typeof args.category!=='string'||typeof args.query!=='string')return {status:'invalid'};
  const p=priorities(args.category);if(p.status!=='ok')return p;
  const rank=args.rank??1;
  if(!Number.isInteger(rank)||rank<1||rank>p.sites.length)return {status:'invalid_rank',order:p.order};
  const site=p.sites[rank-1],job=makeJob('search',{...args,site});
  if(!job)return {status:'invalid'};
  const result=await ask(job);
  return {...result,category:p.category,rank,site,channel:p.order[rank-1],order:p.order,next_rank:rank<p.order.length?rank+1:null};
}
function gui(test){
  const csc=['Framework64','Framework'].map(x=>path.join(process.env.SystemRoot,'Microsoft.NET',x,'v4.0.30319','csc.exe')).find(x=>fs.existsSync(x));
  if(!csc)fail('找不到 .NET Framework 编译器，可使用 set 命令修改顺序。');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'parts-ui-')),exe=path.join(tmp,'Priority.exe');
  try{
    const build=spawnSync(csc,['/nologo','/target:winexe','/codepage:65001','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Web.Extensions.dll','/out:'+exe,path.join(folder,'..','assets','Priority.cs')],{windowsHide:true,encoding:'utf8'});
    if(build.status!==0)fail('设置界面编译失败 '+build.stdout);
    const ui=spawnSync(exe,[process.execPath,here,...(test?['--test']:[])],{windowsHide:test,encoding:'utf8'});
    if(ui.status!==0)fail('未能打开或验证设置窗口。'+(ui.stderr||''));
  }finally{if(fs.existsSync(exe))fs.unlinkSync(exe);try{fs.rmdirSync(tmp)}catch{}}
}
async function cli(){
  const [cmd='list',arg,...rest]=process.argv.slice(2);
  const print=o=>console.log(JSON.stringify(o,null,2));
  if(cmd==='gui'||cmd==='test-ui'){gui(cmd==='test-ui');return}
  if(cmd==='search'){
    const [query,...flags]=rest,idx=flags.indexOf('--rank');
    const res=await searchRank({category:arg,query,rank:idx<0?1:Number(flags[idx+1]),existing_only:flags.includes('--existing')});
    print(res);if(!['ok','empty'].includes(res.status))process.exitCode=1;return;
  }
  if(cmd==='list'||cmd==='check'){
    const r=priorities(arg);print({...r,file});if(r.status!=='ok')process.exitCode=1;return;
  }
  const {config,revision}=current();
  if(cmd==='snapshot'){print({config,revision});return}
  if(cmd==='replace'){
    const req=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));
    save(req.config,req.revision);return;
  }
  if(cmd==='init'){if(!fs.existsSync(file))save(config,revision)}
  else if(cmd==='set'){config[name(arg)]=order(rest.flatMap(v=>v.split(/[\s,，、>→]+/).filter(Boolean)));save(config,revision)}
  else if(cmd==='remove'){if(!Object.hasOwn(config,name(arg)))fail('找不到该品类。');delete config[arg];save(config,revision)}
  else fail('可用命令：gui、list、check、set、remove、search。');
  print({status:'ok',file,categories:current().config});
}
if(process.argv[1]&&path.resolve(process.argv[1]).toLowerCase()===here.toLowerCase())cli().catch(e=>{console.error(e.message);process.exitCode=1});

