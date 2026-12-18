// No account names, page text, cookies, page URLs or identifiers leave the tab.
const stores={
 JLC:['https://www.jlcfa.com/','www.jlcfa.com'],
 MSM:['https://www.misumi.com.cn/','www.misumi.com.cn'],
 TB:['https://www.taobao.com/','www.taobao.com','s.taobao.com','item.taobao.com'],
 TM:['https://www.tmall.com/','www.tmall.com','detail.tmall.com'],
 '1688':['https://www.1688.com/','www.1688.com','s.1688.com','detail.1688.com'],
 JD:['https://www.jd.com/','www.jd.com','search.jd.com','item.jd.com']
};
const recent=Object.create(null),checking=new Set();
const siteOrder=['JLC','MSM','TB','TM','1688','JD'];
let scanning=false;
// Executed in the isolated world. Only fixed labels ever cross the boundary.
function inspectLogin(kind,expected,detail=false,expand=false){
 const answer=(status,reason)=>detail?{status,reason}:status;
 if(location.href!==expected||!document.body)return answer('unknown','loading');
 const scopes=[document];
 if(kind==='MSM'||kind==='1688'){
   for(const scope of scopes){
     if(scopes.length>=48)break;
     for(const el of scope.querySelectorAll('msm-header,msm-top,buyer-workbench,workbench-top-menu,buyer-workbench-header,alibaba-header,alibar-v4,alibar-header,workbench-app,workbench-top-menu-user,workbench-top-menu-user-info,workbench-top-menu-drop-down,workbench-user-info,workbench-header,workbench-top-bar,[class*="topMenu"]')){
       if(el.shadowRoot&&!scopes.includes(el.shadowRoot))scopes.push(el.shadowRoot);
     }
     if(scope!==document)for(const el of scope.querySelectorAll('*')){
       if(scopes.length>=48)break;
       if(el.shadowRoot&&!scopes.includes(el.shadowRoot))scopes.push(el.shadowRoot);
     }
   }
 }
 const visible=e=>{
   if(!e||!e.getClientRects().length)return false;
   if(e.checkVisibility&&!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
   const r=e.getBoundingClientRect();
   return r.width>0&&r.height>0&&r.right>0&&getComputedStyle(e).visibility==='visible';
 };
 const find=sel=>scopes.flatMap(s=>[...s.querySelectorAll(sel)].filter(visible));
 const text=e=>(e?.innerText||'').trim().replace(/\s+/g,' ');
 const has=sel=>find(sel).length>0;
 const verify=/访问受限|安全验证|请完成验证|请拖动滑块|验证拦截|操作过于频繁|京东验证|滑动验证/;
 if(verify.test(document.title)||has('iframe[src*="captcha"],iframe[src*="punish"],#nc_1_n1z,#baxia-dialog-content')||
   find('h1,h2,[role="dialog"],header').some(e=>verify.test(text(e).slice(0,110)))||
   (document.body.childElementCount<10&&verify.test(text(document.body).slice(0,180))))return answer('verify','challenge');
 const ali='#J_SiteNavLogin .site-nav-user a:first-child,.site-nav-login-info-nick,.site-nav-user .site-nav-user-nick,.sn-user-nick,.sn-login-info .sn-user-name';
 const profile={
   JLC:'nav button[data-jspm="up"],header button[data-jspm="up"],nav [class*="username" i],nav [class*="user-name" i],header [class*="nickname" i]',
   MSM:'.uTop .lc-name,.myprofile .hello_user,.msm-top .lc-name,.uTop .customer_name,.top_aside_info [href^="/my/"],header [class*="userName" i],header [class*="memberName" i]',
   TB:ali,TM:ali,
   '1688':'#alibar .account-name,#alibar .username,#alibar .member-name,#alibar .user-name,[data-spm="duserInfo_loginPop_nick"],[class*="avatarLogo"] [class*="nick" i],.userInfo .userId,.userInfo .userName',
   JD:'#ttbar-login .nickname,#ttbar-login .link-user,#ttbar-login-2024 .nickname,#ttbar-login-2024 .link-user,[id^="ttbar-login"] [class*="userNickName" i]'
 }[kind];
 const named=e=>{
   const t=text(e);
   return t.length>0&&t.length<90&&!/登录|注册|游客|我的账号|会员中心|^欢迎您?$|^你好[，,！! ]*$|^您好[，,！! ]*$|^客编\s*(?:undefined|null|--)?$|^--$|^undefined$/.test(t);
 };
 const name=profile&&find(profile).some(named);
 const member=kind==='MSM'&&has('.uTop .login_profile,.myprofile .hello_user + .personal_type,.uTop .personal_type')||
   kind==='JLC'&&find('nav button').some(e=>/^客编\s*[\w-]*\d/.test(text(e)));
 const roots=find('header,nav,#site-nav,#J_SiteNav,#J_SiteNavLogin,#shortcut,[id^="ttbar-login"],#sn-bd,#alibar,.site-nav,.topbar,.msm-top,.uTop,.myprofile,.site-nav-sign,.sn-login-info,[class*="top-bar" i],[class*="topBar"],[class*="header" i],[class*="userInfo" i],[class*="avatarLogo"],[class*="member-info" i]').filter(e=>e.offsetHeight<380);
 const labels=roots.map(text).filter(t=>t.length<1300);
 const logout=labels.some(t=>/退出登录|退出账号|安全退出|退出帐号|注销登录|退出当前账号/.test(t))||
   roots.some(r=>[...r.querySelectorAll('a,button,[role="button"]')].some(e=>visible(e)&&/^退出$/.test(text(e))))||
   has('button[aria-label="退出登录"],.lc-logout a');
 const guest=has('.uTop .top_loginbtn,.site-nav-sign a.h,.sn-login-info .sn-login,[id^="ttbar-login"] .link-login,nav button[data-jspm="lg"],[class*="avatarLogo"] [class*="loginTitle"]')||
   labels.some(t=>/请登录|请先登录|登录\s*[|丨/·、]?\s*(免费)?注册|免费注册\s*[|丨/·、]?\s*登录|^(用户|会员|立即)?登\s*录$/.test(t))||
   /用户登录|登录京东|请登录后继续/.test(document.title)||has('input[type="password"],iframe[src*="login.taobao.com"],iframe[src*="login.1688.com"]');
 // Only the extension's own inactive 1688 home tab may open the account
 // flyout. No clicks, no navigation and no events on user-owned pages.
 let buyer=false,buyerLogout=false,buyerGuest=false,diagnosis='',signals;
 if(kind==='1688'){
   const avatarSel='[data-spm="duserInfo_avatar"],[class*="avatarLogo"],.userInfo .avatar,.userInfo .userAvatar';
   const avatars=find(avatarSel);
   const controls=find('[data-spm^="duserInfo_"],[class*="userInfo"],[class*="topMenu"],workbench-top-menu-user-info,#alibar,#alibar-v4,buyer-workbench');
   const region='[class*="userInfo" i],[class*="user-info" i],[class*="avatarLogo"],[class*="loginPop"],[class*="userPanel"],[class*="userCard"],#alibar,#alibar-v4,[data-spm^="duserInfo_"],workbench-top-menu-user-info';
   const local=e=>!!e.closest(region)||!!e.getRootNode().host?.matches('workbench-top-menu-user-info');
   const userLabel=/^(?:你好|您好|欢迎|欢迎光临|Hi|Hello|我的1688|我的阿里|买家中心|采购商|个人中心|会员|用户|账号|我的|我的账户|会员中心|工作台|阿里巴巴|1688|加载中|未登录|请登录|登录|登录\/注册|采购工作台|我的工作台)[！!，,、\s…。.]*$/i;
   const personal=e=>named(e)&&!userLabel.test(text(e))&&!/注册|登录|登陆|请登|欢迎来到|完善资料|开通会员|享权益|立即开通|新用户|^[-_.…\s]+$/.test(text(e));
   const nick='[data-spm="duserInfo_loginPop_nick"],[class*="nickName" i],[class*="userNick" i],[class*="userName" i],[class*="memberName" i],[class*="userId" i],[class*="loginId" i],.user-id,.user-name,.user-nick';
   const logoutSel='[data-spm="duserInfo_loginPop_dunlogin"],[name="AlibarMe.Logout"],[data-spm$="_dunlogin"],a[href*="login.1688.com/member/signout"],a[href*="login.1688.com/member/logout"]';
   buyerGuest=avatars.some(e=>/登录|登陆|注册/.test(text(e)))||
     find('[class*="notLoginTitle"],[class*="toLoginBtn"],[name="AlibarMe.Login"]').some(e=>/登录|登陆/.test(text(e)));
   buyerLogout=has(logoutSel)||find('a,button,[role="menuitem"],[class*="userActionLabel"],[class*="logout" i]').some(e=>/^(?:退出登录|退出登陆|安全退出|退出账号|切换帐号|切换账号)$/.test(text(e))&&(local(e)||e.matches('[class*="userActionLabel"],[class*="logout" i]')));
   buyer=find(nick).some(e=>local(e)&&personal(e))||
     avatars.some(e=>personal(e)&&(e.querySelector('img,[class*="nick" i],[class*="userName" i],[class*="userId" i]')||
       e.matches('[data-spm="duserInfo_avatar"]')&&e.querySelector('[class*="avatar" i], [class*="name" i]')));
   // The signed-in flyout may be mounted but collapsed. Require its
   // account-specific control and a visible avatar in the same component.
   if(!buyer&&!buyerGuest)buyer=avatars.some(e=>{
     const root=e.closest('[class*="userInfo" i],.user-info')||e.parentElement?.parentElement;
     return root&&!!root.querySelector(logoutSel)&&!!root.querySelector('[data-spm="duserInfo_loginPop_nick"],[name="AlibarMe.Logout"],[data-spm="duserInfo_loginPop_dunlogin"]');
   });
   const target=avatars[0]||find('[data-spm="duserInfo"],[class*="userInfo"] [class*="avatar" i],#alibar .username')[0];
   diagnosis=target?'buyer_avatar':controls.length?'buyer_bar':scopes.length>1?'buyer_component':'buyer_missing';
   if(detail)signals={
     workbench:!!document.querySelector('buyer-workbench'),nested:scopes.length>1,menu:controls.length>0,
     avatar:avatars.length>0,avatarText:avatars.some(e=>!!text(e)),avatarImage:avatars.some(e=>!!e.querySelector('img')),
     avatarEntry:has('[data-spm="duserInfo_avatar"]'),nickname:find(nick).some(e=>local(e)),trigger:!!target,
     flyout:has('[data-spm^="duserInfo_loginPop_"],[class*="loginPop"]'),accountActions:has('[class*="userActionLabel"]'),
     collapsedExit:scopes.some(s=>!!s.querySelector(logoutSel)),toolbar:has('#alibar,#alibar-v4,[class*="alibar" i]')
   };
   if(expand&&target&&!buyer&&!buyerLogout&&!buyerGuest&&!name&&!guest&&!logout&&document.visibilityState==='hidden'&&location.href===expected){
     for(const type of ['mouseover','mouseenter']){
       target.dispatchEvent(new MouseEvent(type,{view:window,bubbles:type==='mouseover',composed:true,cancelable:true}));
     }
   }
 }


 if(name||member||logout||buyer||buyerLogout){
   if(guest||buyerGuest)return answer('unknown','conflict');
   return answer('signed',name?'profile':buyerLogout?'buyer_logout':buyer?'buyer_profile':member?'member':'logout');
 }
 if(guest||buyerGuest)return answer('guest','login');
 if(diagnosis)return detail?{status:'unknown',reason:diagnosis,signals}:answer('unknown',diagnosis);
 return answer('unknown',roots.length?'no_signal':'no_header');
}
function allowedStatusPage(code,raw){
 try{
   const u=new URL(raw);
   if(!stores[code].slice(1).includes(u.hostname)||u.protocol!=='https:'||u.port||u.username||u.password)return false;
   const paths={'www.taobao.com':/^\/(index\.html?)?$/,'www.tmall.com':/^\/(index\.html?)?$/,'www.1688.com':/^\/(index\.html?)?$/,'www.jd.com':/^\/(index\.html?)?$/,'www.misumi.com.cn':/^\/(?:vona2\/(?:result\/?|detail\/[\w-]+\/?))?$/,'www.jlcfa.com':/^\/(?:(?:serial|item)\/\d+\.html|search)?$/,'s.taobao.com':/^\/search$/,'item.taobao.com':/^\/item\.htm$/,'detail.tmall.com':/^\/item\.htm$/,'s.1688.com':/^\/selloffer\/offer_search\.htm$/,'detail.1688.com':/^\/offer\/\d+\.html$/,'item.jd.com':/^\/\d+\.html$/,'search.jd.com':/^\/Search$/};
   return !!paths[u.hostname]?.test(u.pathname);
 }catch{return false}
}
const unclear=reason=>({status:'unknown',reason});
async function inspectTab(tab,code,expand=false){
 if(!tab||tab.incognito||tab.discarded||!allowedStatusPage(code,tab.url))return unclear('redirect');
 try{
  const result=await Promise.race([chrome.scripting.executeScript({target:{tabId:tab.id},func:inspectLogin,args:[code,tab.url,true,expand]}),wait(2300).then(()=>null)]);
  return result===null?unclear('timeout'):result[0]?.result||unclear('loading');
 }catch{return unclear('blocked')}
}
function isHome(code,raw){
 return allowedStatusPage(code,raw)&&/^\/(?:index\.html?)?$/.test(new URL(raw).pathname);
}
async function checkHome(code){
 let created,adopted=false,result=unclear('timeout');
 const activated=info=>{if(info.tabId===created?.id)adopted=true};
 chrome.tabs.onActivated.addListener(activated);
 try{
   created=await chrome.tabs.create({url:stores[code][0],active:false});
   const start=Date.now();let prev='',stable=0,openedMenu=false;
   while(Date.now()-start<12000){
    await wait(650);
    const t=await chrome.tabs.get(created.id).catch(()=>null);
    if(!t){result=unclear('closed');break}
    if(t.active||t.pinned||adopted)adopted=true;
    if(!isHome(code,t.url)){
      if(t.status==='complete'&&Date.now()-start>2400){result=unclear('redirect');break}
      result=unclear('loading');prev='';continue;
    }
    if(t.status!=='complete'&&Date.now()-start<1800)continue;
    const expand=code==='1688'&&!adopted&&!openedMenu&&Date.now()-start>2300;
    const found=await inspectTab(t,code,expand);
    if(expand&&found.reason==='buyer_avatar')openedMenu=true;
    if(found.status==='verify'){result=found;break}
    if(found.status===prev)stable++;else stable=1;
    prev=found.status;
    if(found.status==='unknown'){result=found;continue}
    result=unclear('loading');
    if(stable>=2&&Date.now()-start>=(prev==='guest'?5000:1800)){result=found;break}
   }
 }finally{
   if(created&&!adopted&&result.status!=='verify'){
    const t=await chrome.tabs.get(created.id).catch(()=>null);
    if(t&&!t.active&&!t.pinned&&!adopted&&!t.pendingUrl&&isHome(code,t.url))await chrome.tabs.remove(t.id).catch(()=>{});
   }
   chrome.tabs.onActivated.removeListener(activated);
 }
 return result;
}
async function testSite(code,mode){
 const entry=stores[code];
 const save=(result,source)=>{recent[code]={...result,time:Date.now(),source}};
 if(chrome.permissions&&!await chrome.permissions.contains({origins:[entry[0]+'*']}))return save(unclear('permission'),'unavailable');
 const tabs=await chrome.tabs.query({url:entry.slice(1).map(h=>'https://'+h+'/*')});
 const existing=tabs.filter(t=>!t.incognito&&!t.discarded&&allowedStatusPage(code,t.url))
   .sort((a,b)=>Number(b.active)-Number(a.active)||Number(isHome(code,b.url))-Number(isHome(code,a.url))||(b.lastAccessed||0)-(a.lastAccessed||0));
 let found=unclear('no_tab');
 if(existing.length){
   const hits=await Promise.all(existing.slice(0,3).map(t=>inspectTab(t,code)));
   const facts=hits.filter(r=>r.status!=='unknown');
   if(facts.some(r=>r.status==='verify'))return save({status:'verify',reason:'challenge'},'tab');
   found=facts[0]||hits[0];
   if(facts.some(r=>r.status!==found.status))found=unclear('conflict');
 }
 if(mode==='existing')return save(found,'tab');
 if(mode==='auto'&&found.status!=='unknown')return save(found,'tab');
 const home=await checkHome(code);
 if(home.status==='unknown'&&['no_signal','no_header','buyer_avatar','buyer_component','buyer_missing','buyer_bar'].includes(home.reason)&&found.status==='signed')return save(found,'tab');
 save(home,'home');
}
async function scanSites(mode,only){
 if(scanning)return;
 // Filter before querying tabs or injecting scripts. A known result stays
 // available as the last observation until the user requests another check.
 const queue=(only?[only]:siteOrder).filter(code=>{
   if(mode!=='auto')return true;
   const last=recent[code];
   return !last||last.status==='unknown'&&(last.source!=='home'||Date.now()-last.time>=15000);
 });
 if(!queue.length)return;
 scanning=true;
 async function next(){
   while(queue.length){
     const code=queue.shift();checking.add(code);
     try{await testSite(code,mode)}catch{recent[code]={...unclear('blocked'),time:Date.now(),source:'unavailable'}}
     finally{checking.delete(code)}
   }
 }
 try{await Promise.all([next(),next()])}finally{scanning=false}
}
function statusSnapshot(){
 return {recent,scanning,checking:[...checking],online:connected};
}
function loginStatus(input){
 if(input.site!==undefined&&input.site!=='all'&&!siteOrder.includes(input.site))return {status:'invalid'};
 if(input.site){
   if(scanning)return {status:'busy',...statusSnapshot()};
   void scanSites(input.existing_only===true?'existing':'fresh',input.site==='all'?null:input.site);
 }
 return {status:'ok',...statusSnapshot()};
}
chrome.runtime.onMessage.addListener((msg,sender,send)=>{
 if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL('popup.html'))return;
 if(msg?.type==='state'||msg?.type==='scan'||msg?.type==='reconnect'){
  if(msg.type==='reconnect'){retry=0;connect()}
  if(msg.type==='scan'&&(msg.site===undefined||siteOrder.includes(msg.site))){
    if(msg.fresh===true)void scanSites('fresh',msg.site);
    else if(msg.auto===true)void scanSites('auto',msg.site);
  }
  send(statusSnapshot());
 }
});
