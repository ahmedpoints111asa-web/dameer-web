'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const E=require('./engine'),store=require('./store');
let db={teachers:{},students:{},exams:{},subs:{},practice:{},sessions:{},bank:{}};
const save=()=>store.save(db);
const uid=p=>p+crypto.randomBytes(5).toString('hex');
const hp=(pin,salt)=>crypto.scryptSync(String(pin),salt,32).toString('hex');
function mkPass(pin){const salt=crypto.randomBytes(8).toString('hex');return{salt,h:hp(pin,salt)};}
const okPass=(o,pin)=>{try{return crypto.timingSafeEqual(Buffer.from(hp(pin,o.salt),'hex'),Buffer.from(o.h,'hex'));}catch(e){return false;}};
const SESS_MS=30*864e5;
function newSession(role,id){const t=crypto.randomBytes(24).toString('hex');db.sessions[t]={role,id,at:Date.now()};
 const now=Date.now();for(const k of Object.keys(db.sessions))if(now-db.sessions[k].at>SESS_MS)delete db.sessions[k];save();return t;}
function auth(req,role){const t=(req.headers.authorization||'').replace('Bearer ','');const s=db.sessions[t];if(!s||(role&&s.role!==role)||Date.now()-s.at>SESS_MS)throw{code:401,msg:'AUTH'};return s;}
const clean=s=>String(s==null?'':s).trim().slice(0,60);
const cleanL=(s,n)=>String(s==null?'':s).trim().slice(0,n);
function classCode(){let c;do{c='DMR-'+Math.floor(100+Math.random()*900)+Math.floor(Math.random()*10);}while(Object.values(db.teachers).some(t=>t.code===c));return c;}
const rate={};function limit(ip,k,n,ms){const key=ip+k,now=Date.now();rate[key]=(rate[key]||[]).filter(t=>now-t<ms);if(rate[key].length>=n)throw{code:429,msg:'RATE'};rate[key].push(now);}
const nq=e=>e.items.reduce((s,i)=>s+(i.custom?1:i.count),0);
function state(e,now=Date.now()){if(!e.published)return'draft';if(e.opensAt&&now<e.opensAt)return'upcoming';if(e.closesAt&&now>e.closesAt)return'closed';return'open';}
function examView(e){return{id:e.id,title:e.title,minutes:e.minutes,published:e.published,count:nq(e),created:e.created,opensAt:e.opensAt||null,closesAt:e.closesAt||null,lang:e.lang||'ar',state:state(e),demo:!!e.demo};}
function grade(exam,sub){const qs=E.examQs(exam,sub.sid);let tot=0;const per=qs.map((q,i)=>{const s=E.score(q,sub.answers[i]);tot+=s;return s;});return{qs,per,total:Math.round(tot*100)/100,max:qs.length};}
const submitted=e=>Object.values(db.subs).filter(x=>x.eid===e.id&&x.submitted&&db.students[x.sid]);
const gcache=new Map();function gradeC(e,x){const k=e.id+'|'+x.sid+'|'+x.submittedAt;let g=gcache.get(k);if(!g){g=grade(e,x);if(gcache.size>5000)gcache.clear();gcache.set(k,g);}return g;}
function topicsFrom(list){const o={};for(const{g}of list)g.qs.forEach((q,i)=>{const t=o[q.topic]=o[q.topic]||{ok:0,n:0};t.n++;t.ok+=g.per[i];});return o;}
const mergeTopics=(a,b)=>{const o={};for(const src of[a,b])for(const[k,v]of Object.entries(src||{})){const t=o[k]=o[k]||{ok:0,n:0};t.ok+=v.ok;t.n+=v.n;}return o;};
const levelOf=p=>1+Math.floor((p||0)/100);
const routes={};const R=(m,p,f)=>routes[m+' '+p]=f;
R('POST','/api/teacher/register',(req,b,ip)=>{limit(ip,'reg',10,3600e3);const name=clean(b.name),pin=String(b.pin||'');if(name.length<2||pin.length<4)throw{code:400,msg:'SHORT'};
 if(Object.values(db.teachers).some(t=>t.name===name))throw{code:409,msg:'TAKEN'};
 const id=uid('t_');db.teachers[id]={id,name,pass:mkPass(pin),code:classCode(),created:Date.now()};save();return{token:newSession('teacher',id),name,code:db.teachers[id].code};});
