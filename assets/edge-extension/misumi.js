// Executed only on the Chinese catalogue's result and detail pages.
function readMisumi(job,expected){
  if(location.href!==expected||location.origin!=='https://www.misumi.com.cn'||!document.body)return {status:'loading'};
  const all=(s,e=document)=>Array.from(e.querySelectorAll(s));
  const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const txt=e=>(e?.innerText||'').trim();
  const trim=(s,n=160)=>s.replace(/\s+/g,' ').trim().slice(0,n);
  const first=(s,e)=>all(s,e).find(x=>visible(x)&&txt(x));
  const lines=s=>s.split(/[\n\r]+/).map(x=>trim(x,230)).filter(Boolean);
  const valid=s=>s&&!/用户名|注册|地址|收货|购物车|客服|订单编号|已购|我的收藏|账号|密码|手机号|请登录|电话号码|电子邮箱|@/.test(s);
  const body=txt(document.body);
  if(/访问受限|请完成验证|安全验证|请拖动滑块|验证您的身份|异常访问|405 Not Allowed|无法访问该页面|访问过于频繁/i.test(document.title+' '+body.slice(0,1300))||all('iframe[src*="captcha"],#nc_1_n1z').some(visible))return {status:'verification'};
  if(/用户登录|会员登录|登录后继续|请先登录/.test(document.title)||/请先登录后继续|登录后才可浏览/.test(body))return {status:'login'};
  const parseLink=s=>{
    try{
      const u=new URL(s,location.href),match=u.pathname.match(/^\/vona2\/detail\/([a-zA-Z0-9_-]{4,40})\/?$/);
      if(u.origin!==location.origin||u.username||u.password||!match)return;
      const out=new URL(u.origin+'/vona2/detail/'+match[1]+'/'),model=u.searchParams.get('HissuCode')||u.searchParams.get('hissuCode')||'';
      if(model){
        if(!/^[\p{L}0-9_.+()×/ ,*#-]{1,180}$/u.test(model))return;
        out.searchParams.set('HissuCode',model);
      }
      return {id:match[1],url:out.href,model};
    }catch{}
  };
  const price=r=>{
    const primary=all('[class*="price" i],[data-testid*="price" i],[class*="unitPrice" i]',r).filter(visible).map(txt).filter(x=>x.length<240&&valid(x)&&!/运费|满减|优惠券/.test(x));
    const candidates=[...primary,...lines(txt(r)).filter(x=>valid(x)&&/标准价|单价|含税|未税|不含税|[¥￥]|元[/／]|起订|价格需登录/.test(x))];
    const fields=[...new Set(candidates.map(x=>trim(x)).filter(x=>/含税|未税|单价|标准价|[¥￥]|元|询价|公开价格|登录后查看/.test(x)))].slice(0,5);
    const price_text=fields.join(' | ').slice(0,340);
    const values=[...new Set([...price_text.matchAll(/(?:[¥￥]|(?:含税价|未税价|单价|标准价)\s*[：:])\s*(\d[\d,]*(?:\.\d+)?)/g)].map(x=>x[1].replace(/,/g,'')))];
    return {price_text,price_cny:values.length===1&&!/[~～至]|起$|起售|起订/.test(price_text)?values[0]:null};
  };
  const terms=r=>lines(txt(r)).filter(x=>valid(x)&&/发货日|交货期|出货日|起订|最小订购|最小包装|包装数量|发货天数|数量折扣/.test(x)).slice(0,6);
  const heading='[class*="productName" i],[class*="seriesName" i],[class*="product-name" i],[class*="productTitle" i],[class*="series-title" i],h1,h2,h3';
  if(job.type==='market_search'){
    const result=new Map(),direct=parseLink(location.href);
    if(direct&&direct.model===job.query){
      const title=trim(txt(first('h1'))||document.title);
      if(!title||!valid(title))return {status:'loading'};
      return {status:'ok',query:job.query,items:[{...direct,title,price_cny:null,price_text:'',terms:[],shop:'米思米中国'}],price_basis:'精确型号跳转，请读取详情核价'};
    }
    for(const a of all('a[href*="/vona2/detail/"]')){
      if(!visible(a)||a.closest('footer,header,nav,[class*="recommend" i],[class*="history" i],[class*="ranking" i]'))continue;
      const link=parseLink(a.href);if(!link)continue;
      let r=a;
      for(let i=0;i<7;i++){
        const p=r.parentElement;
        if(!p||p.matches('main,body,html')||txt(p).length>2200)break;
        if(all('a[href*="/vona2/detail/"]',p).some(b=>parseLink(b.href)?.id!==link.id))break;
        r=p;
        if(r.matches('li,tr,article,[data-series-code]')&&txt(r).length>10)break;
      }
      const label=txt(first(heading,r))||txt(a)||r.querySelector('img[alt]')?.alt||a.title||'';
      const title=trim(label.split('\n')[0]);
      if(!valid(title)||title.length<2||/^(查看详情|更多|详细|详情|CAD下载|查看全部)$/.test(title))continue;
      const row={...link,title,...price(r),terms:terms(r),shop:'米思米中国'};
      const prev=result.get(link.url);
      if(!prev||(!prev.price_text&&row.price_text)||prev.title.length<row.title.length)result.set(link.url,row);
      if(result.size>=job.limit)break;
    }
    if(result.size)return {status:'ok',query:job.query,items:[...result.values()],price_basis:'搜索页可能显示系列起价。核对 HissuCode、税费、订购单位和数量。'};
    if(/找不到符合|没有找到相关|未找到符合|未检索到相关|无符合条件的商品|没有符合条件|未找到相关|搜索结果为0/.test(body))return {status:'empty'};
    return {status:'loading'};
  }
  const link=parseLink(location.href);if(!link)return {status:'changed'};
  const wanted=new URL(job.url).searchParams.get('HissuCode');
  if(wanted&&wanted!==link.model)return {status:'sku_changed'};
  const main=first('main,[role="main"],#main,.main')||document.body;
  const title=trim(txt(first('h1',main))||txt(first(heading,main))||document.title);
  if(!valid(title)||title.length<2)return {status:'loading'};
  const skip='nav,footer,header,[class*="recommend" i],[class*="ranking" i],[class*="history" i],[class*="relatedProduct" i]';
  const core=all('[class*="partNumber" i],[class*="part-number" i],[class*="hissu" i],[class*="modelNumber" i],[class*="model-number" i]',main).filter(e=>visible(e)&&!e.closest(skip));
  const codes=core.flatMap(e=>lines(txt(e))).filter(s=>/^[a-zA-Z0-9][a-zA-Z0-9_.()+#*/-]{2,149}$/.test(s));
  const requested=link.model;
  const model=requested?(codes.includes(requested)||lines(txt(main)).some(x=>x===requested||x.replace(/^.*?型号\s*[：:]\s*/,'').split(/复制|重新选型|更改型号/)[0].trim()===requested)?requested:''):(new Set(codes).size===1?codes[0]:'');
  const blocks=all('table tr,dl,[class*="specItem" i],[class*="specRow" i],[class*="specification" i] li,[class*="parameter" i] li,[class*="attribute" i] li',main).filter(e=>visible(e)&&!e.closest(skip));
  const attributes=blocks.map(e=>trim(txt(e),220)).filter(x=>valid(x)&&x.length>=3&&!/报价|购买|收藏|订购|下载CAD/.test(x));
  const detailLines=lines(txt(main)).filter(x=>valid(x)&&x.length<=180&&/材质|表面处理|型材规格|槽宽|截面尺寸|截面积|壁厚|长度范围|外径|内径|孔径|精度等级|工作温度|额定电压|适用范围|^品牌[：:]|^规格[：:]/.test(x));
  const parameters=[...new Set([...detailLines,...attributes])].slice(0,65);
  const offers=all('[class*="price" i],[class*="quoteArea" i],[class*="OrderInfo" i]',main).filter(e=>visible(e)&&!e.closest(skip)&&txt(e).length<850&&/[¥￥]|单价|含税|未税|元[/／]/.test(txt(e)));
  const money=offers.length?price(offers[0].parentElement||offers[0]):{price_cny:null,price_text:''};
  if(!model||requested&&model!==requested)money.price_cny=null;
  const product_images=all('[class*="productImage" i] img,[class*="mainImage" i] img,[class*="gallery" i] img',main).map(e=>{
    try{const u=new URL(e.currentSrc||e.src);if(u.protocol==='https:'&&!u.port&&/^(?:[a-z0-9-]+\.)*misumi\.com\.cn$/.test(u.hostname)&&u.pathname.length<450)return u.origin+u.pathname}catch{}
  }).filter(Boolean).slice(0,6);
  if(!parameters.length&&!model&&!money.price_text&&!product_images.length)return {status:'loading'};
  return {status:'ok',title,url:link.url,requested_model:requested,model,parameters,terms:terms(main),...money,product_images,options:[],detail_images:[],note:'HissuCode 为请求型号，model 为页面识别结果。系列、配套品与选定规格须分开核对。'};
}
