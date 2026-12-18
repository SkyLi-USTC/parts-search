'use strict';
const $=id=>document.getElementById(id);
const stores={JLC:['嘉立创 FA','https://www.jlcfa.com/'],MSM:['米思米','https://www.misumi.com.cn/'],TB:['淘宝','https://www.taobao.com/'],TM:['天猫','https://www.tmall.com/'],'1688':['1688','https://www.1688.com/'],JD:['京东','https://www.jd.com/']};
const ids=['JLC','MSM','TB','1688','JD'],panelIds=['JLC','MSM','TB','TM','1688','JD'];
const statuses={signed:'已登录',guest:'需登录',verify:'需验证',unknown:'未确认',pending:'检查中',none:'未检查'};
const reasons={buyer_logout:'1688 账号菜单已显示退出或切换账号入口',buyer_profile:'1688 买家栏已显示会员信息',buyer_avatar:'有头像，但没有明确的会员或退出标志',buyer_bar:'买家工具栏未显示账号状态',buyer_component:'买家组件尚未显示账号栏',buyer_missing:'页面未显示 1688 买家工具栏',profile:'账号栏已显示会员信息',member:'会员菜单已启用',logout:'页面显示退出登录入口',login:'页面显示登录入口',challenge:'请在网站完成验证',no_tab:'没有打开受支持的页面，点此检查首页',no_header:'页面未显示账号栏',no_signal:'账号栏没有明确的登录提示',conflict:'登录提示有冲突，请重新核对首页',loading:'账号栏尚未加载稳定',redirect:'首页发生跳转，无法核实登录',timeout:'页面读取超时',permission:'请检查扩展的网站访问权限',blocked:'页面暂时无法读取',closed:'检查页已关闭'};
const short={buyer_avatar:'待核实',buyer_bar:'无账号信息',buyer_component:'组件未就绪',buyer_missing:'无买家栏',no_tab:'无页面',no_header:'无账号栏',no_signal:'无提示',conflict:'提示冲突',loading:'加载未完',redirect:'已跳转',timeout:'读取超时',permission:'无权限',blocked:'读取失败',closed:'页已关闭'};
$('auto').checked=localStorage.getItem('autoUnknown')==='on';
$('auto').onchange=()=>{localStorage.setItem('autoUnknown',$('auto').checked?'on':'off');if($('auto').checked)message('scan')};
const edge=chrome.runtime.getManifest().version;
let config=Object.create(null),current='',revision='',dirty=false,editing=false,order=[],stamp='',loaded=false,pending=false;
const button=(t,cls,action)=>{const b=document.createElement('button');b.textContent=t;b.className=cls;b.onclick=action;return b};
const span=(t,cls)=>{const s=document.createElement('span');s.textContent=t;s.className=cls;return s};
function note(message,error=false){$('note').textContent=message;$('note').className=error?'err':''}
function version(v={}){
 const ok=v.skill===edge&&v.mcp===edge;
 $('versions').textContent='v'+edge+'  ·  '+(ok?'版本一致':v.skill?'版本不一致':'待核对版本');
 $('versions').className=ok?'':'warn';
 $('versionInfo').textContent='技能 '+(v.skill||'未知')+'　 MCP '+(v.mcp||'未知')+'　 Edge '+edge+(ok?'':'。请运行 Check.cmd 核对。');
}
$('versions').onclick=()=>{$('versionInfo').hidden=!$('versionInfo').hidden};
function drawSites(state){
 $('connection').textContent=state.online?'本机在线':'点此重连';
 $('connection').className=state.online?'on':'';
 const key=JSON.stringify([state.recent,state.checking,state.scanning]);
 if(stamp===key)return;stamp=key;
 $('auto').disabled=$('refresh').disabled=state.scanning;
 const checking=state.checking||[];
 $('refresh').textContent='↻ 检查全部';
 const frag=document.createDocumentFragment();
 for(const id of panelIds){
   const [title,url]=stores[id],r=state.recent[id],reason=r?.reason,st=checking.includes(id)?'pending':r?.status||'none';
   const line=document.createElement('div');line.className='site';
   const a=document.createElement('a');a.textContent=title;a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.title='打开'+title+'首页';
   const b=button((st==='unknown'&&short[reason])||statuses[st]||'未确认','state '+st,()=>message('scan',true,id));
   b.prepend(span('','dot'));b.disabled=state.scanning;
   const last=r?new Date(r.time).toLocaleString('zh-CN',{hour12:false}):'';
   const source={home:'后台首页',tab:'已有页面',unavailable:'读取失败'}[r?.source];
   b.title=st==='pending'?'正在检查'+title:[reasons[reason],source,last,'点击单独检查'+title].filter(Boolean).join(' · ');
   b.setAttribute('aria-label',title+'，'+b.textContent+'，点击单独检查');
   line.append(a,b);frag.append(line);
 }
 $('sites').replaceChildren(frag);
 $('last').textContent=state.scanning?'正在检查 '+(checking.map(id=>stores[id]?.[0]).join('、')||'页面')+'，关闭面板后可继续。':'显示上次结果，悬停看时间。点状态单独检查，点站名打开官网。';
}
let poll;
async function message(type,fresh=false,site){
 clearTimeout(poll);
 try{
   const request=type==='scan'?{type,fresh,site,auto:!fresh&&$('auto').checked}:{type};
   const s=await chrome.runtime.sendMessage(request);
   if(s)drawSites(s);
   if(s?.scanning)poll=setTimeout(()=>message('state'),750);
 }
 catch{$('connection').textContent='请重新加载';$('last').textContent='扩展未连接，暂时无法检查。'}
}
$('refresh').onclick=()=>message('scan',true);
$('connection').onclick=()=>message('reconnect');
function changed(){dirty=true;$('save').disabled=false;note('有未保存的更改')}
function refreshNames(){
 $('category').replaceChildren(...Object.keys(config).map(n=>new Option(n,n)));
 $('category').value=current;$('remove').disabled=!current||pending;
 $('category').disabled=!current||pending;drawRows();
}
function drawRows(){
 const selected=current?config[current]:[];
 order=current?[...selected,...ids.filter(k=>!selected.includes(k))]:[];
 const frag=document.createDocumentFragment();
 order.forEach((id,i)=>{
   const row=document.createElement('div'),on=selected.includes(id);
   row.className='row'+(on?'':' off');
   const label=document.createElement('label'),check=document.createElement('input');
   check.type='checkbox';check.checked=on;check.disabled=pending;
   check.onchange=()=>{
     config[current]=check.checked?[...selected,id]:selected.filter(x=>x!==id);
     changed();drawRows();
   };
   label.append(check,span(id,'code'),span(id==='TB'?'淘宝 / 天猫':id==='1688'?'阿里巴巴':stores[id][0],''));
   row.append(span(on?String(i+1):'–','rank'),label);
   for(const d of [-1,1]){
    const b=button(d<0?'↑':'↓','arrow',()=>{
      [selected[i],selected[i+d]]=[selected[i+d],selected[i]];
      changed();drawRows();
    });
    b.title=(d<0?'上移':'下移')+stores[id][0];b.setAttribute('aria-label',b.title);
    b.disabled=pending||!on||i+d<0||i+d>=selected.length;row.append(b);
   }
   frag.append(row);
 });
 $('rows').replaceChildren(frag);
}
function toggleAdd(open){editing=open;$('new').hidden=!open;$('choose').hidden=open;$('name').value='';if(open)$('name').focus()}
$('add').onclick=()=>toggleAdd(!editing);$('cancel').onclick=()=>toggleAdd(false);
$('create').onclick=()=>{
 const n=$('name').value.trim();
 if(!/^[\p{L}0-9][\p{L}0-9_.+()（）/、& -]{0,39}$/u.test(n)||Object.hasOwn(Object.prototype,n))return note('请填写有效的品类名。',true);
 if(Object.hasOwn(config,n))return note('品类已存在。',true);
 config[n]=[...(current?config[current]:ids)];current=n;toggleAdd(false);changed();refreshNames();
};
$('name').onkeydown=e=>{if(e.key==='Enter')$('create').click();if(e.key==='Escape')toggleAdd(false)};
$('remove').onclick=()=>{
 if(!current||!confirm('移除“'+current+'”的排序？保存后生效。'))return;
 delete config[current];current=Object.keys(config)[0]||'';changed();refreshNames();
};
$('category').onchange=()=>{current=$('category').value;drawRows()};
async function sync(write){
 if(pending)return;
 if(write){
  if(!loaded||!dirty)return;
  const invalid=Object.keys(config).find(n=>!config[n].length);
  if(invalid)return note('“'+invalid+'”至少选一个渠道。',true);
 }else if(dirty&&!confirm('重新读取会放弃未保存的更改。继续吗？'))return;
 pending=true;toggleAdd(false);$('save').disabled=true;$('reset').disabled=true;$('add').disabled=true;
 refreshNames();note(write?'保存中…':'读取中…');
 try{
   const r=await chrome.runtime.sendNativeMessage('cn.local.taobao_reader_settings',write?{action:'save',config,revision}:{action:'load'});
   if(!r?.ok){note(r?.error||'读取配置失败。',true);return}
   config=Object.assign(Object.create(null),r.config);revision=r.revision;loaded=true;dirty=false;
   version(r.versions);
   if(!Object.hasOwn(config,current))current=Object.keys(config)[0]||'';
   note(write?'已保存，下次检索生效。':'勾选渠道，用箭头调整顺序。');
 }catch{note('配置服务不可用，请运行 Install.cmd。',true)}
 finally{pending=false;$('save').disabled=!dirty;$('reset').disabled=false;$('add').disabled=!loaded;refreshNames()}
}
$('reset').onclick=()=>sync(false);$('save').onclick=()=>sync(true);
version();sync(false);message($('auto').checked?'scan':'state');