R('POST','/api/teacher/login',(req,b,ip)=>{limit(ip,'login',20,600e3);const t=Object.values(db.teachers).find(t=>t.name===clean(b.name));if(!t||!okPass(t.pass,b.pin))throw{code:401,msg:'BADLOGIN'};return{token:newSession('teacher',t.id),name:t.name,code:t.code};});
R('POST','/api/student/join',(req,b,ip)=>{limit(ip,'join',30,600e3);const code=clean(b.code).toUpperCase(),name=clean(b.name),pin=String(b.pin||'');
 const t=Object.values(db.teachers).find(t=>t.code===code);if(!t)throw{code:404,msg:'BADCODE'};if(name.length<2||pin.length<4)throw{code:400,msg:'SHORT'};
 let s=Object.values(db.students).find(s=>s.tid===t.id&&s.name===name);
 if(s){if(!okPass(s.pass,pin))throw{code:401,msg:'PINDIFF'};}
 else{s={id:uid('s_'),tid:t.id,name,pass:mkPass(pin),joined:Date.now()};db.students[s.id]=s;save();}
 return{token:newSession('student',s.id),name:s.name,teacher:t.name};});
R('GET','/api/templates',(req,b,ip,q)=>{const l=q.get('lang')==='en'?'en':'ar';return{templates:E.T.map(t=>({id:t.id,topic:t.topic,diff:t.diff,type:E.gen(t.id,1,l).type,sample:E.gen(t.id,7,l).text}))};});
// ---- teacher
R('GET','/api/teacher/overview',req=>{const s=auth(req,'teacher');const t=db.teachers[s.id];
 const studs=Object.values(db.students).filter(x=>x.tid===t.id);
 const exams=Object.values(db.exams).filter(e=>e.tid===t.id).sort((a,b)=>b.created-a.created);
 const stat={};let flagged=0;
 const exv=exams.map(e=>{const subs=submitted(e);const pcts=subs.map(x=>{const g=gradeC(e,x);return g.total/g.max;});stat[e.id]=pcts;
  return{...examView(e),submitted:subs.length,avg:pcts.length?Math.round(pcts.reduce((a,b)=>a+b,0)/pcts.length*100):null};});
 const sv=studs.map(x=>{const arr=[];for(const e of exams){const sub=db.subs[e.id+'|'+x.id];if(sub&&sub.submitted){const g=gradeC(e,sub);arr.push(g.total/g.max);}}
  const pr=db.practice[x.id]||{points:0};return{id:x.id,name:x.name,joined:x.joined,exams:arr.length,avg:arr.length?Math.round(arr.reduce((a,b)=>a+b,0)/arr.length*100):null,points:pr.points||0};});
 const all=Object.values(stat).flat();
 return{name:t.name,code:t.code,students:sv,exams:exv,bankCount:Object.values(db.bank).filter(q=>q.tid===t.id).length,
  kpi:{students:studs.length,exams:exams.length,subs:all.length,avg:all.length?Math.round(all.reduce((a,b)=>a+b,0)/all.length*100):null}};});
R('GET','/api/teacher/bank',req=>{const s=auth(req,'teacher');return{items:Object.values(db.bank).filter(q=>q.tid===s.id).sort((a,b)=>b.created-a.created)};});
R('POST','/api/teacher/bank',(req,b)=>{const s=auth(req,'teacher');const type=b.type==='NUM'?'NUM':'MCQ';const text=cleanL(b.text,400);if(text.length<3)throw{code:400,msg:'QTEXT'};
 let options=null,correct=cleanL(b.correct,100);
 if(type==='MCQ'){options=(Array.isArray(b.options)?b.options:[]).map(o=>cleanL(o,100)).filter(Boolean);options=[...new Set(options)].slice(0,6);if(options.length<2)throw{code:400,msg:'QOPTS'};if(!options.includes(correct))throw{code:400,msg:'QCORRECT'};}
 else if(!isFinite(parseFloat(E.norm(correct))))throw{code:400,msg:'QNUM'};
 const q={id:uid('q_'),tid:s.id,type,text,options,correct,topic:cleanL(b.topic,30)||'custom',explain:cleanL(b.explain,300),created:Date.now()};db.bank[q.id]=q;save();return q;});
