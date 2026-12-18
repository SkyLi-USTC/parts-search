import {ask,makeJob} from './client.mjs';
const [item_url,model,format='STEP',...opts]=process.argv.slice(2);
const key=opts.indexOf('--version');
const misumi=opts.includes('--misumi');
const job=(key>=0&&(!misumi||!opts[key+1]))?undefined:makeJob(misumi?'misumi_cad':'cad',{item_url,model,format,version:key<0?undefined:opts[key+1],existing_only:opts.includes('--existing')});
const result=job?await ask(job):{status:'invalid'};
console.log(JSON.stringify(result,null,2));
if(!['requested','opened'].includes(result.status))process.exitCode=1;
