// This function runs in the extension's isolated world. Read only catalog fields.
function readCatalog(job) {
  const url = new URL(location.href);
  const search = job.type === 'search';
  if (url.protocol !== 'https:' || (search ?
    url.hostname !== 's.taobao.com' || url.pathname !== '/search' || url.searchParams.get('q') !== job.query :
    !['item.taobao.com','detail.tmall.com'].includes(url.hostname) || url.pathname !== '/item.htm' || url.searchParams.get('id') !== job.id)) return {status:'changed'};
  if (!document.body) return {status:'loading'};
  const all=(q,p=document)=>Array.from(p.querySelectorAll(q));
  const text=e=>(e?.innerText || '').trim();
  const seen=e=>e.getClientRects().length>0 && getComputedStyle(e).visibility!=='hidden';
  const get=(q,p=document)=>all(q,p).find(seen);
  const clean=t=>t.replace(/\s+/g,' ').trim();
  const limit=(v,n=120)=>clean(v||'').slice(0,n);
  const onlyDigits=x=>/^\d{1,24}$/.test(x||'');
  const body=text(document.body);
  if(get('iframe[src*="punish"],iframe[src*="captcha"],#nc_1_n1z')||/请拖动下方滑块|请完成安全验证|点击框体重试|操作过于频繁/.test(body))return {status:'verification'};
  if(get('iframe[src*="login.taobao.com"],iframe[src*="login.tmall.com"]')||/扫码登录淘宝|请登录后继续/.test(body))return {status:'login'};
  const picture=e=>{
    if(!e)return '';
    for(const v of [e.currentSrc,e.getAttribute('src'),e.getAttribute('data-src'),e.getAttribute('data-ks-lazyload')]){
      if(!v)continue;
      try{
        const x=new URL(v,url);
        if(x.protocol==='https:'&&/^(?:img|gw|pic|gd|g|assets)\d*\.alicdn\.com$/.test(x.hostname)&&!x.port&& /^\/(?:imgextra|bao|i\d|tfs|img|tps)\//.test(x.pathname)&&x.pathname.length<512)return x.origin+x.pathname;
      }catch{}
    }
    return '';
  };
  const price=t=>{const m=t?.match(/[¥￥]\s*([0-9][0-9,]*(?:\s*\.\s*[0-9]{1,2})?)/);return m?m[1].replace(/\s|,/g,''):null};
  const link=(host,id,sku)=>'https://'+host+'/item.htm?id='+id+(onlyDigits(sku)?'&skuId='+sku:'');
  if(search){
    const rows=new Map();
    for(const a of all('a[id^="item_id_"],a[href*="item.htm"]')){
      if(!seen(a))continue;
      let target;
      try{target=new URL(a.href)}catch{continue}
      const direct=['item.taobao.com','detail.tmall.com'].includes(target.hostname)&&target.pathname==='/item.htm';
      const promoted=['click.simba.taobao.com','mclick.simba.taobao.com'].includes(target.hostname)&&target.pathname==='/cc_im';
      if(!direct&&!promoted)continue;
      const id=target.searchParams.get('id')||a.id.replace(/^item_id_/,'');
      if(!onlyDigits(id)||rows.has(id))continue;
      const t=text(a);
      const lines=t.split(/\n+/).map(clean).filter(Boolean);
      const title=limit(text(get('[class*="title" i]',a))||a.querySelector('img')?.alt||lines.find(l=>l.length>8&&!l.includes('¥')&&!l.startsWith('“'))||'');
      if(!title) continue;
      const shop=limit(text(get('[class*="shopName" i],[class*="shop-name" i],[class*="shopInfo" i] a',a))||lines.at(-1)?.match(/^.{1,36}(?:店|公司|铝业|五金|材料|工业)$/)?.[0]||'',60);
      const box=text(get('[class*="priceWrapper" i],[class*="priceContainer" i],[class*="priceBox" i]',a));
      const value=price(box)||price(t.match(/(?:^|\n)\s*[¥￥]\s*\d[\d,]*(?:\s*\.\s*\d{1,2})?/)?.[0])||price(t);
      const sku=target.searchParams.get('skuId');
      rows.set(id,{id,title,shop,price_cny:value,paid:t.match(/[\d.]+万?\+?人付款/)?.[0]||'',promoted,
        url:link(direct?target.hostname:'item.taobao.com',id,sku),link_from:direct?'listing':'item_id'});
      if(rows.size>=job.limit)break;
    }
    if(rows.size)return {status:'ok',query:job.query,items:[...rows.values()],price_basis:'搜索卡片展示价，具体规格和计价单位待详情确认'};
    if(/亲，请登录/.test(body))return {status:'login'};
    return {status:/没有找到相关|未找到相关商品/.test(body)?'empty':'loading'};
  }
  const sku=url.searchParams.get('skuId');
  if(job.sku&&job.sku!==sku)return {status:'sku_changed'};
  const title=limit(document.title.replace(/\s*[-_]\s*(淘宝网|天猫|tmall\.com).*$/i,''));
  if(!title||/验证码|验证拦截|访问受限/.test(title))return {status:/验证|受限/.test(title)?'verification':'loading'};
  const lines=body.split(/\n+/).map(clean).filter(Boolean);
  const paramAt=lines.lastIndexOf('参数信息');
  let parameters=[];
  if(paramAt!==-1){
    const stop=lines.indexOf('图文详情',paramAt+1);
    if(stop>paramAt&&stop-paramAt<=120)parameters=lines.slice(paramAt+1,stop).filter(x=>x.length<=160&&!/用户评价|客服|购物车|发货至|已售|付款|收货/.test(x));
  }
  if(!parameters.length)parameters=all('[class*="paramItem" i],[class*="attrItem" i],[class*="attributeItem" i]').filter(seen).map(el=>limit(text(el))).filter(Boolean).slice(0,40);
  const pricing=lines.slice(Math.max(0,lines.findLastIndex(x=>/^已售/.test(x))),lines.length).slice(0,25).join('\n');
  const box=text(get('[class*="priceWrap" i],[class*="priceContainer" i],[class*="priceBox" i]'));
  const current=price(box)||price(pricing.match(/(?:平台加补后|券后|补贴后|优惠后|活动价|到手价|价格)\s*[¥￥]\s*[\d,.]+/)?.[0])||price(pricing);
  const opts=[],labels=new Set();
  for(const e of all('[data-vid],[class*="skuItem" i],[class*="valueItem" i],[class*="skuValue" i],[class*="sku-item" i]')){
    const name=limit(text(e).split('\n').filter(x=>!/^店长主推|近期热销|^¥|^￥/.test(x)).join(' '),100);
    if(!name||labels.has(name)||!seen(e)||text(e).length>110||/客服|购物车|立即购买|收货地址|发货至|手机号/.test(name))continue;
    const selected=e.getAttribute('aria-checked')==='true'||e.getAttribute('aria-selected')==='true'||/(^|[\s_-])(selected|active|isSelected|skuItemSelected)(?:[\s_-]|$)/i.test(e.className);
    labels.add(name);opts.push({name,selected,image:picture(e.querySelector('img'))||undefined});
    if(opts.length>=100)break;
  }
  const specStart=lines.findIndex(x=>['商品规格','颜色分类','规格选择','颜色分类：'].includes(x));
  if(!opts.length&&specStart>=0){
    for(const name of lines.slice(specStart+1,specStart+81)){
      if(/数量|购物车|购买|领券|配送|发货|收货|客服|运费/.test(name))break;
      if(name.length<85&&!/主推|热销|^¥|^￥/.test(name))opts.push({name,selected:false});
    }
  }
  const images=(q,n)=>[...new Set(all(q).map(picture).filter(Boolean))].slice(0,n);
  const product_images=images('[class*="mainPic" i] img,[class*="mainImage" i] img,[class*="gallery" i] img,[class*="picWrap" i] img,[class*="picGallery" i] img',8);
  const detail_images=images('#description img,#J_DivItemDesc img,[class*="descContent" i] img,[class*="detailDesc" i] img,[class*="descV8" i] img,[id*="desc" i] img',30);
  if(!opts.length&&!parameters.length&&!current)return {status:/亲，请登录/.test(body)?'login':'loading'};
  return {status:'ok',title,url:link(url.hostname,job.id,sku),sku:onlyDigits(sku)?sku:null,price_cny:current,price_before_cny:price(pricing.match(/优惠前\s*[¥￥]\s*[\d,.]+/)?.[0]),parameters,options:opts,product_images,detail_images,
    note:'按页面顺序保留参数原文。选中状态、规格关联和图中尺寸需核对，价格不含运费。'};
}
