'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const E=require('./engine');
const DIR=process.env.DATA_DIR||__dirname;const FILE=path.join(DIR,'data.json');
let db={teachers:{},students:{},exams:{},subs:{},practice:{},sessions:{}};
try{db=Object.assign(db,JSON.parse(fs.readFileSync(FILE,'utf8')));}catch(e){}
let tmr=null;function save(){if(tmr)return;tmr=setTimeout(()=>{tmr=null;try{fs.writeFileSync(FILE+'.tmp',JSON.stringify(db));fs.renameSync(FILE+'.tmp',FILE);}catch(e){console.error('save failed',e.message);}},300);}
const uid=p=>p+crypto.randomBytes(5).toString('hex');
const hp=(pin,salt)=>crypto.scryptSync(String(pin),salt,32).toString('hex');
function mkPass(pin){const salt=crypto.randomBytes(8).toString('hex');return{salt,h:hp(pin,salt)};}
const okPass=(o,pin)=>{try{return crypto.timingSafeEqual(Buffer.from(hp(pin,o.salt),'hex'),Buffer.from(o.h,'hex'));}catch(e){return false;}};
function newSession(role,id){const t=crypto.randomBytes(24).toString('hex');db.sessions[t]={role,id,at:Date.now()};save();return t;}
function auth(req,role){const t=(req.headers.authorization||'').replace('Bearer ','');const s=db.sessions[t];if(!s||(role&&s.role!==role))throw{code:401,msg:'سجّل الدخول من جديد'};return s;}
const clean=s=>String(s==null?'':s).trim().slice(0,60);
function classCode(){let c;do{c='DMR-'+Math.floor(100+Math.random()*900)+Math.floor(Math.random()*10);}while(Object.values(db.teachers).some(t=>t.code===c));return c;}
const rate={};function limit(ip,k,n,ms){const key=ip+k,now=Date.now();rate[key]=(rate[key]||[]).filter(t=>now-t<ms);if(rate[key].length>=n)throw{code:429,msg:'محاولات كثيرة، انتظر قليلًا'};rate[key].push(now);}
function examView(e,t){return{id:e.id,title:e.title,minutes:e.minutes,published:e.published,count:e.items.reduce((s,i)=>s+i.count,0),created:e.created};}
function grade(exam,sub){const qs=E.examQs(exam,sub.sid);let tot=0;const per=qs.map((q,i)=>{const s=E.score(q,sub.answers[i]);tot+=s;return s;});return{qs,per,total:Math.round(tot*100)/100,max:qs.length};}
const routes={};
const R=(m,p,f)=>routes[m+' '+p]=f;
R('POST','/api/teacher/register',(req,b,ip)=>{limit(ip,'reg',10,3600e3);const name=clean(b.name),pin=String(b.pin||'');if(name.length<2||pin.length<4)throw{code:400,msg:'الاسم حرفان على الأقل وكلمة السر 4 أحرف'};
 if(Object.values(db.teachers).some(t=>t.name===name))throw{code:409,msg:'الاسم مستخدم، اختر اسمًا آخر'};
 const id=uid('t_');db.teachers[id]={id,name,pass:mkPass(pin),code:classCode()};save();return{token:newSession('teacher',id),name,code:db.teachers[id].code};});
R('POST','/api/teacher/login',(req,b,ip)=>{limit(ip,'login',20,600e3);const t=Object.values(db.teachers).find(t=>t.name===clean(b.name));if(!t||!okPass(t.pass,b.pin))throw{code:401,msg:'الاسم أو كلمة السر غير صحيحة'};return{token:newSession('teacher',t.id),name:t.name,code:t.code};});
R('POST','/api/student/join',(req,b,ip)=>{limit(ip,'join',30,600e3);const code=clean(b.code).toUpperCase(),name=clean(b.name),pin=String(b.pin||'');
 const t=Object.values(db.teachers).find(t=>t.code===code);if(!t)throw{code:404,msg:'كود الفصل غير صحيح'};if(name.length<2||pin.length<4)throw{code:400,msg:'الاسم حرفان على الأقل وكلمة السر 4 أحرف'};
 let s=Object.values(db.students).find(s=>s.tid===t.id&&s.name===name);
 if(s){if(!okPass(s.pass,pin))throw{code:401,msg:'هذا الاسم مسجل بكلمة سر مختلفة'};}
 else{s={id:uid('s_'),tid:t.id,name,pass:mkPass(pin),joined:Date.now()};db.students[s.id]=s;save();}
 return{token:newSession('student',s.id),name:s.name,teacher:t.name};});
