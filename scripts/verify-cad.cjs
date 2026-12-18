const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [model,file]=process.argv.slice(2);
try{
 if(!model||!file||!fs.statSync(file).isFile()||fs.statSync(file).size>256*1024**2)throw Error('Expected a CAD file up to 256 MiB');
 const bytes=fs.readFileSync(file),raw=bytes.toString('latin1'),ext=path.extname(file).toLowerCase();
 const valid=({
   '.step':()=>/^\s*ISO-10303-21;/.test(raw)&&/END-ISO-10303-21;/.test(raw.slice(-2000)),
   '.sldprt':()=>bytes.subarray(0,8).toString('hex')==='d0cf11e0a1b11ae1',
   '.dxf':()=>/SECTION/.test(raw.slice(0,500))&&/EOF/.test(raw.slice(-500)),
   '.dwg':()=>/^AC10[0-9]{2}/.test(raw),
   '.iges':()=>/^.{72}S/m.test(raw.slice(0,600))&&/^.{72}T/m.test(raw.slice(-500)),
   '.zip':()=>raw.startsWith('PK\x03\x04')
 })[({'.stp':'.step','.igs':'.iges'})[ext]||ext]?.()||false;
 const modelInName=path.basename(file,ext).toUpperCase()===model.toUpperCase();
 const modelInContent=raw.toUpperCase().includes(model.toUpperCase());
 console.log(JSON.stringify({valid_header:valid,modelInName,modelInContent,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),note:ext==='.zip'?'Archive only. Inspect contained CAD file.':'Basic check only. Verify dimensions before use.'}));
 if(!valid||ext==='.zip'||!modelInName&&!modelInContent)process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1}
