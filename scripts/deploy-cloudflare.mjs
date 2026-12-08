import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
const root=resolve(import.meta.dirname,'..');process.chdir(root);
const configPath=join(root,'wrangler.jsonc');let config=JSON.parse(readFileSync(configPath,'utf8'));
const cli=join(root,'node_modules/wrangler/bin/wrangler.js');
function wrangler(args,{input,quiet=false,allowFail=false}={}){const result=spawnSync(process.execPath,[cli,...args],{cwd:root,env:{...process.env,CI:'1',WRANGLER_SEND_METRICS:'false'},input,encoding:'utf8',maxBuffer:20*1024*1024});if(result.status&&!allowFail)throw Error(result.stderr||result.stdout||'A publicação falhou.');if(!quiet&&result.stdout)console.log(result.stdout);return result;}
function metadata(value){writeFileSync(configPath,JSON.stringify(value,null,2)+'\n');}
function powershell(command,input){const r=spawnSync('powershell.exe',['-NoProfile','-Command',command],{input,encoding:'utf8'});if(r.status)throw Error('Não foi possível proteger a chave do painel no Windows.');return r.stdout.trim();}
try{
 const who=wrangler(['whoami','--json'],{quiet:true,allowFail:true});if(who.status){console.log('AUTH_REQUIRED: execute npx.cmd wrangler login neste computador e tente novamente.');process.exit(2);}
 const identity=JSON.parse(who.stdout);if(identity.loggedIn!==true){console.log('AUTH_REQUIRED: autentique sua conta Cloudflare antes de publicar.');process.exit(2);}
 const accounts=identity.accounts||[];
 const selected=accounts.find(a=>a.id===config.account_id)||(accounts.length===1?accounts[0]:null);
 if(!selected){console.log(JSON.stringify({action:'SELECT_ACCOUNT',accounts}));process.exit(3);}
 config.account_id=selected.id;metadata(config);
 let intent=existsSync('deployment-intent.json')?JSON.parse(readFileSync('deployment-intent.json','utf8')):null;
 if(intent&&(intent.account_id!==selected.id||intent.worker!==config.name))throw Error('A conta ou o nome do Worker mudou desde a tentativa anterior. Confira os dados antes de continuar.');
 if(!intent&&!existsSync('deployment.json')){
  const prior=wrangler(['versions','list','--name',config.name,'--json'],{quiet:true,allowFail:true});
  if(prior.status===0){const versions=JSON.parse(prior.stdout);if(!Array.isArray(versions)||versions.length)throw Error('Já existe um Worker com este nome. Escolha um nome livre para preservar o aplicativo existente.');}
  else if(!/(10007|not found|does not exist)/i.test(prior.stdout+prior.stderr))throw Error('Não foi possível verificar se já existe um Worker com esse nome. '+prior.stderr);
 }
 let databases=JSON.parse(wrangler(['d1','list','--json'],{quiet:true}).stdout);
 let db=databases.find(d=>d.uuid===config.d1_databases[0].database_id);
 if(!db){
  const collision=databases.find(d=>d.name==='mana-feedback');
  if(collision&&!intent)throw Error('Já existe um banco mana-feedback sem vínculo com este projeto. Selecione um nome livre antes de continuar.');
  intent={account_id:selected.id,worker:config.name};writeFileSync('deployment-intent.json',JSON.stringify(intent)+'\n');
  if(!collision){wrangler(['d1','create','mana-feedback','--update-config=false']);databases=JSON.parse(wrangler(['d1','list','--json'],{quiet:true}).stdout);}
  db=databases.find(d=>d.name==='mana-feedback');if(!db)throw Error('O banco criado não apareceu na conta. Não foi tentada uma segunda criação.');
  config.d1_databases[0].database_id=db.uuid;metadata(config);
 }
 if(!intent)writeFileSync('deployment-intent.json',JSON.stringify({account_id:selected.id,worker:config.name})+'\n');
 wrangler(['d1','migrations','apply','mana-feedback','--remote']);
 const deployment=wrangler(['deploy']);
 const found=deployment.stdout.match(/https:\/\/[a-z0-9-]+\.[a-z0-9.-]+\.workers\.dev/g);const url=found?.at(-1);if(!url)throw Error('Publicação enviada, mas a URL não foi identificada. Consulte a saída do Wrangler antes de tentar novamente.');
 if(process.platform!=='win32')throw Error('Este assistente de instalação protege a chave via Windows. Use wrangler secret put ADMIN_TOKEN em outros sistemas.');
 const keyDirectory=join(process.env.LOCALAPPDATA,'ManaBiblico');mkdirSync(keyDirectory,{recursive:true});const keyPath=join(keyDirectory,'admin-key.dpapi');
 let token;
 if(existsSync(keyPath)){token=powershell("$p=Join-Path $env:LOCALAPPDATA 'ManaBiblico\\admin-key.dpapi'; $s=ConvertTo-SecureString ([IO.File]::ReadAllText($p)); [Console]::Write((New-Object System.Net.NetworkCredential('', $s)).Password)");}
 else{token=randomBytes(32).toString('base64url');powershell("$v=[Console]::In.ReadToEnd(); $s=ConvertTo-SecureString $v -AsPlainText -Force; $p=Join-Path $env:LOCALAPPDATA 'ManaBiblico\\admin-key.dpapi'; [IO.File]::WriteAllText($p,(ConvertFrom-SecureString $s))",token);}
 wrangler(['secret','put','ADMIN_TOKEN'],{input:token+'\n'});
 // Verify protected reads without inserting synthetic production feedback.
 const response=await fetch(url+'/api/admin/session',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify({token})});if(!response.ok)throw Error('O site foi publicado, mas o acesso ao painel não passou na verificação.');
 const cookie=response.headers.get('set-cookie')?.split(';')[0];const check=await fetch(url+'/api/admin/summary',{headers:{Cookie:cookie}});if(!check.ok)throw Error('O banco publicado não passou na verificação.');
 const totals=await check.json();
 const info={url,admin_url:url+'/admin/',account_id:selected.id,account_name:selected.name,database_id:db.uuid,published_at:new Date().toISOString()};writeFileSync('deployment.json',JSON.stringify(info,null,2)+'\n');
 const desktop=powershell('[Console]::Write([Environment]::GetFolderPath("Desktop"))');
 const launcher='@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "'+join(root,'scripts/open-admin.ps1')+'"\r\n';writeFileSync(join(desktop,'Painel do Mana.cmd'),launcher);
 console.log(JSON.stringify({published:true,...info,feedback_count:totals.totals.total,admin_shortcut:join(desktop,'Painel do Mana.cmd')}));
}catch(error){console.error(error.message);process.exit(1);}