R('GET','/api/templates',()=>({templates:E.T.map(t=>({id:t.id,topic:t.topic,diff:t.diff,type:E.gen(t.id,1).type,sample:E.gen(t.id,7).text}))}));
// teacher
R('GET','/api/teacher/overview',req=>{const s=auth(req,'teacher');const t=db.teachers[s.id];
 const students=Object.values(db.students).filter(x=>x.tid===t.id).map(x=>({id:x.id,name:x.name,joined:x.joined}));
 const exams=Object.values(db.exams).filter(e=>e.tid===t.id).sort((a,b)=>b.created-a.created).map(e=>({...examView(e),submitted:Object.values(db.subs).filter(x=>x.eid===e.id&&x.submitted).length}));
 return{name:t.name,code:t.code,students,exams};});
R('POST','/api/teacher/exam',(req,b)=>{const s=auth(req,'teacher');const items=(Array.isArray(b.items)?b.items:[]).filter(i=>E.byId[i.tid]&&i.count>0).map(i=>({tid:i.tid,count:Math.min(10,Math.max(1,parseInt(i.count)||1))}));
 const total=items.reduce((a,i)=>a+i.count,0);if(!items.length||total>40)throw{code:400,msg:'اختر قوالب (حتى 40 سؤالًا)'};
 const e={id:uid('e_'),tid:s.id,title:clean(b.title)||'امتحان',minutes:Math.min(180,Math.max(1,parseInt(b.minutes)||20)),items,published:true,created:Date.now()};db.exams[e.id]=e;save();return examView(e);});
R('POST','/api/teacher/exam/delete',(req,b)=>{const s=auth(req,'teacher');const e=db.exams[b.id];if(!e||e.tid!==s.id)throw{code:404,msg:'غير موجود'};delete db.exams[e.id];for(const k of Object.keys(db.subs))if(db.subs[k].eid===e.id)delete db.subs[k];save();return{ok:1};});
R('GET','/api/teacher/results',(req,b,ip,q)=>{const s=auth(req,'teacher');const e=db.exams[q.get('id')];if(!e||e.tid!==s.id)throw{code:404,msg:'غير موجود'};
 const subs=Object.values(db.subs).filter(x=>x.eid===e.id&&x.submitted);
 const rows=subs.map(x=>{const g=grade(e,x);return{sid:x.sid,name:db.students[x.sid].name,total:g.total,max:g.max,switches:x.switches||0,seconds:Math.round((x.submittedAt-x.startedAt)/1000)};}).sort((a,b)=>b.total-a.total);
 const names=Object.fromEntries(rows.map(r=>[r.sid,r.name]));
 const sim=E.similarity(e,subs).map(p=>({a:names[p.a],b:names[p.b],score:Math.round(p.score*100),copied:p.copied,wrong:p.wrong,flagged:p.flagged,detail:p.detail}));
 // per-question difficulty
 const nq=e.items.reduce((a,i)=>a+i.count,0);const hard=[];
 for(let k=0;k<nq;k++){let ok=0,n=0;for(const x of subs){const g=grade(e,x);n++;ok+=g.per[k];}hard.push({q:k+1,pct:n?Math.round(ok/n*100):0});}
 return{exam:examView(e),rows,sim,hard,avg:rows.length?Math.round(rows.reduce((a,r)=>a+r.total/r.max,0)/rows.length*100):0};});