R('POST','/api/teacher/bank/delete',(req,b)=>{const s=auth(req,'teacher');const q=db.bank[b.id];if(!q||q.tid!==s.id)throw{code:404,msg:'NF'};delete db.bank[q.id];save();return{ok:1};});
function parseTime(v){const n=Number(v);return isFinite(n)&&n>0?n:null;}
R('POST','/api/teacher/exam',(req,b)=>{const s=auth(req,'teacher');
 const items=(Array.isArray(b.items)?b.items:[]).filter(i=>E.byId[i.tid]&&i.count>0).map(i=>({tid:i.tid,count:Math.min(10,Math.max(1,parseInt(i.count)||1))}));
 const custom=(Array.isArray(b.custom)?b.custom:[]).map(id=>db.bank[id]).filter(q=>q&&q.tid===s.id).map(q=>({custom:{id:q.id,type:q.type,text:q.text,options:q.options,correct:q.correct,topic:q.topic,explain:q.explain},count:1}));
 const all=items.concat(custom);const total=all.reduce((a,i)=>a+(i.custom?1:i.count),0);if(!all.length||total>60)throw{code:400,msg:'EXAMITEMS'};
 const opens=parseTime(b.opensAt),closes=parseTime(b.closesAt);if(opens&&closes&&closes<=opens)throw{code:400,msg:'EXAMTIME'};
 const e={id:uid('e_'),tid:s.id,title:clean(b.title)||'Exam',minutes:Math.min(240,Math.max(1,parseInt(b.minutes)||20)),items:all,published:b.published!==false,lang:b.lang==='en'?'en':'ar',opensAt:opens,closesAt:closes,created:Date.now()};
 db.exams[e.id]=e;save();return examView(e);});
R('POST','/api/teacher/exam/update',(req,b)=>{const s=auth(req,'teacher');const e=db.exams[b.id];if(!e||e.tid!==s.id)throw{code:404,msg:'NF'};
 if('published'in b)e.published=!!b.published;if('opensAt'in b)e.opensAt=parseTime(b.opensAt);if('closesAt'in b)e.closesAt=parseTime(b.closesAt);
 if(typeof b.title==='string'&&clean(b.title))e.title=clean(b.title);save();return examView(e);});
R('POST','/api/teacher/exam/delete',(req,b)=>{const s=auth(req,'teacher');const e=db.exams[b.id];if(!e||e.tid!==s.id)throw{code:404,msg:'NF'};delete db.exams[e.id];for(const k of Object.keys(db.subs))if(db.subs[k].eid===e.id)delete db.subs[k];save();return{ok:1};});
R('GET','/api/teacher/results',(req,b,ip,q)=>{const s=auth(req,'teacher');const e=db.exams[q.get('id')];if(!e||e.tid!==s.id)throw{code:404,msg:'NF'};
 const subs=submitted(e);const gl=subs.map(x=>({x,g:gradeC(e,x)}));
 const rows=gl.map(({x,g})=>({sid:x.sid,name:db.students[x.sid].name,total:g.total,max:g.max,pct:Math.round(g.total/g.max*100),switches:x.switches||0,late:!!x.late,seconds:Math.round((x.submittedAt-x.startedAt)/1000)})).sort((a,b)=>b.total-a.total);
 const names=Object.fromEntries(rows.map(r=>[r.sid,r.name]));
 const sim=E.similarity(e,subs).map(p=>({a:names[p.a],b:names[p.b],score:Math.round(p.score*100),copied:p.copied,wrong:p.wrong,flagged:p.flagged,detail:p.detail}));
 const n=nq(e);const first=E.examQs(e,'x');const hard=[];
 for(let k=0;k<n;k++){let ok=0;for(const{g}of gl)ok+=g.per[k];hard.push({q:k+1,topic:first[k]&&first[k].topic,pct:gl.length?Math.round(ok/gl.length*100):0});}
 const hist=Array(10).fill(0);rows.forEach(r=>{hist[Math.min(9,Math.floor(r.pct/10))]++;});
 const pcts=rows.map(r=>r.pct).sort((a,b)=>a-b);const med=pcts.length?(pcts.length%2?pcts[(pcts.length-1)/2]:Math.round((pcts[pcts.length/2-1]+pcts[pcts.length/2])/2)):0;
 const enrolled=Object.values(db.students).filter(x=>x.tid===s.id).length;
 return{exam:examView(e),rows,sim,hard,hist,median:med,enrolled,topics:topicsFrom(gl),avg:rows.length?Math.round(rows.reduce((a,r)=>a+r.pct,0)/rows.length):0,
  high:rows.length?rows[0].pct:0,low:rows.length?rows[rows.length-1].pct:0,pass:rows.length?Math.round(rows.filter(r=>r.pct>=50).length/rows.length*100):0};});
