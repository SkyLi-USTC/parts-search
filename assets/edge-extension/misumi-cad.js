// Restricted to model-confirmed, public Chinese MISUMI product pages.
async function requestMisumiCad(expected,model,format,version){
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const many=(s,r=document)=>Array.from(r.querySelectorAll(s)).filter(visible);
  const text=e=>(e?.innerText||'').trim();
  const compact=e=>text(e).replace(/\s+/g,'');
  const usable=e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&!(e.type==='submit'&&e.form)&&!e.closest('header,footer,nav,[class*="recommend" i],[class*="history" i]');
  const url=new URL(expected);
  const unchanged=()=>location.href===expected&&url.origin==='https://www.misumi.com.cn'&&/^\/vona2\/detail\/[A-Za-z0-9_-]{4,40}\/?$/.test(url.pathname)&&
    (url.searchParams.get('HissuCode')||url.searchParams.get('hissuCode'))===model;
  const fmt=String(format).toUpperCase(),wanted=String(version||'').toUpperCase();
  const state=(status,extra={})=>({status,model,format:fmt,...extra});
  if(!unchanged()||!model)return state('sku_changed');
  if(!['STEP','STP','IGES','IGS','DXF','DWG','SLDPRT','SOLIDWORKS'].includes(fmt)||wanted&&(!['STEP','STP'].includes(fmt)||!['AP203','AP214','AP242'].includes(wanted)))return state('invalid');
  const hasModel=s=>s.split(/[\r\n\t]+/).some(line=>{
    const code=line.replace(/^.*?型号\s*[：:]\s*/,'').split(/复制|重新选型|更改型号/)[0].trim();
    return code===model;
  });
  const modelOK=()=>unchanged()&&hasModel(text(document.body))&&!/型号未确定|型号未选定|请先确定型号|型号有误|选型尚未完成/.test(text(document.body));
  const guard=()=>{
    if(!unchanged())return state('sku_changed');
    if(/安全验证|验证码验证|请拖动滑块|访问受限|请完成验证/.test(text(document.body)))return state('verification');
    if(many('input[type="password"],iframe[src*="login" i]').length||/请先登录|需要登录后|登录后才能下载|请登录后下载/.test(text(document.body)))return state('login');
    if(!modelOK())return state('sku_changed');
    return null;
  };
  const issue=guard();if(issue)return issue;
  const buttons='button,[role="button"],a,span,div';
  const exact=(r,pattern)=>many(buttons,r).filter(e=>usable(e)&&pattern.test(compact(e))&&
    !Array.from(e.children).some(c=>visible(c)&&pattern.test(compact(c)))&&
    !e.closest('a[href^="http"],a[href^="//"],a[href^="/"],a[download]'));
  function panel(){
    for(const go of exact(document,/^数据生成$/)){
      let p=go.parentElement;
      for(let j=0;p&&j<9;j++,p=p.parentElement){
        const t=compact(p);
        if(t.length>1700)break;
        if(t.includes('文件格式')&&t.includes('数据生成')&&!/加入购物车|立即购买/.test(t))return p;
      }
    }
    return many('[role="dialog"],[class*="cadDownload" i],[class*="cad-download" i],[class*="popover" i]').find(e=>/文件格式/.test(text(e))&&/数据生成/.test(text(e))&&text(e).length<1700);
  }
  if(!panel()){
    const targets=exact(document,/^CAD下载([（(]含2D\/3D[）)])?$/i);
    const strong=targets.filter(x=>compact(x).includes('2D/3D'));
    const choices=strong.length?strong:targets;
    if(choices.length!==1)return state(choices.length?'manual_required':'unavailable');
    choices[0].click();
  }
  let p;
  for(let i=0;i<15;i++){
    await wait(270);
    const err=guard();if(err)return err;
    if((p=panel()))break;
  }
  if(!p)return state('check_tab');
  const restricted=e=>/付费|扣除|积分|同意|许可协议|授权协议|提交订单|加入购物车|立即购买|客户端安装|保存为默认|设为默认/.test(text(e));
  if(restricted(p))return state('manual_required');
  const norm=s=>String(s||'').toUpperCase().replace(/[\s_]/g,'').replace(/^[23]D[:：-]?/,'');
  const fits=s=>{
    const n=norm(s);
    if(fmt==='STEP'||fmt==='STP')return /^(?:STEP|STP|STEP\/STP)(?:[-(（]?(?:AP203|AP214|AP242|\.?STP|\.?STEP)[)）]?)?$/.test(n)&&(!wanted||!n.includes('AP')||n.includes(wanted));
    if(fmt==='IGS'||fmt==='IGES')return /^(IGS|IGES)$/.test(n);
    if(fmt==='SLDPRT'||fmt==='SOLIDWORKS')return /^(SOLIDWORKS|SLDPRT)$/.test(n);
    return n===fmt;
  };
  function controls(root){
    const official=many('select,[role="combobox"],[aria-haspopup="listbox"],[class*="select-selector" i],[class*="select__control" i]',root);
    if(official.length)return official.filter(x=>!official.some(y=>y!==x&&y.contains(x)));
    return many('button,div,span,input',root).filter(e=>/^(DXF|DWG|STEP|STP|IGES|IGS|SOLIDWORKS|请选择|AP203|AP214|AP242)$/.test(norm(text(e)||e.value))&&!e.children.length);
  }
  function value(e){
    if(e.tagName==='SELECT')return e.selectedOptions[0]?.textContent?.trim()||'';
    return text(e)||e.value||e.getAttribute('title')||'';
  }
  const summary=labels=>[...new Set(labels.map(norm).filter(x=>/^(?:STEP|STP|IGES|IGS|DXF|DWG|SOLIDWORKS|SLDPRT|AP20|AP21|AP24)[A-Z0-9.()/-]{0,20}$/.test(x)))].slice(0,24);
  async function choose(index,matches){
    let ctrl=controls(p)[index];if(!ctrl||!usable(ctrl))return false;
    if(matches(value(ctrl)))return true;
    if(ctrl.tagName==='SELECT'){
      const opts=Array.from(ctrl.options).filter(o=>!o.disabled),found=opts.filter(o=>matches(o.textContent));
      if(found.length!==1)return summary(opts.map(o=>o.textContent));
      ctrl.value=found[0].value;
      for(const ev of ['input','change'])ctrl.dispatchEvent(new Event(ev,{bubbles:true}));
    }else{
      const selector='[role="option"],[class*="select-item-option" i],[class*="select-option" i],[class*="optionItem" i],[role="listbox"] li,li';
      const old=new Set(many(selector));
      ctrl.click();await wait(380);
      if(guard()||restricted(p))return false;
      let opts=many(selector).filter(e=>usable(e)&&!e.closest('a[href]')&&(!old.has(e)||p.contains(e))&&compact(e).length<42);
      opts=opts.filter(x=>!opts.some(y=>x!==y&&x.contains(y)&&compact(x)===compact(y)));
      const found=opts.filter(o=>matches(text(o)));
      if(found.length!==1)return summary(opts.map(text));
      found[0].click();
    }
    await wait(520);p=panel()||p;
    ctrl=controls(p)[index];return !!ctrl&&matches(value(ctrl));
  }
  const picked=await choose(0,fits);
  if(picked!==true)return guard()||state('choose_format',{formats:picked||[]});
  if(wanted&&!norm(value(controls(p)[0])).includes(wanted)){
    const ver=await choose(1,x=>norm(x)===wanted);
    if(ver!==true)return guard()||state('choose_version',{versions:ver||[]});
  }
  const err=guard();if(err)return err;
  const cs=controls(p),generate=exact(p,/^数据生成$/);
  if(!cs.length||!fits(value(cs[0]))||generate.length!==1||restricted(p))return state('manual_required');
  if(cs.slice(1).some(c=>!value(c)||/请选择/.test(value(c))))return state('choose_version');
  if(wanted&&!cs.some(e=>norm(value(e)).includes(wanted)))return state('choose_version');
  if(!modelOK())return state('sku_changed');
  generate[0].click();
  await wait(900);
  return guard()||state('requested',{version:wanted||undefined,message:'已请求米思米生成 CAD。请核对实际文件、型号和尺寸。'});
}
