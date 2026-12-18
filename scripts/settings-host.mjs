import {current,save} from './priority.mjs';
import {readFileSync} from 'node:fs';
import version from './version.cjs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
try{
  const req=JSON.parse(readFileSync(0,'utf8'));
  if(!['load','save'].includes(req?.action))throw Error('不支持的操作。');
  if(req.action==='save'){
    if(typeof req.revision!=='string'||!req.config||Object.keys(req.config).length>300)throw Error('请检查品类和版本。');
    save(req.config,req.revision);
  }
  const data=current();
  const versions={skill:version.skillVersion(root),mcp:await version.probe(join(root,'scripts','server.mjs')).catch(()=>null)};
  process.stdout.write(JSON.stringify({ok:true,...data,versions}));
}catch(e){
  process.stdout.write(JSON.stringify({ok:false,error:/^[\u4e00-\u9fff]/.test(e.message)?e.message:'无法读写配置，请运行 Check.cmd。'}));
}