R('GET','/api/teacher/student',(req,b,ip,q)=>{const s=auth(req,'teacher');const st=db.students[q.get('id')];if(!st||st.tid!==s.id)throw{code:404,msg:'NF'};
 const exams=Object.values(db.exams).filter(e=>e.tid===s.id).sort((a,b)=>a.created-b.created);const hist=[],gl=[];
 for(const e of exams){const sub=db.subs[e.id+'|'+st.id];if(!sub)continue;
  if(sub.submitted){const g=gradeC(e,sub);gl.push({g});const subs=submitted(e);const better=subs.filter(o=>{const og=gradeC(e,o);return og.total>g.total;}).length;
   hist.push({id:e.id,title:e.title,total:g.total,max:g.max,pct:Math.round(g.total/g.max*100),switches:sub.switches||0,late:!!sub.late,at:sub.submittedAt,rank:better+1,of:subs.length,seconds:Math.round((sub.submittedAt-sub.startedAt)/1000)});}
  else hist.push({id:e.id,title:e.title,running:true});}
 const pr=db.practice[st.id]||{points:0,topics:{}};const done=hist.filter(h=>!h.running);
 return{id:st.id,name:st.name,joined:st.joined,history:hist,avg:done.length?Math.round(done.reduce((a,h)=>a+h.pct,0)/done.length):null,examTopics:topicsFrom(gl),practiceTopics:pr.topics||{},points:pr.points||0,level:levelOf(pr.points),teacher:db.teachers[s.id].name};});
R('GET','/api/teacher/analytics',req=>{const s=auth(req,'teacher');const exams=Object.values(db.exams).filter(e=>e.tid===s.id).sort((a,b)=>a.created-b.created);
 const trend=[];let tp={};const dist=Array(5).fill(0);
 for(const e of exams){const subs=submitted(e);if(!subs.length)continue;const gl=subs.map(x=>({g:gradeC(e,x)}));const pcts=gl.map(({g})=>g.total/g.max*100);
  trend.push({title:e.title,avg:Math.round(pcts.reduce((a,b)=>a+b,0)/pcts.length),n:subs.length});tp=mergeTopics(tp,topicsFrom(gl));pcts.forEach(p=>dist[Math.min(4,Math.floor(p/20))]++);}
 const studs=Object.values(db.students).filter(x=>x.tid===s.id);
 const rank=studs.map(x=>{const arr=[];for(const e of exams){const sub=db.subs[e.id+'|'+x.id];if(sub&&sub.submitted){const g=gradeC(e,sub);arr.push(g.total/g.max*100);}}return{id:x.id,name:x.name,avg:arr.length?Math.round(arr.reduce((a,b)=>a+b,0)/arr.length):null,n:arr.length};}).filter(r=>r.avg!=null).sort((a,b)=>b.avg-a.avg);
 const atRisk=rank.filter(r=>r.avg<50);
 return{trend,topics:tp,dist,top:rank.slice(0,5),atRisk,examsCount:exams.length};});
R('POST','/api/teacher/demo',(req,b)=>{const s=auth(req,'teacher');const t=db.teachers[s.id];const en=b&&b.lang==='en';
 const mk=(n)=>{let x=Object.values(db.students).find(z=>z.tid===t.id&&z.name===n);if(!x){x={id:uid('s_'),tid:t.id,name:n,pass:mkPass('0000'),joined:Date.now()-Math.random()*5e8,demo:true};db.students[x.id]=x;}return x;};
 const e={id:uid('e_'),tid:t.id,title:en?'Demo exam (sample data)':'امتحان تجريبي (بيانات تجريبية)',minutes:20,items:[{tid:'speed',count:2},{tid:'rect',count:2},{tid:'pct',count:2},{tid:'lin',count:2},{tid:'sq',count:2}],published:true,lang:en?'en':'ar',created:Date.now(),demo:true};db.exams[e.id]=e;
 const names=en?['Omar','Layla','Salma','Yousef','Hana','Khaled']:['عمر','ليلى','سلمى','يوسف','هنا','خالد'];const st=names.map(mk);const now=Date.now();
 const qsOf=Object.fromEntries(st.map(x=>[x.id,E.examQs(e,x.id)]));
 const mkSub=(x,answers,sw,sec)=>{db.subs[e.id+'|'+x.id]={eid:e.id,sid:x.id,answers,switches:sw,submitted:true,startedAt:now-sec*1000-120e3,submittedAt:now-120e3};};
 const honest=(x,missRate,seed)=>{const r=E.rng(seed);const a={};qsOf[x.id].forEach((q,i)=>{a[i]=r()<missRate?(q.type==='MCQ'?q.options.find(o=>o!==q.correct):String(Number(q.correct)+3)):q.correct;});return a;};
 const omar=honest(st[0],0.1,5);mkSub(st[0],omar,0,640);
 const layla={};qsOf[st[1].id].forEach((q,i)=>{layla[i]=omar[i];});mkSub(st[1],layla,4,310);
 mkSub(st[2],honest(st[2],0.3,9),1,820);mkSub(st[3],honest(st[3],0.2,11),0,700);mkSub(st[4],honest(st[4],0.05,13),0,560);mkSub(st[5],honest(st[5],0.5,17),2,900);
 save();return{ok:1,examId:e.id};});
