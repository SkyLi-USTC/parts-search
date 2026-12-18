// Windows, current user only. No shell interpretation of paths or remote downloads.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const join=path.join,env=process.env,source=path.resolve(__dirname,'..'),home=path.resolve(env.CODEX_HOME||join(env.USERPROFILE,'.codex'));
const skill=join(home,'skills','parts-search'),area=join(env.LOCALAPPDATA,'CodexTools'),live=join(area,'parts-search'),legacy=join(area,'taobao-search','edge');
const server=join(skill,'scripts','server.mjs'),key='Software\\Microsoft\\Edge\\NativeMessagingHosts\\cn.local.taobao_reader';
const ext='gjkgmpblobcjgkbgdihacdlipnkidcfp',name='parts-search',manifest='checksums.json',mode=process.argv[2];
const fail=m=>{throw Error(m)},read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f)),save=(f,o)=>fs.writeFileSync(f,JSON.stringify(o,null,2),{flag:'wx'}),exists=fs.existsSync;
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const same=(a,b)=>!!a&&!!b&&path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
const native=root=>join(root,'native.json'),script=join(source,'scripts','read.mjs');
function run(file,args,extra={}){
 const res=cp.spawnSync(file,args,{windowsHide:true,timeout:45000,encoding:'utf8',env:{...env,...extra}});
 if(res.error)fail(file+' '+res.error.message);
 return res;
}
const versions=require('./version.cjs'),release=versions.readVersion(source);
const settings=join(area,'parts-search-settings');
function reg(action='get',panel=false){
 const pre='$ErrorActionPreference="Stop"; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $h=[Microsoft.Win32.Registry]::CurrentUser; $k=$env:PARTS_REG; $v=$env:PARTS_JSON; $x=$h.OpenSubKey($k); $old=if($x){$x.GetValue("");$x.Close()}; ';
 const ops={get:'if($old){[Console]::Write($old)}',add:'if($old){throw "Host conflict"}; $t=$h.CreateSubKey($k);$t.SetValue("",$v);$t.Close()',remove:'if($old -eq $v){$t=$h.OpenSubKey($k,$true);$t.DeleteValue("");$empty=($t.ValueCount -eq 0 -and $t.SubKeyCount -eq 0);$t.Close();if($empty){$h.DeleteSubKey($k)}}'};
 const r=run(join(env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',pre+ops[action]],{PARTS_REG:panel?key+'_settings':key,PARTS_JSON:native(panel?settings:live)});
 if(r.status!==0)fail('无法访问当前用户的 Edge 本机通信配置。'+r.stderr.slice(0,180));
 return r.stdout.trim();
}
function mcp(){
 const r=run('codex.exe',['mcp','get',name,'--json']);
 if(r.status===0){const cfg=JSON.parse(r.stdout);return {enabled:cfg.enabled,own:same(cfg.transport?.args?.[0],server)&&cfg.transport.args.length===1&&same(cfg.transport.command,process.execPath)}}
 if(/No MCP server named/.test(r.stderr+r.stdout))return null;
 fail('无法读取 Codex MCP 配置，请检查 codex.exe 是否支持 mcp get。');
}
function verify(root){
 const list=json(join(root,manifest));
 if(list.VERSION){
  const v=versions.readVersion(root);
  if(versions.skillVersion(root)!==v||versions.extensionVersion(root)!==v)fail('技能、扩展与发布版本不一致。');
 }
 const id=crypto.createHash('sha256').update(Buffer.from(json(join(root,'assets','edge-extension','manifest.json')).key,'base64')).digest('hex').slice(0,32).replace(/./g,x=>String.fromCharCode(97+parseInt(x,16)));
 if(id!==ext)fail('扩展标识不匹配。');
 for(const [f,h] of Object.entries(list)){
  if(!/^[\w.\/\u4e00-\u9fff-]+$/u.test(f)||f.includes('..')||f.startsWith('/')||hash(join(root,f))!==h)fail('安装包校验失败 '+f);
 }
 return Object.keys(list).concat(manifest);
}
function copy(root,target,files){
 fs.mkdirSync(target,{recursive:true});
 for(const f of files){
  const out=join(target,f);fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.copyFileSync(join(root,f),out,fs.constants.COPYFILE_EXCL);
 }
}
function archive(dir,root){
 if(![live,skill,settings].includes(dir)||!exists(dir)||fs.lstatSync(dir).isSymbolicLink())fail('目录异常，停止移动。');
 const dest=join(root,'parts-search-backups',Date.now()+'-'+crypto.randomBytes(4).toString('hex'));
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.renameSync(dir,dest);
 console.log('已保留备份',dest);
}
function build(folder,files){
 const csc=['Framework64','Framework'].map(x=>join(env.SystemRoot,'Microsoft.NET',x,'v4.0.30319','csc.exe')).find(exists);
 if(!csc)fail('缺少 Windows .NET Framework C# 编译器。');
 const pipe='TaobaoReader_'+crypto.randomBytes(12).toString('hex');
 fs.mkdirSync(folder,{recursive:true});
 const cs=join(folder,'Reader.cs'),exe=join(folder,'TaobaoReader.exe');
 fs.writeFileSync(cs,read(join(source,'assets','Reader.cs.in')).replaceAll('__EXTID__',ext).replaceAll('__PIPE__',pipe),{flag:'wx'});
 const result=run(csc,['/nologo','/target:exe','/optimize+','/out:'+exe,cs]);
 if(result.status!==0)fail('编译失败 '+result.stdout.slice(-360));
 save(join(folder,'settings.json'),{id:ext,pipe});
 save(native(folder),{name:'cn.local.taobao_reader',description:'Local product connector',type:'stdio',path:join(live,'TaobaoReader.exe'),allowed_origins:['chrome-extension://'+ext+'/']});
 copy(source,folder,files.filter(x=>x.startsWith('assets/edge-extension/')));
 save(join(folder,'owned.json'),{version:2,host:hash(exe)});
}
function valid(root){
 try{
  const m=json(native(root)),s=json(join(root,'settings.json'));
  return same(m.path,join(root,'TaobaoReader.exe'))&&exists(m.path)&&s.id===ext&&/^TaobaoReader_[a-f0-9]{24}$/i.test(s.pipe)&&m.allowed_origins.length===1&&m.allowed_origins[0]==='chrome-extension://'+ext+'/';
 }catch{return false}
}
function installed(){
 return exists(join(skill,manifest))&&hash(join(skill,manifest))===hash(join(source,manifest));
}
function settingsState(){
 const registered=reg('get',true),exe=join(settings,'Settings.exe');
 if(!registered&&!exists(settings))return 'missing';
 if(!same(registered,native(settings))||!exists(exe)||!exists(join(settings,'owned.json'))||fs.lstatSync(settings).isSymbolicLink())return 'conflict';
 const m=json(native(settings)),owner=json(join(settings,'owned.json'));
 return m.name==='cn.local.taobao_reader_settings'&&same(m.path,exe)&&owner.host===hash(exe)&&same(owner.home,home)&&same(owner.node,process.execPath)&&m.allowed_origins.length===1&&m.allowed_origins[0]==='chrome-extension://'+ext+'/'?'ok':'conflict';
}
function installSettings(){
 if(settingsState()==='ok')return;
 if(settingsState()!=='missing')fail('扩展设置服务已存在且不匹配，未覆盖。');
 const csc=['Framework64','Framework'].map(x=>join(env.SystemRoot,'Microsoft.NET',x,'v4.0.30319','csc.exe')).find(exists);
 if(!csc)fail('缺少 .NET Framework 编译器。');
 const stage=join(area,'panel-staging-'+crypto.randomBytes(8).toString('hex'));
 fs.mkdirSync(stage,{recursive:true});
 const cs=join(stage,'Settings.cs'),exe=join(stage,'Settings.exe');
 const vars={__NODE__:process.execPath,__HOME__:home,__SCRIPT__:join(skill,'scripts','settings-host.mjs'),__EXTID__:ext};
 fs.writeFileSync(cs,read(join(source,'assets','Settings.cs.in')).replace(/__(?:NODE|HOME|SCRIPT|EXTID)__/g,k=>vars[k]),{flag:'wx'});
 const r=run(csc,['/nologo','/target:exe','/optimize+','/out:'+exe,cs]);
 if(r.status!==0)fail('设置服务编译失败。'+r.stdout.slice(-280));
 save(native(stage),{name:'cn.local.taobao_reader_settings',description:'Local parts-search settings',path:join(settings,'Settings.exe'),type:'stdio',allowed_origins:['chrome-extension://'+ext+'/']});
 save(join(stage,'owned.json'),{host:hash(exe),home,node:process.execPath});
 fs.renameSync(stage,settings);
 try{reg('add',true)}catch(e){fs.renameSync(settings,stage);throw e}
}
function check(){
 const r=reg(),c=mcp(),root=same(r,native(legacy))?legacy:same(r,native(live))?live:null;
 const packageOK=installed()&&!!verify(skill);
 const ans=JSON.parse(run(process.execPath,[script,'ping']).stdout);
 const panel=settingsState()==='ok';
 const probe=packageOK&&c?.own&&c.enabled?run(process.execPath,[join(skill,'scripts','version.cjs')]):null;
 const v=probe?.stdout?JSON.parse(probe.stdout):{};
 const ok=!!(packageOK&&probe?.status===0&&v.skill===release&&v.mcp===release&&ans.status==='ok'&&ans.version===release);
 console.log('目标版本  '+release);
 console.log('技能      '+(v.skill||'未确认')+'   '+(packageOK?'校验通过':'请检查安装目录'));
 console.log('MCP       '+(v.mcp||'未确认')+'   '+(v.mcp===release?'初始化成功':'请检查 MCP 配置'));
 console.log('Edge      '+(ans.version||ans.status)+'   '+(ans.version===release?'已加载':'请在 edge://extensions/ 重新加载'));
 console.log('本机通信  '+(root&&valid(root)?'正常':'待检查')+'   设置服务  '+(panel?'已登记':'待检查'));
 if(root===live)console.log('扩展目录',join(live,'assets','edge-extension'));
 if(ok&&root&&valid(root)&&panel)console.log('三个组件版本一致，检查通过。');
 else {console.log('检查未通过，请按上面的提示处理。');process.exitCode=1}
}
function upgrade(files,old){
 const previous=['d7289c485899370d23632232fb238196c2be2eb728fc9a605fc85eeeb01dfa79','1001184857e82477613670e2a941e1edcc3939b579f29da0988d7a7f261cfc97','8a590a0d80270511e9dbf7c0abc52d7f3d49eaeddaa33ac658637c14d4c6ceae','002b6ca05ecc5fb285152e26a909b0b59c4fa9f0fbddaec9874608f29c31c877','4dcb917b0d451768fe9e52b718d4cbd205d4c498fc4f6bf5857bd9cbc7ee840e','5edec0319a18029b57224400b39e5ce2de627ba7d13dda366aae116b62615ee6','dd5f8730e08456d1e19e30ccd3e02df6d820fe422165152e27783ca5c4188f71','af3bc0c3ecbadc89810cd9d7d66c2baed074b18e97af011de45e08095795ef57','f45e7c566219785a4f5fed13dbecc0ec54ba48be08760d03ba7b2e82c606c7c4'];
 if(!previous.includes(hash(join(skill,manifest))))fail('已有其他版本的技能，未覆盖。');
 verify(skill);
 const prev=json(join(skill,manifest)),list=json(join(source,manifest));
 const backup=join(home,'parts-search-backups','upgrade-'+Date.now()+'-'+crypto.randomBytes(4).toString('hex'));
 const plans=[];
 function plan(root,sub,f){
   const dest=join(root,f);
   if(fs.lstatSync(root).isSymbolicLink())fail('目标为链接，未覆盖。');
   for(let dir=path.dirname(dest);!same(dir,root);dir=path.dirname(dir)){
    if(!dir.startsWith(root+path.sep)||fs.lstatSync(dir).isSymbolicLink())fail('目录异常，未覆盖。');
   }
   if(exists(dest)){
    if(fs.lstatSync(dest).isSymbolicLink())fail('检测到链接，未覆盖。');
    const current=hash(dest);
    if(f!==manifest&&current===list[f])return;
    if(f!==manifest&&current!==prev[f])fail('文件有本地改动，未覆盖 '+f);
   }
   plans.push({dest,src:join(source,f),save:exists(dest)?join(backup,sub,f):null});
 }
 for(const f of files)if(!old&&f.startsWith('assets/edge-extension/'))plan(live,'runtime',f);
 for(const f of files)plan(skill,'skill',f);
 for(const t of plans)if(t.save){fs.mkdirSync(path.dirname(t.save),{recursive:true});fs.copyFileSync(t.dest,t.save,fs.constants.COPYFILE_EXCL)}
 const applied=[];
 try{
   for(const t of plans){
     if(t.save)applied.push(t);
     fs.copyFileSync(t.src,t.dest,t.save?0:fs.constants.COPYFILE_EXCL);
     if(!t.save)applied.push(t);
   }
   verify(skill);
 }catch(e){
   for(const t of applied.reverse()){
     if(t.save)fs.copyFileSync(t.save,t.dest);
     else if(exists(t.dest)&&hash(t.dest)===hash(t.src))fs.unlinkSync(t.dest);
   }
   throw e;
 }
 console.log('已更新到统一版本 '+release+'，原文件备份在',backup);
 if(plans.some(t=>t.src.includes('edge-extension')))console.log('在 Edge 重新加载扩展，并确认商城首页权限。扩展目录',join(old?skill:live,'assets','edge-extension'));
 console.log('完全重启 Codex 或新建会话以加载新版工具。');
}
function install(files){
 const r=reg(),old=same(r,native(legacy)),fresh=!r,c=mcp();
 if(c&&!c.own)fail('已有其他同名 MCP，未覆盖。');
 if(c&&!c.enabled)fail('同名 MCP 已停用，请检查 Codex 设置。');
 if(!fresh&&!(old||same(r,native(live))))fail('本机通信已指向其他目录，未覆盖。');
 if(old&&exists(live)||fresh&&exists(live))fail('已有其他运行目录，未覆盖。');
 if(!fresh&&!valid(old?legacy:live))fail('现有本机通信配置不完整，未覆盖。');
 if(exists(skill)){if(!installed()){if(!fresh&&c?.own&&c.enabled)return upgrade(files,old);fail('同名技能与安装环境不匹配，未覆盖。')}verify(skill)}
 const stage=join(area,'parts-staging-'+crypto.randomBytes(6).toString('hex'));
 let added=false,host=false,registered=false;
 try{
  if(fresh)build(stage,files);
  if(!exists(skill)){
   const tmp=join(home,'parts-staging-'+crypto.randomBytes(6).toString('hex'));
   copy(source,tmp,files);verify(tmp);fs.mkdirSync(path.dirname(skill),{recursive:true});fs.renameSync(tmp,skill);added=true;
  }
  if(fresh){fs.renameSync(stage,live);host=true;reg('add');registered=true}
  if(!c){
   const res=run('codex.exe',['mcp','add',name,'--',process.execPath,server]);
   if(res.status!==0)fail('无法添加 MCP。'+res.stderr.slice(0,180));
  }
 }catch(e){
  if(registered)reg('remove');
  if(host)archive(live,area);
  if(added)archive(skill,home);
  throw e;
 }
 console.log('技能和 MCP 已就绪。',skill);
 if(old)console.log('已复用旧版淘宝本机服务。若原扩展仍为 1.x，请按指南升级。新版目录',join(skill,'assets','edge-extension'));
 else console.log('请在 edge://extensions/ 加载此目录',join(live,'assets','edge-extension'));
 console.log('加载完成后运行 Check.cmd，再新开 Codex 会话。');
}
function remove(){
 if(!installed())fail('找不到本包安装的同版本技能，未更改系统。');
 const r=reg(),c=mcp(),owned=same(r,native(live));
 if(owned&&(!valid(live)||json(join(live,'owned.json')).host!==hash(join(live,'TaobaoReader.exe'))))fail('无法确认本机程序归属，未卸载。');
 if(owned&&JSON.parse(run(process.execPath,[script,'ping']).stdout).status==='ok')fail('请先在 Edge 中移除本包扩展，再执行卸载。');
 if(c?.own&&run('codex.exe',['mcp','remove',name]).status!==0)fail('MCP 移除失败。');
 if(settingsState()==='ok'){reg('remove',true);archive(settings,area)}
 if(owned){reg('remove');archive(live,area)}
 if(!same(source,skill))archive(skill,home);
 else console.log('正在已安装目录中运行，请手动移出技能目录',skill);
 console.log('操作完成。旧版淘宝服务和其他 MCP 保持原样。');
}
try{
 if(process.platform!=='win32'||parseInt(process.versions.node)<20)fail('需要 Windows 和 Node.js 20 或更高版本。');
 const files=verify(source);
 if(mode==='install'){
   if(settingsState()==='conflict')fail('设置服务注册冲突，未覆盖。');
   const checked=run(process.execPath,[join(source,'scripts','version.cjs')]);
   if(checked.status!==0)fail('安装包的组件版本或 MCP 初始化检查未通过。');
   install(files);
   installSettings();
   const p=run(process.execPath,[join(skill,'scripts','priority.mjs'),'init']);
   if(p.status!==0)fail('原配置未覆盖，请检查优先级文件。'+p.stderr);
   console.log('渠道顺序可用 Priority.cmd 设置。配置保存在',join(home,'parts-search','priorities.json'));
 }
 else if(mode==='check')check();
 else if(mode==='remove')remove();
 else fail('用法：node scripts/setup.cjs install | check | remove');
}catch(e){console.error(e.message);process.exitCode=1}
