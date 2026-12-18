import {writeFileSync} from 'node:fs';
const [raw,prefix]=process.argv.slice(2);
try{
 const u=new URL(raw);
 const ok=/^(?:(?:img|gw|pic|gd|g|assets|cbu)\d*\.alicdn\.com|img\d+\.360buyimg\.com|(?:static|assets)\.jlcfa\.com)$/;
 if(!prefix||!ok.test(u.hostname)||u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||u.pathname.length>512)throw Error('invalid image URL');
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000),credentials:'omit'});
 const type=r.headers.get('content-type')?.split(';')[0];
 if(!r.ok||!['image/jpeg','image/png','image/webp','image/avif'].includes(type))throw Error('image unavailable');
 const chunks=[];let n=0;
 for await(const chunk of r.body){n+=chunk.length;if(n>8*1024*1024)throw Error('image too large');chunks.push(chunk)}
 const b=Buffer.concat(chunks),hex=b.subarray(0,12).toString('hex');
 const ext=hex.startsWith('ffd8ff')?'jpg':hex.startsWith('89504e470d0a1a0a')?'png':/^52494646.{8}57454250/.test(hex)?'webp':/^.{8}66747970617669(?:66|73)/.test(hex)?'avif':null;
 if(!ext)throw Error('unknown format');
 writeFileSync(prefix+'.'+ext,b,{flag:'wx'});console.log(prefix+'.'+ext);
}catch(e){console.error(e.message);process.exitCode=1}

