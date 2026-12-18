// Only a product-specific download, never a general click or script command.
async function requestCad(expected,model,format){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const shown=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const find=(s,r=document)=>[...r.querySelectorAll(s)].filter(shown);
 const same=()=>location.href===expected&&location.origin==='https://www.jlcfa.com'&&
   find('article').some(a=>a.innerText.match(/产品型号\s*[：:]?\s*([A-Za-z0-9_.+()×\/-]+)/)?.[1]===model)&&
   !/型号不一致|当前型号不一致|系统检测到您选择的型号/.test(document.body.innerText);
 const login=()=>find('iframe[src^="https://passport.jlc.com/"]').length>0;
 const warning=()=>/安全验证|请完成验证|请拖动滑块/.test(document.body.innerText);
 if(!same())return {status:'sku_changed'};
 if(!['STEP','STP','SLDPRT','DXF','DWG','IGES'].includes(format))return {status:'invalid'};
 const start=Date.now();
 let button;
 while(Date.now()-start<13000){
   if(login())return {status:'login'};
   if(warning())return {status:'verification'};
   button=find('article button[type="button"]').find(e=>e.innerText.trim()==='下载模型'&&!e.disabled);
   if(button)break;
   await wait(400);
 }
 if(!button)return {status:'unavailable',model};
 if(!same())return {status:'sku_changed'};
 const dialog=()=>find('[role="dialog"],[class*="modal-content" i],[class*="dialog-content" i],[class*="dialogContent"],[data-state="open"]').find(e=>/模型|CAD|STEP|STP|格式/i.test(e.innerText));
 if(!dialog())button.click();
 const message='已调用官网模型入口。请核对下载目录，未确认文件落盘。';
 const norm=s=>s.toUpperCase().trim().replace(/^\./,'');
 const allowed=s=>norm(s)===format||(format==='IGES'&&norm(s)==='IGS')||(['STEP','STP'].includes(format)&&/^(STP|STEP|STEP\(\.STP\)|STEP\/STP)$/.test(norm(s)));
 let selected=false;
 const marked=e=>e.matches('[aria-selected="true"],[aria-pressed="true"],[aria-checked="true"],[data-state="checked"],[data-state="active"],[data-selected="true"],.selected,.active')||
  !!e.querySelector('input:checked,[aria-checked="true"],[data-state="checked"],svg use[href*="check"],svg use[href*="selected"]')||
  /(?:^|\s)(?:is-selected|is-active|checked|[\w-]+-selected|[\w-]+-active)(?:\s|$)/i.test(e.className);
 const styles=e=>{const c=getComputedStyle(e);return [c.backgroundColor,c.borderTopColor,c.color,c.fontWeight].join('|')};
 let before='';
 for(let i=0;i<14;i++){
   await wait(320);
   if(login())return {status:'login',model};
   if(warning())return {status:'verification'};
   if(!same())return {status:'sku_changed'};
   const dlg=dialog();
   if(!dlg)continue;
   if(/付费|积分|收费|授权协议|确认支付|提交订单|购买|剩余次数|扣除/.test(dlg.innerText))return {status:'manual_required',model};
   const choices=find('button,[role="radio"],[role="option"],label',dlg);
   const formats=choices.map(e=>norm(e.innerText)).filter(x=>/^(STEP|STP|SLDPRT|DXF|DWG|IGES|IGS|STEP\/STP)$/.test(x));
   const option=choices.find(e=>allowed(e.innerText)&&!e.disabled);
   if(!option)return {status:'choose_format',model,formats};
   const others=choices.filter(e=>formats.includes(norm(e.innerText))&&e!==option);
   if(!selected&&!marked(option)){before=styles(option);option.click();selected=true;continue}
   const distinct=others.length>=2&&others.every(o=>styles(o)!==styles(option))&&new Set(others.map(styles)).size===1;
   const chosen=marked(option)||(selected&&distinct&&!others.some(marked));
   const go=find('button,[role="button"]',dlg).filter(e=>/^(下载|确认下载|确定下载|立即下载|下载模型|下载文件|下载图档|生成并下载|确认|确定)$/.test(e.innerText.trim())&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&e.type!=='reset'&&!(e.type==='submit'&&e.form));
   const related=/下载/.test(dlg.innerText)&&!/(优惠券|联系客服|注册|会员|订阅|插件安装|添加到|邀请)/.test(dlg.innerText);
   if(chosen&&related&&go.length===1&&same()){
     go[0].click();await wait(1000);
     return {status:login()?'login':'requested',model,format,message};
   }
   if(i<5)continue;
   return {status:'choose_format',model,formats,selected:!!chosen,buttons:go.map(e=>e.innerText.trim()),style_changed:before!==styles(option)};
 }
 return {status:'opened',model,format,message};
}