// ---- student
R('GET','/api/student/home',req=>{const s=auth(req,'student');const st=db.students[s.id];const t=db.teachers[st.tid];
 const all=Object.values(db.exams).filter(e=>e.tid===st.tid&&e.published).sort((a,b)=>b.created-a.created);const hist=[],gl=[];
 const exams=all.map(e=>{const sub=db.subs[e.id+'|'+st.id];let res=null;
  if(sub&&sub.submitted){const g=gradeC(e,sub);gl.push({g});res={pct:Math.round(g.total/g.max*100),total:g.total,max:g.max};hist.push({title:e.title,pct:res.pct,at:sub.submittedAt});}
  return{...examView(e),status:sub?(sub.submitted?'done':'running'):'new',result:res};});
 const pr=db.practice[st.id]||{points:0,streak:0,topics:{}};
 const board=Object.values(db.students).filter(x=>x.tid===st.tid).map(x=>({id:x.id,name:x.name,points:(db.practice[x.id]||{}).points||0})).sort((a,b)=>b.points-a.points);
 const rank=board.findIndex(x=>x.id===st.id)+1;
 return{name:st.name,teacher:t.name,exams,points:pr.points||0,level:levelOf(pr.points),streak:pr.streak||0,topics:mergeTopics(topicsFrom(gl),pr.topics),history:hist.sort((a,b)=>a.at-b.at),rank,classSize:board.length,board:board.slice(0,8).map(x=>({name:x.name,points:x.points,me:x.id===st.id}))};});
R('POST','/api/student/start',(req,b)=>{const s=auth(req,'student');const st=db.students[s.id];const e=db.exams[b.id];if(!e||e.tid!==st.tid||!e.published)throw{code:404,msg:'NF'};
 const k=e.id+'|'+st.id;let sub=db.subs[k];if(sub&&sub.submitted)throw{code:409,msg:'DONE'};
 if(!sub){const stt=state(e);if(stt==='upcoming')throw{code:403,msg:'NOTOPEN'};if(stt==='closed')throw{code:403,msg:'CLOSED'};sub={eid:e.id,sid:st.id,answers:{},switches:0,submitted:false,startedAt:Date.now()};db.subs[k]=sub;save();}
 const left=Math.max(0,e.minutes*60-Math.floor((Date.now()-sub.startedAt)/1000));
 return{title:e.title,secondsLeft:left,answers:sub.answers,questions:E.examQs(e,st.id).map(E.publicQ)};});
function applyAns(sub,b){if(b.answers&&typeof b.answers==='object')for(const[k,v]of Object.entries(b.answers))if(/^\d+$/.test(k))sub.answers[k]=String(v).slice(0,600);
 if(Number.isInteger(b.switches))sub.switches=Math.max(sub.switches||0,Math.min(b.switches,999));}
R('POST','/api/student/save',(req,b)=>{const s=auth(req,'student');const sub=db.subs[b.id+'|'+s.id];if(!sub||sub.submitted)throw{code:409,msg:'CANTSAVE'};applyAns(sub,b);save();return{ok:1};});
R('POST','/api/student/submit',(req,b)=>{const s=auth(req,'student');const e=db.exams[b.id];const sub=db.subs[b.id+'|'+s.id];if(!e||!sub)throw{code:404,msg:'NF'};
 if(sub.submitted)throw{code:409,msg:'DONE'};applyAns(sub,b);
 if(Date.now()-sub.startedAt>(e.minutes*60+30)*1000)sub.late=true;
 sub.submitted=true;sub.submittedAt=Date.now();save();return{ok:1};});
