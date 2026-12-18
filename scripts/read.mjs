import {ask,makeJob} from './client.mjs';
const [cmd='ping',site,value,...flags]=process.argv.slice(2);
const job=makeJob(cmd,{site,query:value,item_url:value,existing_only:cmd==='status'&&value==='--existing'||flags.includes('--existing')});
const result=job?await ask(job):{status:'invalid'};
console.log(JSON.stringify(result,null,2));
if(result.status!=='ok')process.exitCode=1;

