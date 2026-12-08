import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const local=process.argv.includes('--local');
const command=['node_modules/wrangler/bin/wrangler.js','d1','execute','mana-feedback',local?'--local':'--remote','--json','--command','SELECT lesson_id,difficulty,helpful,comment,score,total,duration_seconds,mode,app_version,created_at FROM quiz_feedback ORDER BY created_at DESC,id DESC'];
const result=spawnSync(process.execPath,command,{encoding:'utf8',maxBuffer:100*1024*1024});
if(result.status){console.error(result.stderr||'Falha ao consultar feedbacks.');process.exit(1);}
const parsed=JSON.parse(result.stdout),rows=parsed.flatMap(batch=>batch.results||[]),columns=['created_at','lesson_id','difficulty','helpful','comment','score','total','duration_seconds','mode','app_version'];
const cell=value=>{let text=String(value??'');if(/^\s*[=+\-@]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
const csv='\ufeff'+[columns,...rows.map(row=>columns.map(key=>row[key]))].map(row=>row.map(cell).join(';')).join('\r\n');
const path=resolve(`feedback-mana-${new Date().toISOString().slice(0,10)}.csv`);writeFileSync(path,csv,{mode:0o600});console.log(`${rows.length} respostas exportadas para ${path}`);
