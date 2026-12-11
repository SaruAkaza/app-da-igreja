export const LESSON_IDS = new Set(['criacao','jardim','noe','abraao','moises','davi','jesus','samaritano','reencontro','pentecostes','paulo','filipos','revisao']);
export const DIFFICULTIES = ['very_easy','easy','balanced','hard','very_hard'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const encoder = new TextEncoder();
const json = (value,status=200,extra={}) => new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',...extra}});
const fail = (code,status=400) => json({error:code},status);
const validOrigin = request => request.headers.get('Origin') === new URL(request.url).origin;
async function bodyJSON(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))throw new Error('invalid_content_type');
 const reader=request.body?.getReader();if(!reader)throw new Error('invalid_body');
 let bytes=0,chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>6000){await reader.cancel();throw new Error('body_too_large');}chunks.push(value);}
 const body=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}
 try{return JSON.parse(new TextDecoder().decode(body));}catch{throw new Error('invalid_json');}
}
export function validateFeedback(b){
 if(!b||typeof b!=='object'||Array.isArray(b))return 'invalid_body';
 if(typeof b.website!=='string'||b.website.length)return 'invalid_body';
 if(!UUID.test(b.sessionId)||!LESSON_IDS.has(b.lessonId)||!['lesson','repeat','review'].includes(b.mode)||!DIFFICULTIES.includes(b.difficulty))return 'invalid_feedback';
 if((b.mode==='review')!==(b.lessonId==='revisao'))return 'invalid_feedback';
 if(b.helpful!==null&&!['yes','partly','no'].includes(b.helpful))return 'invalid_helpful';
 if(typeof b.comment!=='string'||b.comment.length>1000)return 'invalid_comment';
 if(!Number.isInteger(b.score)||!Number.isInteger(b.total)||b.total<1||b.total>5||b.score<0||b.score>b.total||(b.mode!=='review'&&b.total!==4))return 'invalid_score';
 if(!Number.isInteger(b.durationSeconds)||b.durationSeconds<0||b.durationSeconds>7200)return 'invalid_duration';
 return null;
}
async function hmac(value,secret){const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(value)));}
const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const equal = (a,b) => {if(typeof a!=='string'||typeof b!=='string')return false;let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;};
async function rateLimit(request,env,kind,limit,seconds){
 const now=Math.floor(Date.now()/1000),window=Math.floor(now/seconds);
 const ip=request.headers.get('CF-Connecting-IP')||'local-development';
 const digest=hex(await hmac(`${kind}:${window}:${ip}`,env.ADMIN_TOKEN));
 const row=await env.DB.prepare('INSERT INTO request_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(digest,(window+1)*seconds).first();
 return row.count<=limit;
}
async function admin(request,env){
 const cookie=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('mana_admin='))?.slice(11);
 if(!cookie)return false;const [expires,signature]=cookie.split('.');
 if(!/^\d+$/.test(expires)||Number(expires)<Date.now()||Number(expires)>Date.now()+9*3600000)return false;
 return equal(signature,hex(await hmac(`admin:${expires}`,env.ADMIN_TOKEN)));
}
function filters(url){
 const clauses=[],values=[];const lesson=url.searchParams.get('lesson'),difficulty=url.searchParams.get('difficulty');
 if(lesson){if(!LESSON_IDS.has(lesson))throw Error('invalid_filter');clauses.push('lesson_id=?');values.push(lesson);}
 if(difficulty){if(!DIFFICULTIES.includes(difficulty))throw Error('invalid_filter');clauses.push('difficulty=?');values.push(difficulty);}
 return {clauses,values};
}
async function feedbackList(url,env){
 const {clauses,values}=filters(url);const cursor=url.searchParams.get('cursor');
 if(cursor){let parsed;try{parsed=JSON.parse(atob(cursor));}catch{throw Error('invalid_cursor');}
 if(!Array.isArray(parsed)||parsed.length!==2||typeof parsed[0]!=='string'||!Number.isFinite(Date.parse(parsed[0]))||!UUID.test(parsed[1]))throw Error('invalid_cursor');
 clauses.push('(created_at < ? OR (created_at = ? AND id < ?))');values.push(parsed[0],parsed[0],parsed[1]);}
 const where=clauses.length?' WHERE '+clauses.join(' AND '):'';
 const result=await env.DB.prepare(`SELECT id,lesson_id,mode,difficulty,helpful,comment,score,total,duration_seconds,app_version,created_at FROM quiz_feedback${where} ORDER BY created_at DESC,id DESC LIMIT 101`).bind(...values).all();
 const hasMore=result.results.length>100;const rows=result.results.slice(0,100),last=rows.at(-1);
 return json({rows,cursor:hasMore?btoa(JSON.stringify([last.created_at,last.id])):null});
}
export default {
 async fetch(request,env,ctx){
 const url=new URL(request.url),path=url.pathname;
 try {
 if(path.startsWith('/api/')){
 if(!env.DB||!env.ADMIN_TOKEN)return fail('service_unavailable',503);
 if(path==='/api/feedback'&&request.method==='POST'){
 if(!validOrigin(request))return fail('invalid_origin',403);
 const b=await bodyJSON(request),error=validateFeedback(b);if(error)return fail(error);
 const prior=await env.DB.prepare('SELECT id FROM quiz_feedback WHERE session_id=?').bind(b.sessionId).first();if(prior)return json({saved:true},200);
 if(!await rateLimit(request,env,'feedback',60,86400))return json({error:'rate_limited'},429,{'Retry-After':'3600'});
 const result=await env.DB.prepare('INSERT INTO quiz_feedback(id,session_id,lesson_id,mode,difficulty,helpful,comment,score,total,duration_seconds,app_version,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(session_id) DO NOTHING').bind(crypto.randomUUID(),b.sessionId,b.lessonId,b.mode,b.difficulty,b.helpful,b.comment.trim(),b.score,b.total,b.durationSeconds,env.APP_VERSION||'unknown',new Date().toISOString()).run();
 ctx.waitUntil(env.DB.prepare('DELETE FROM request_limits WHERE expires_at < ?').bind(Math.floor(Date.now()/1000)).run().catch(()=>{}));
 return json({saved:true},result.meta.changes?201:200);
 }
 if(path==='/api/admin/session'&&request.method==='POST'){
 if(!validOrigin(request))return fail('invalid_origin',403);
 if(!await rateLimit(request,env,'login',12,3600))return fail('rate_limited',429);
 const b=await bodyJSON(request);if(!b||typeof b.token!=='string'||b.token.length>200||!equal(b.token,env.ADMIN_TOKEN))return fail('invalid_credentials',401);
 const expires=String(Date.now()+8*3600000),sig=hex(await hmac(`admin:${expires}`,env.ADMIN_TOKEN));
 const secure=url.protocol==='https:'?'; Secure':'';
 return json({authenticated:true},200,{'Set-Cookie':`mana_admin=${expires}.${sig}; HttpOnly${secure}; SameSite=Strict; Path=/api/admin; Max-Age=28800`});
 }
 if(path.startsWith('/api/admin/')){
 if(!await admin(request,env))return fail('unauthorized',401);
 if(path==='/api/admin/session'&&request.method==='DELETE'){
 if(!validOrigin(request))return fail('invalid_origin',403);
 return json({signedOut:true},200,{'Set-Cookie':'mana_admin=; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=0'});
 }
 if(request.method!=='GET')return fail('method_not_allowed',405);
 if(path==='/api/admin/feedback')return await feedbackList(url,env);
 if(path==='/api/admin/summary'){
 const results=await env.DB.batch([env.DB.prepare('SELECT * FROM feedback_por_licao ORDER BY respostas DESC'),env.DB.prepare("SELECT count(*) AS total, sum(created_at >= ?) AS last_week, sum(comment != '') AS comments FROM quiz_feedback").bind(new Date(Date.now()-7*86400000).toISOString())]);
 return json({lessons:results[0].results,totals:results[1].results[0]});
 }
 return fail('not_found',404);
 }
 return fail('not_found',404);
 }
 if(path==='/admin')return Response.redirect(url.origin+'/admin/',302);
 const response=await env.ASSETS.fetch(request),out=new Response(response.body,response);
 out.headers.set('X-Content-Type-Options','nosniff');
 if(path.startsWith('/admin/')){out.headers.set('Cache-Control','no-store');out.headers.set('Referrer-Policy','no-referrer');out.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'");out.headers.set('X-Frame-Options','DENY');out.headers.set('X-Robots-Tag','noindex, nofollow');}
 return out;
 }catch(error){
 const validation=['invalid_content_type','invalid_body','body_too_large','invalid_json','invalid_filter','invalid_cursor'];
 if(validation.includes(error.message))return fail(error.message,error.message==='body_too_large'?413:400);
 console.error('mana_request_failed',{path,kind:error.name});return fail('service_unavailable',503);
 }
 }
};