R('POST','/api/teacher/demo',req=>{const s=auth(req,'teacher');const t=db.teachers[s.id];
 const mk=(n)=>{let x=Object.values(db.students).find(z=>z.tid===t.id&&z.name===n);if(!x){x={id:uid('s_'),tid:t.id,name:n,pass:mkPass('0000'),joined:Date.now(),demo:true};db.students[x.id]=x;}return x;};
 const e={id:uid('e_'),tid:t.id,title:'امتحان تجريبي (بيانات تجريبية)',minutes:20,items:[{tid:'speed',count:2},{tid:'rect',count:2},{tid:'pct',count:2},{tid:'lin',count:2},{tid:'sq',count:2}],published:true,created:Date.now(),demo:true};db.exams[e.id]=e;
 const names=['عمر','ليلى','سلمى','يوسف'];const st=names.map(mk);const now=Date.now();
 const qsOf=Object.fromEntries(st.map(x=>[x.id,E.examQs(e,x.id)]));
 const mkSub=(x,answers,sw)=>{db.subs[e.id+'|'+x.id]={eid:e.id,sid:x.id,answers,switches:sw,submitted:true,startedAt:now-600e3,submittedAt:now-120e3};};
 const honest=(x,missRate,seed)=>{const r=E.rng(seed);const a={};qsOf[x.id].forEach((q,i)=>{a[i]=r()<missRate?(q.type==='MCQ'?q.options.find(o=>o!==q.correct):String(Number(q.correct)+3)):q.correct;});return a;};
 const omar=honest(st[0],0.1,5);mkSub(st[0],omar,0);
 // Layla copies Omar's answers (different questions => different keys)
 const layla={};qsOf[st[1].id].forEach((q,i)=>{layla[i]=omar[i];});mkSub(st[1],layla,4);
 mkSub(st[2],honest(st[2],0.3,9),1);mkSub(st[3],honest(st[3],0.2,11),0);
 save();return{ok:1,examId:e.id};});
// student
R('GET','/api/student/home',req=>{const s=auth(req,'student');const st=db.students[s.id];const t=db.teachers[st.tid];
 const exams=Object.values(db.exams).filter(e=>e.tid===st.tid&&e.published).sort((a,b)=>b.created-a.created).map(e=>{const sub=db.subs[e.id+'|'+st.id];return{...examView(e),status:sub?(sub.submitted?'done':'running'):'new'};});
 const pr=db.practice[st.id]||{points:0,streak:0,topics:{}};
 return{name:st.name,teacher:t.name,exams,points:pr.points,topics:pr.topics};});
R('POST','/api/student/start',(req,b)=>{const s=auth(req,'student');const st=db.students[s.id];const e=db.exams[b.id];if(!e||e.tid!==st.tid)throw{code:404,msg:'الامتحان غير موجود'};
 const k=e.id+'|'+st.id;let sub=db.subs[k];if(sub&&sub.submitted)throw{code:409,msg:'سلّمت هذا الامتحان من قبل'};
 if(!sub){sub={eid:e.id,sid:st.id,answers:{},switches:0,submitted:false,startedAt:Date.now()};db.subs[k]=sub;save();}
 const left=Math.max(0,e.minutes*60-Math.floor((Date.now()-sub.startedAt)/1000));
 return{title:e.title,secondsLeft:left,answers:sub.answers,questions:E.examQs(e,st.id).map(E.publicQ)};});
R('POST','/api/student/save',(req,b)=>{const s=auth(req,'student');const sub=db.subs[b.id+'|'+s.id];if(!sub||sub.submitted)throw{code:409,msg:'لا يمكن الحفظ'};
 if(b.answers&&typeof b.answers==='object')for(const[k,v]of Object.entries(b.answers))if(/^\d+$/.test(k))sub.answers[k]=String(v).slice(0,600);
 if(Number.isInteger(b.switches))sub.switches=Math.max(sub.switches||0,Math.min(b.switches,999));save();return{ok:1};});
R('POST','/api/student/submit',(req,b)=>{const s=auth(req,'student');const e=db.exams[b.id];const sub=db.subs[b.id+'|'+s.id];if(!e||!sub)throw{code:404,msg:'ابدأ الامتحان أولًا'};
 if(sub.submitted)throw{code:409,msg:'تم التسليم من قبل'};
 if(b.answers&&typeof b.answers==='object')for(const[k,v]of Object.entries(b.answers))if(/^\d+$/.test(k))sub.answers[k]=String(v).slice(0,600);
 if(Number.isInteger(b.switches))sub.switches=Math.max(sub.switches||0,Math.min(b.switches,999));
 if(Date.now()-sub.startedAt>(e.minutes*60+30)*1000)sub.late=true;
 sub.submitted=true;sub.submittedAt=Date.now();save();return{ok:1};});
