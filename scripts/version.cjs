// VERSION is the only release input. Read the others independently for verification.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
function readVersion(root){
  const v=fs.readFileSync(path.join(root,'VERSION'),'utf8').trim();
  if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v)||v.split('.').some(n=>+n>65535)||v==='0.0.0')throw Error('无效的发布版本号。');
  return v;
}
function skillVersion(root){
  const yaml=fs.readFileSync(path.join(root,'SKILL.md'),'utf8').split(/^---\s*$/m)[1]||'';
  return yaml.match(/^  version: "(\d+\.\d+\.\d+)"\s*$/m)?.[1]||null;
}
function extensionVersion(root){
  return JSON.parse(fs.readFileSync(path.join(root,'assets','edge-extension','manifest.json'),'utf8')).version;
}
function probe(script){
  return new Promise((resolve,reject)=>{
    const child=cp.spawn(process.execPath,[script],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    let done=false,buffer='';
    const timer=setTimeout(()=>finish(null),6000);
    function finish(result){
      if(done)return;
      done=true;clearTimeout(timer);
      child.stdin.end();
      if(child.exitCode===null)child.kill();
      if(!result)reject(Error('未收到 MCP 初始化响应。'));else resolve(result);
    }
    child.on('error',()=>finish(null));child.on('exit',()=>finish(null));
    child.stdin.on('error',()=>finish(null));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',part=>{
      buffer+=part;
      if(buffer.length>65536)return finish(null);
      if(!buffer.includes('\n'))return;
      try{
        const reply=JSON.parse(buffer.split('\n')[0]);
        const info=reply.result?.serverInfo;
        finish(reply.id===1&&info?.name==='parts-search'?info.version:null);
      }catch{finish(null)}
    });
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'parts-release-check',version:'1'}}})+'\n');
  });
}
module.exports={readVersion,skillVersion,extensionVersion,probe};
if(require.main===module){
  const root=path.resolve(__dirname,'..');
  (async()=>{
    const versions={release:readVersion(root),skill:skillVersion(root),mcp:await probe(path.join(__dirname,'server.mjs')),extension:extensionVersion(root)};
    console.log(JSON.stringify(versions));
    if(new Set(Object.values(versions)).size!==1)process.exitCode=1;
  })().catch(e=>{console.error(e.message);process.exitCode=1});
}