R('GET','/api/student/review',(req,b,ip,q)=>{const s=auth(req,'student');const e=db.exams[q.get('id')];const sub=e&&db.subs[e.id+'|'+s.id];if(!sub||!sub.submitted)throw{code:404,msg:'NF'};
 const g=gradeC(e,sub);return{title:e.title,total:g.total,max:g.max,late:!!sub.late,lang:e.lang||'ar',items:g.qs.map((q,i)=>({text:q.text,type:q.type,topic:q.topic,yours:sub.answers[i]||'',correct:q.type==='TEXT'?null:q.correct,explain:q.explain,score:g.per[i]}))};});
const newPr=()=>({points:0,streak:0,topics:{},level:1,run:0});
R('POST','/api/practice/next',(req,b)=>{const s=auth(req,'student');const pr=db.practice[s.id]=db.practice[s.id]||newPr();const lang=b.lang==='en'?'en':'ar';
 const pool=E.T.filter(t=>t.diff<=pr.level&&(!b.topic||t.topic===b.topic)&&t.id!=='text');const list=pool.length?pool:E.T.filter(t=>t.id!=='text'&&(!b.topic||t.topic===b.topic));
 const t=list[Math.floor(Math.random()*list.length)];const seed=crypto.randomInt(1,2**31);const q=E.gen(t.id,seed,lang);
 return{tid:t.id,seed,lang,level:pr.level,points:pr.points,streak:pr.streak,q:E.publicQ(q)};});
R('POST','/api/practice/answer',(req,b)=>{const s=auth(req,'student');const pr=db.practice[s.id]=db.practice[s.id]||newPr();
 if(!E.byId[b.tid]||!Number.isInteger(b.seed))throw{code:400,msg:'BAD'};const q=E.gen(b.tid,b.seed,b.lang==='en'?'en':'ar');const ok=E.score(q,b.answer)===1;
 const tp=pr.topics[q.topic]=pr.topics[q.topic]||{ok:0,n:0};tp.n++;if(ok){tp.ok++;pr.points+=10*pr.level;pr.run++;pr.streak++;if(pr.run>=2&&pr.level<3){pr.level++;pr.run=0;}}else{pr.run=0;pr.streak=0;if(pr.level>1)pr.level--;}
 save();return{ok,correct:q.correct,explain:q.explain,points:pr.points,level:pr.level,streak:pr.streak};});
// ---- static
const INDEX=()=>fs.readFileSync(path.join(__dirname,'index.html'));
let idx=null,idxGz=null;function loadIdx(){idx=INDEX();idxGz=zlib.gzipSync(idx);}
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
 const sh={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 if(u.pathname==='/healthz'){res.writeHead(200,sh);return res.end('ok');}
 if(u.pathname==='/api/health'){res.writeHead(200,{...sh,'content-type':'application/json'});return res.end(JSON.stringify({ok:true,store:store.mode(),ready:!!server.isReady}));}
 if(u.pathname.startsWith('/api/')){
  if(!server.isReady){res.writeHead(503,{...sh,'content-type':'application/json'});return res.end('{"error":"starting"}');}
  const h=routes[req.method+' '+u.pathname];if(!h){res.writeHead(404,{...sh,'content-type':'application/json'});return res.end('{"error":"not found"}');}
  let body='';req.on('data',c=>{body+=c;if(body.length>200e3)req.destroy();});
  req.on('end',()=>{try{const b=body?JSON.parse(body):{};const out=h(req,b,ip,u.searchParams);res.writeHead(200,{...sh,'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(out));}
   catch(e){const code=e.code||500;if(!e.code)console.error(e);res.writeHead(code,{...sh,'content-type':'application/json'});res.end(JSON.stringify({error:e.msg||'SERVER',code:e.msg||'SERVER'}));}});return;}
 if(u.pathname!=='/'&&u.pathname!=='/index.html'){res.writeHead(404,sh);return res.end('Not found');}
 if(!idx)loadIdx();const gz=/gzip/.test(req.headers['accept-encoding']||'');
 res.writeHead(200,{...sh,'content-type':'text/html; charset=utf-8','cache-control':'no-cache',...(gz?{'content-encoding':'gzip'}:{})});res.end(gz?idxGz:idx);
});
server.ready=store.init(db).then(d=>{db=d;server.isReady=true;});
if(require.main===module)server.ready.then(()=>server.listen(process.env.PORT||8080,()=>console.log('Dameer on',process.env.PORT||8080)));
module.exports=server;