R('GET','/api/student/review',(req,b,ip,q)=>{const s=auth(req,'student');const e=db.exams[q.get('id')];const sub=e&&db.subs[e.id+'|'+s.id];if(!sub||!sub.submitted)throw{code:404,msg:'سلّم الامتحان أولًا'};
 const g=grade(e,sub);return{title:e.title,total:g.total,max:g.max,late:!!sub.late,items:g.qs.map((q,i)=>({text:q.text,type:q.type,yours:sub.answers[i]||'',correct:q.type==='TEXT'?'(تقييم بالكلمات المفتاحية)':q.correct,explain:q.explain,score:g.per[i]}))};});
const PRACT=E.T.map(t=>t.id);
R('POST','/api/practice/next',(req,b)=>{const s=auth(req,'student');const pr=db.practice[s.id]=db.practice[s.id]||{points:0,streak:0,topics:{},level:1,run:0};
 const pool=E.T.filter(t=>t.diff<=pr.level&&(!b.topic||t.topic===b.topic)&&t.id!=='text');const list=pool.length?pool:E.T.filter(t=>t.id!=='text'&&(!b.topic||t.topic===b.topic));
 const t=list[Math.floor(Math.random()*list.length)];const seed=crypto.randomInt(1,2**31);const q=E.gen(t.id,seed);
 return{tid:t.id,seed,level:pr.level,points:pr.points,q:E.publicQ(q)};});
R('POST','/api/practice/answer',(req,b)=>{const s=auth(req,'student');const pr=db.practice[s.id]=db.practice[s.id]||{points:0,streak:0,topics:{},level:1,run:0};
 if(!E.byId[b.tid]||!Number.isInteger(b.seed))throw{code:400,msg:'طلب غير صالح'};const q=E.gen(b.tid,b.seed);const ok=E.score(q,b.answer)===1;
 const tp=pr.topics[q.topic]=pr.topics[q.topic]||{ok:0,n:0};tp.n++;if(ok){tp.ok++;pr.points+=10*pr.level;pr.run++;pr.streak++;if(pr.run>=2&&pr.level<3){pr.level++;pr.run=0;}}else{pr.run=0;pr.streak=0;if(pr.level>1)pr.level--;}
 save();return{ok,correct:q.correct,explain:q.explain,points:pr.points,level:pr.level,streak:pr.streak};});
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
 const sh={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 if(u.pathname==='/healthz'){res.writeHead(200,sh);return res.end('ok');}
 if(u.pathname.startsWith('/api/')){
  const h=routes[req.method+' '+u.pathname];if(!h){res.writeHead(404,{...sh,'content-type':'application/json'});return res.end('{"error":"not found"}');}
  let body='';req.on('data',c=>{body+=c;if(body.length>200e3)req.destroy();});
  req.on('end',()=>{try{const b=body?JSON.parse(body):{};const out=h(req,b,ip,u.searchParams);res.writeHead(200,{...sh,'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(out));}
   catch(e){const code=e.code||500;if(!e.code)console.error(e);res.writeHead(code,{...sh,'content-type':'application/json'});res.end(JSON.stringify({error:e.msg||'خطأ في الخادم'}));}});return;}
 if(u.pathname!=='/'&&u.pathname!=='/index.html'){res.writeHead(404,sh);return res.end('Not found');}
 fs.readFile(path.join(__dirname,'index.html'),(err,d)=>{if(err){res.writeHead(500,sh);return res.end('error');}res.writeHead(200,{...sh,'content-type':'text/html; charset=utf-8','cache-control':'no-cache'});res.end(d);});
});
if(require.main===module)server.listen(process.env.PORT||8080,()=>console.log('Dameer on',process.env.PORT||8080));
module.exports=server;
