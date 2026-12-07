'use strict';
const assert=require('assert'),http=require('http');process.env.DATA_DIR=require('os').tmpdir()+'/dm'+Date.now();require('fs').mkdirSync(process.env.DATA_DIR,{recursive:true});
const server=require('./server');const E=require('./engine');
server.ready.then(()=>server.listen(0,async()=>{const port=server.address().port;
 const call=(m,p,b,t)=>new Promise((res,rej)=>{const r=http.request({port,method:m,path:p,headers:{'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})}},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>res({s:x.statusCode,j:d?JSON.parse(d):{}}));});if(b)r.write(JSON.stringify(b));r.end();});
 try{
 let r=await call('POST','/api/teacher/register',{name:'أ. هالة',pin:'1234'});assert.equal(r.s,200);const tt=r.j.token,code=r.j.code;
 assert.equal((await call('POST','/api/teacher/register',{name:'أ. هالة',pin:'1234'})).s,409);
 assert.equal((await call('POST','/api/teacher/login',{name:'أ. هالة',pin:'bad!'})).s,401);
 r=await call('POST','/api/teacher/exam',{title:'T',minutes:10,items:[{tid:'speed',count:3},{tid:'rect',count:3},{tid:'sq',count:2},{tid:'text',count:1}]},tt);assert.equal(r.s,200);const eid=r.j.id;
 const S=[];for(const n of['علي','منى','كريم']){r=await call('POST','/api/student/join',{code,name:n,pin:'1111'});assert.equal(r.s,200);S.push(r.j.token);}
 assert.equal((await call('POST','/api/student/join',{code,name:'علي',pin:'2222'})).s,401);assert.equal((await call('POST','/api/student/join',{code:'DMR-0',name:'x1',pin:'1111'})).s,404);
 assert.equal((await call('POST','/api/student/start',{id:eid},tt)).s,401);
 const Q=[];for(const t of S){r=await call('POST','/api/student/start',{id:eid},t);assert.equal(r.s,200);assert.ok(!JSON.stringify(r.j).includes('correct'));Q.push(r.j.questions);}
 assert.notDeepEqual(Q[0].map(q=>q.text),Q[1].map(q=>q.text));
 // recompute keys through the engine using student ids
 const home=await call('GET','/api/teacher/overview',null,tt);const ids={};home.j.students.forEach(s=>ids[s.name]=s.id);
  // Ali answers all correct (using engine), Mona copies Ali's raw answers, Karim answers honestly with errors
 const ex={id:eid,items:[{tid:'speed',count:3},{tid:'rect',count:3},{tid:'sq',count:2},{tid:'text',count:1}]};
 const keys=n=>E.examQs(ex,ids[n]);const ali=keys('علي'),aliAns={};ali.forEach((q,i)=>aliAns[i]=q.type==='TEXT'?q.keywords.join(' ')+' كلام كافي للجواب':q.correct);
 const karim={};keys('كريم').forEach((q,i)=>karim[i]=q.type==='TEXT'?'لا أعرف':(i%3===0?q.correct:'7'));
 assert.equal((await call('POST','/api/student/save',{id:eid,answers:{0:'5'},switches:2},S[0])).s,200);
 assert.equal((await call('POST','/api/student/submit',{id:eid,answers:aliAns,switches:2},S[0])).s,200);
 assert.equal((await call('POST','/api/student/submit',{id:eid,answers:aliAns},S[0])).s,409);
 assert.equal((await call('POST','/api/student/submit',{id:eid,answers:aliAns},S[1])).s,200);
 assert.equal((await call('POST','/api/student/submit',{id:eid,answers:karim},S[2])).s,200);
 r=await call('GET','/api/student/review?id='+eid,null,S[0]);assert.equal(r.j.total,r.j.max);
 r=await call('GET','/api/student/review?id='+eid,null,S[1]);assert.ok(r.j.total<r.j.max-3,'copier scores low: '+r.j.total);
 r=await call('GET','/api/teacher/results?id='+eid,null,tt);assert.equal(r.j.rows.length,3);
 const top=r.j.sim[0];console.log('top pair',top.a,top.b,top.score+'%',top.copied);assert.ok(new Set([top.a,top.b]).has('علي')&&new Set([top.a,top.b]).has('منى')&&top.flagged);
 assert.ok(r.j.sim.slice(1).every(p=>!p.flagged),'no false flag: '+JSON.stringify(r.j.sim.slice(1).map(p=>[p.a,p.b,p.score])));
 // teacher can't read other teacher's exam
 const t2=(await call('POST','/api/teacher/register',{name:'معلم ثان',pin:'1234'})).j.token;assert.equal((await call('GET','/api/teacher/results?id='+eid,null,t2)).s,404);
 // practice
 r=await call('POST','/api/practice/next',{},S[0]);assert.equal(r.s,200);assert.ok(!JSON.stringify(r.j).includes('correct'));const q=E.gen(r.j.tid,r.j.seed);
 r=await call('POST','/api/practice/answer',{tid:r.j.tid,seed:r.j.seed,answer:q.type==='TEXT'?'':q.correct},S[0]);assert.ok(r.j.ok);assert.ok(r.j.points>0);
 // demo
 r=await call('POST','/api/teacher/demo',{},tt);assert.equal(r.s,200);r=await call('GET','/api/teacher/results?id='+r.j.examId,null,tt);console.log('demo top',r.j.sim[0].a,r.j.sim[0].b,r.j.sim[0].score,r.j.sim.filter(p=>p.flagged).length);assert.equal(r.j.sim.filter(p=>p.flagged).length,1);
 // bank + scheduling + analytics + student report
 r=await call('POST','/api/teacher/bank',{type:'MCQ',text:'Capital of France?',options:['Paris','Rome','Oslo'],correct:'Paris',topic:'geo'},tt);assert.equal(r.s,200);const qid=r.j.id;
 assert.equal((await call('POST','/api/teacher/bank',{type:'MCQ',text:'Bad one',options:['a','b'],correct:'z'},tt)).s,400);
 assert.equal((await call('POST','/api/teacher/bank',{type:'NUM',text:'2+2?',correct:'4'},tt)).s,200);
 const fut=Date.now()+3600e3;r=await call('POST','/api/teacher/exam',{title:'Future',minutes:5,custom:[qid],items:[{tid:'sq',count:1}],opensAt:fut,lang:'en'},tt);assert.equal(r.s,200);assert.equal(r.j.state,'upcoming');const fid=r.j.id;
 assert.equal((await call('POST','/api/student/start',{id:fid},S[0])).j.error,'NOTOPEN');
 assert.equal((await call('POST','/api/teacher/exam/update',{id:fid,opensAt:Date.now()-1000},tt)).j.state,'open');
 r=await call('POST','/api/student/start',{id:fid},S[0]);assert.equal(r.s,200);assert.ok(!JSON.stringify(r.j).includes('correct'));const cq=r.j.questions.find(q=>q.text==='Capital of France?');assert.ok(cq&&cq.options.length===3);assert.ok(/[a-z]/.test(r.j.questions.find(q=>q.tid==='sq').text));
 assert.equal((await call('POST','/api/teacher/exam/update',{id:fid,closesAt:Date.now()-5000,opensAt:Date.now()-9000},tt)).j.state,'closed');assert.equal((await call('POST','/api/student/start',{id:fid},S[1])).j.error,'CLOSED');
 r=await call('POST','/api/teacher/exam/update',{id:fid,published:false},tt);assert.equal(r.j.state,'draft');assert.equal((await call('GET','/api/student/home',null,S[1])).j.exams.some(e=>e.id===fid),false);
 r=await call('GET','/api/teacher/analytics',null,tt);assert.ok(r.j.trend.length>=1&&r.j.top.length>=1);
 r=await call('GET','/api/teacher/student?id='+ids['علي'],null,tt);assert.equal(r.s,200);assert.ok(r.j.avg>=90);assert.ok(Object.keys(r.j.examTopics).length>0);
 assert.equal((await call('GET','/api/teacher/student?id='+ids['علي'],null,t2)).s,404);
 r=await call('GET','/api/student/home',null,S[0]);assert.ok(r.j.rank>=1&&r.j.board.length>=1);
 assert.equal((await call('POST','/api/practice/next',{lang:'en'},S[0])).j.q.text.length>3,true);
 assert.equal((await call('GET','/api/health')).j.ok,true);
 // static + health
 assert.equal((await new Promise(rs=>http.get({port,path:'/healthz'},x=>rs(x.statusCode)))),200);assert.equal((await new Promise(rs=>http.get({port,path:'/'},x=>rs(x.statusCode)))),200);
 assert.equal((await new Promise(rs=>http.get({port,path:'/server.js'},x=>rs(x.statusCode)))),404);
 console.log('ALL TESTS PASSED');}catch(e){console.error('FAIL',e);process.exitCode=1;}server.close();process.exit(process.exitCode||0);}));
