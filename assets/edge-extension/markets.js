// Executed in an isolated world. Only export bounded catalog fields.
function readMarket(job,expected){
  if(location.href!==expected||!document.body)return {status:'loading'};
  const site=job.site,fa=site==='jlcfa',jd=site==='jd';
  const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const pick=(s,r)=>all(s,r).find(visible);
  const txt=e=>(e?.innerText||'').trim();
  const clean=(s,n=160)=>s.replace(/\s+/g,' ').trim().slice(0,n);
  const lines=s=>s.split(/\n+/).map(x=>clean(x,240)).filter(Boolean);
  const safe=s=>s&&!/收货|配送至|地址|登录账号|手机号|客服|购物车|立即购买|订单号|(?:^|\D)1[3-9]\d{9}(?!\d)/.test(s);
  const body=txt(document.body);
  if(/安全验证|京东验证|访问验证|滑动验证|请完成验证|访问受限|操作过于频繁|验证码拦截|请拖动滑块/.test(document.title+' '+body.slice(0,1600))||pick('iframe[src*="captcha"],iframe[src*="punish"],#nc_1_n1z,#baxia-dialog-content'))return {status:'verification'};
  if(/用户登录|登录京东|账号登录|请先登录|请登录后继续|登录后查看商品/.test(document.title+' '+body.slice(0,400))||pick('iframe[src*="login.1688.com"],iframe[src*="passport.jd.com"]'))return {status:'login'};
  const money=s=>s.match(/[¥￥]\s*([\d,]+(?:\s*\.\s*\d{1,8})?)/)?.[1]?.replace(/[\s,]/g,'')||null;
  const priceText=(r)=>txt(pick('.p-price,.price-current,.summary-price .price,.price,.offer-price,[class*="priceText"],[class*="priceWrap"],[class*="price-box"],[class*="priceBox"],[class*="price-detail"],[class*="price-info"],[class*="price--"],[class*="price_"],[class*="Price--"]',r));
  if(job.type==='market_search'){
    const items=[],seen=new Set();
    const selector=fa?'a[href*="/serial/"],a[href*="/item/"]':jd?'a[href*="item.jd.com/"],[data-sku]':'a[href*="detail.1688.com/offer/"],a[href*="1688.com/offer/"],[data-offer-id],[data-offerid],[data-product-id],.offer-list-row-offer,.offer-card-wrapper,[class*="offer-card"],[class*="offerCard"],[class*="search-offer-wrapper"],[id^="offer_"],[id^="offer-"]';
    for(const a of all(selector)){
      if(!visible(a))continue;
      const r=fa?a.closest('li')||a:a.closest('.gl-item,[data-sku],[data-offer-id],.offer-list-row-offer,.offer-card-wrapper,[class*="goodsItem"],[class*="cardWrapper"],[class*="search-offer"],[class*="offer-item"]')||a;
      if(fa&&(/hot-product|recommend|together/.test(a.href)||(!a.href.includes('search-result.list')&&!a.matches('.jlc-expose-item'))))continue;
      let url=a.href||'',id=jd?r.getAttribute('data-sku'):r.getAttribute('data-offer-id');
      if(site==='1688'){
        // Derive only a numeric offer identifier. Do not follow tracking URLs.
        const anchor=a.href?a:r.querySelector('a[href*="/offer/"],a[href*="offerId="],a[href*="offerId%3D"]');
        const direct=anchor?.href||url;
        let parsed;
        try{parsed=new URL(direct)}catch{}
        const official=parsed&&/^(?:[a-z0-9-]+\.)*1688\.com$/i.test(parsed.hostname);
        const extracted=official&&(parsed.pathname.match(/^\/offer\/(\d{5,24})(?:\.html)?\/?$/)?.[1]||parsed.searchParams.get('offerId')||parsed.searchParams.get('offerid'));
        const tag=[a,r].flatMap(e=>[e.dataset.offerId,e.dataset.offerid,e.dataset.productId,e.id?.match(/^offer[_-](\d+)$/)?.[1]]).find(x=>/^\d{5,24}$/.test(x||''));
        id=extracted||tag||id;
        if(/^\d{5,24}$/.test(id||''))url='https://detail.1688.com/offer/'+id+'.html';
        else if(!official)continue;
      }
      if(!url&&/^\d{1,24}$/.test(id||''))url=jd?'https://item.jd.com/'+id+'.html':'https://detail.1688.com/offer/'+id+'.html';
      if(!url||seen.has(r))continue;
      const data=lines(txt(r)),title=clean(txt(pick('.p-name,.offer-title,[class*="title" i],[class*="nameText"]',r))||r.querySelector('img')?.alt||a.title||data.find(x=>x.length>=4&&!/[¥￥]|购物车|找相似|^广告$/.test(x))||'');
      if(!title||!safe(title))continue;
      const shown=priceText(r)||data.find(x=>/[¥￥]/.test(x))||'';
      const opts=fa?r.querySelector('a[href*="productModel="]')?.href:undefined;
      const shop=fa?'嘉立创FA':clean(txt(pick('.p-shop,[class*="shopName"],[class*="shop-name"],[class*="company-name"],[class*="shop--"]',r)),70);
      const extra=data.filter(x=>safe(x)&&/起批|起订|起购|件起|个起|含税|未税|发货|^低价型号|^[A-Za-z]+[-\d]/.test(x)).slice(0,8);
      items.push({title:title.replace(/产品主图$/,''),url,offer_url:opts,price_cny:money(shown)||money(txt(r))||(/^\d+(?:\.\d{1,6})?$/.test(shown)?shown:null),price_text:safe(shown)?clean(shown):'',shop:safe(shop)?shop:'',terms:extra,promoted:data.includes('广告')});
      seen.add(r);if(items.length>=job.limit*3)break;
    }
    if(items.length)return {status:'ok',items,query:job.query,price_basis:'列表展示价。核对型号、税费、计量单位和起订量后再比较。'};
    if(site==='1688'&&/登录后查看|登录后可见|请登录后|登录查看更多商品/.test(body))return {status:'login'};
    return {status:/共\s*0\s*条|未找到相关商品|没有找到相关|抱歉，没有找到/.test(body)?'empty':'loading'};
  }
  const offerHeading=site==='1688'?txt(pick('.offer-title,[class*="offerTitle"],[class*="offer-title"],[class*="title-text"]'))||document.title.replace(/\s*[-_–]\s*(?:阿里巴巴|1688).*$/,''):'';
  const title=clean(offerHeading||txt(pick(fa?'article h1,h1':'.sku-name,.offer-title,h1,[class*="skuName"],[class*="product-title"],[class*="title-text"]'))||document.title.split(/｜参数选型| \| 嘉立创FA/)[0]);
  if(!title||!safe(title))return {status:'loading'};
  let parameters=[],price_text='',model='',price_cny=null,terms=[];
  if(fa){
    const article=txt(pick('article'))||body;
    const bodyPart=article.split(/配套商品|热门商品|相关推荐|商品推荐|加入购物车/)[0];
    const segment=bodyPart.split(/条件筛选|已选参数|产品参数/).slice(1).join('\n').split(/产品型号|嘉立创价|选购数量/)[0];
    parameters=lines(segment).filter(safe).slice(0,60);
    if(!parameters.length&&bodyPart.includes('已选属性'))parameters=lines(bodyPart.split('已选属性')[1].split(/SKU信息|嘉立创价|下载模型/)[0]).filter(safe).slice(0,40);
    if(!parameters.length)parameters=all('.params-item').filter(visible).map(x=>clean(txt(x))).filter(safe).slice(0,35);
    model=bodyPart.match(/产品型号\s*[：:]?\s*([A-Za-z0-9_.+()×\/-]+)/)?.[1]||'';
    const expectedModel=new URL(job.url).searchParams.get('productModel');
    if(expectedModel&&model!==expectedModel)return {status:'loading'};
    price_text=clean((bodyPart.split(/嘉立创价|价格阶梯/)[1]||'').split(/选购数量|加入购物车|立即购买/)[0],420);
    if(!safe(price_text))price_text='';
    if(/未税/.test(price_text)&&/含税/.test(price_text))terms=['价格表包含未税和含税两列，请依表头及数量核对'];
    else price_cny=money(price_text);
    if(expectedModel&&!price_text&&document.readyState!=='complete')return {status:'loading'};
  }else{
    const ps='.parameter2 li,#parameter2 li,#detail .Ptable-item dl,.Ptable-item dl,.attributes-list li,.attributes-list tr,.offer-attr-item,.attribute-item,.obj-attributes tr,[class*="paramItem"],[class*="param-item"],[class*="attributeItem"],[class*="attribute-item"],[class*="attribute-list"] li,[class*="specification"] tr,[class*="parameter"] tr,[class*="attributes"] tr';
    parameters=[...new Set(all(ps).filter(visible).map(x=>clean(txt(x))).filter(safe))].slice(0,70);
    const root=pick('.summary,.mod-detail-price,.module-od-main-price,.od-pc-offer-price,[class*="price-module"],[class*="priceContainer"],[class*="price-area"],[class*="priceArea"]');
    const brief=txt(root);
    price_text=clean((/起批|起订|件以上|个以上|≥/.test(brief)?brief:priceText(root)||priceText(document))||'',420);
    if(!safe(price_text))price_text='';
    price_cny=money(price_text);
    if(!parameters.length){
      const blocks=all('[class*="params" i],[class*="parameter" i],[class*="spec-list" i],[class*="attribute" i],[class*="product-attr" i]').filter(visible);
      parameters=[...new Set(blocks.flatMap(b=>lines(txt(b))).filter(x=>safe(x)&&x.length<140&&/品牌|型号|规格|壁厚|长度|尺寸|重量|适用|材质|颜色|产地|功率|电压|接口|速率|端口|商品编号/.test(x)))].slice(0,50);
    }
    terms=lines(brief).filter(x=>safe(x)&&/起批|起订|起购|件起|个起|以上|≥|[¥￥]|含税|未税/.test(x)).slice(0,18);
  }
  const options=all('#choose-attr-1 .item,[id^="choose-attr"] .item,.sku-item,.sku-value,[class*="skuItem"],[class*="sku-item"],[class*="prop-item"],[class*="valueItem"]').filter(visible).map(e=>({name:clean(txt(e),95),selected:e.matches('.selected,.active,[aria-selected="true"],[aria-checked="true"]')})).filter(x=>safe(x.name)).slice(0,80);
  const images=s=>[...new Set(all(s).map(e=>{
    try{const u=new URL(e.currentSrc||e.dataset.lazyload||e.dataset.src||e.src,location.href);
      const valid=jd?/^img\d+\.360buyimg\.com$/:fa?/^(static|assets)\.jlcfa\.com$/:/^(?:cbu\d*|img|gw|pic|gd)\.alicdn\.com$/;
      if(!u.pathname.includes("common-default")&&u.protocol==='https:'&&valid.test(u.hostname)&&!u.port&&u.pathname.length<512)return u.origin+u.pathname;
    }catch{}
  }).filter(Boolean))].slice(0,20);
  if(!price_text&&!parameters.length&&!options.length&&!model)return {status:'loading'};
  return {status:'ok',title,url:job.url,model,price_cny,price_text,terms,parameters,options,product_images:images('.product-main-img img,#spec-list img,#spec-img,.preview img,[class*="gallery" i] img,[class*="mainPic"] img'),detail_images:images('#J-detail-content img,#description img,.desc-img,.detail-content img,[class*="description" i] img'),note:'仅代表页面可读字段。核对所选型号、价格表、单位和起订量。'};
}
