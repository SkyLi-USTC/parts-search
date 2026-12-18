// Shared by the CLI and the extension. Preserve only identifiers, never tracking data.
globalThis.partsRoute = function(site, raw) {
  try {
    const u=new URL(raw);
    if(u.protocol!=='https:'||u.username||u.password||u.port||raw.length>4096)return;
    if(site==='misumi'&&u.hostname==='www.misumi.com.cn'){
      const id=/^\/vona2\/detail\/([a-zA-Z0-9_-]{4,40})\/?$/.exec(u.pathname)?.[1];
      if(!id)return;
      const model=u.searchParams.get('HissuCode')||u.searchParams.get('hissuCode')||'';
      if(u.searchParams.getAll('HissuCode').length+u.searchParams.getAll('hissuCode').length>1)return;
      const clean=new URL(u.origin+'/vona2/detail/'+id+'/');
      if(model){
        if(!/^[\p{L}0-9_.+()×/ ,*#-]{1,180}$/u.test(model))return;
        clean.searchParams.set('HissuCode',model);
      }
      return {site,id,url:clean.href};
    }
    const match=site==='jd'&&u.hostname==='item.jd.com'?/^\/(\d{1,24})\.html$/:
      site==='1688'&&u.hostname==='detail.1688.com'?/^\/offer\/(\d{1,24})\.html$/:
      site==='jlcfa'&&u.hostname==='www.jlcfa.com'?/^\/(?:serial|item)\/(\d{1,24})\.html$/:null;
    const id=match?.exec(u.pathname)?.[1];if(!id)return;
    const clean=new URL(u.origin+u.pathname);
    for(const field of site==='jlcfa'?['codeModel','productModel']:site==='1688'?['skuId']:[]){
      const v=u.searchParams.get(field);if(!v)continue;
      if(!(field==='skuId'?/^\d{1,24}$/:/^[\p{L}0-9_.()+*×/ -]{1,160}$/u).test(v))return;
      clean.searchParams.set(field,v);
    }
    return {site,id,url:clean.href};
  }catch{}
};
globalThis.misumiJob=function(item_url,model,format,version=''){
  const item=partsRoute('misumi',item_url);
  if(!item||typeof model!=='string'||model.length<2||new URL(item.url).searchParams.get('HissuCode')!==model)return;
  if(!['STEP','STP','SLDPRT','SOLIDWORKS','DXF','DWG','IGES','IGS'].includes(format))return;
  if(typeof version!=='string'||version&&(!['STEP','STP'].includes(format)||!['AP203','AP214','AP242'].includes(version)))return;
  return {type:'misumi_cad',url:item.url,model,format,version};
};
globalThis.partsSearch=function(site,q){
  if(!['jd','1688','jlcfa','misumi'].includes(site)||typeof q!=='string'||!q.trim()||q.length>120)return;
  const term=encodeURIComponent(q.trim());
  if(site==='misumi')return 'https://www.misumi.com.cn/vona2/result/?Keyword='+term;
  if(site==='jd')return 'https://search.jd.com/Search?keyword='+term+'&enc=utf-8';
  if(site==='jlcfa')return 'https://www.jlcfa.com/search?q='+term;
  // The desktop offer search accepts GBK keywords. Build a small reverse map on demand.
  if(!globalThis.partsGbk){
    const decoder=new TextDecoder('gbk'),table=new Map();
    for(let a=129;a<=254;a++)for(let b=64;b<=254;b++)if(b!==127){
      const ch=decoder.decode(Uint8Array.of(a,b));
      if(ch!=='�'&&!table.has(ch))table.set(ch,('%'+a.toString(16)+'%'+b.toString(16)).toUpperCase());
    }
    globalThis.partsGbk=table;
  }
  let encoded='';
  for(const ch of q.trim()){
    if(ch.codePointAt(0)<128)encoded+=encodeURIComponent(ch);
    else if(partsGbk.has(ch))encoded+=partsGbk.get(ch);
    else return;
  }
  return 'https://s.1688.com/selloffer/offer_search.htm?keywords='+encoded;
};
globalThis.partsMatch=function(raw,job){
  try{
    const u=new URL(raw),want=new URL(job.url);
    if(job.site==='misumi'){
      if(u.origin!==want.origin||u.username||u.password)return false;
      const item=partsRoute('misumi',u.href);
      if(job.type==='market_detail')return !!item&&new URL(item.url).pathname===want.pathname&&(!want.searchParams.has('HissuCode')||new URL(item.url).searchParams.get('HissuCode')===want.searchParams.get('HissuCode'));
      if(item)return new URL(item.url).searchParams.get('HissuCode')===job.query;
      return /^\/vona2\/result\/?$/.test(u.pathname)&&u.searchParams.get('Keyword')===job.query&&['page','Page','PageNumber'].every(k=>['1',null].includes(u.searchParams.get(k)));
    }
    if(u.origin!==want.origin||u.pathname!==want.pathname||u.username||u.password)return false;
    if(job.type==='market_detail')return [...want.searchParams].every(([k,v])=>u.searchParams.get(k)===v);
    const key={jd:'keyword','1688':'keywords',jlcfa:'q'}[job.site];
    if(['page','beginPage','pageNo'].some(k=>!['1',null].includes(u.searchParams.get(k))))return false;
    if(u.searchParams.get(key)===job.query)return true;
    if(job.site!=='1688')return false;
    const rawQuery=u.search.match(/[?&]keywords=([^&]*)/)?.[1];
    return rawQuery?.replace(/\+/g,'%20').replace(/%[0-9a-f]{2}/ig,x=>x.toUpperCase())===want.search.split('=')[1];
  }catch{return false}
};
