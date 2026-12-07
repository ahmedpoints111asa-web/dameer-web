'use strict';
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const ri=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const fmt=v=>String(Math.round(v*100)/100);
function shuffle(r,arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const L=(lang,ar,en)=>lang==='en'?en:ar;
function mcq(r,correct,wrongs,explain,text){
  const set=[String(correct)];for(const w of wrongs){const s=String(w);if(!set.includes(s))set.push(s);}
  let k=1;while(set.length<4){const s=String(Number(correct)+k*(k%2?1:-1)*ri(r,1,3));if(!set.includes(s))set.push(s);k++;}
  return{text,type:'MCQ',options:shuffle(r,set.slice(0,4)),correct:String(correct),explain};
}
const TEXTS=[
 {ar:'اشرح بجملتين: لماذا نحتاج إلى الأمانة في الامتحانات؟',en:'In two sentences, explain why honesty matters in exams.',k:['ثقة','عدل','نزاهة','جهد','أمانة','حق'],ke:['trust','fair','honest','effort','integrity','cheat']},
 {ar:'ما الفرق بين السرعة والمسافة؟ اكتب جملتين.',en:'What is the difference between speed and distance? Write two sentences.',k:['زمن','وقت','تقطع','المسافة','السرعة','ساعة'],ke:['time','hour','covers','distance','speed','per']},
 {ar:'عرّف النسبة المئوية بكلماتك.',en:'Define percentage in your own words.',k:['مئة','100','جزء','من','كسر'],ke:['hundred','100','part','fraction','out of']},
 {ar:'لماذا تهمّ مراجعة الإجابة قبل التسليم؟',en:'Why is it important to review your answers before submitting?',k:['خطأ','أخطاء','تصحيح','مراجعة','دقة','تأكد'],ke:['mistake','error','check','review','accuracy','correct']}
];
const T=[
 {id:'speed',topic:'speed',diff:1,gen:(r,l)=>{const v=ri(r,40,120),t=ri(r,2,6);return{type:'NUM',text:L(l,`تسير سيارة بسرعة ${v} كم/س لمدة ${t} ساعات. ما المسافة بالكيلومتر؟`,`A car travels at ${v} km/h for ${t} hours. What distance in km?`),correct:fmt(v*t),explain:L(l,`المسافة = السرعة × الزمن = ${v} × ${t} = ${v*t}`,`Distance = speed × time = ${v} × ${t} = ${v*t}`)};}},
 {id:'rect',topic:'area',diff:1,gen:(r,l)=>{const a=ri(r,4,25),b=ri(r,3,20);return{type:'NUM',text:L(l,`مستطيل طوله ${a} سم وعرضه ${b} سم. ما مساحته بالسنتيمتر المربع؟`,`A rectangle is ${a} cm long and ${b} cm wide. What is its area in cm²?`),correct:fmt(a*b),explain:L(l,`المساحة = الطول × العرض = ${a} × ${b} = ${a*b}`,`Area = length × width = ${a} × ${b} = ${a*b}`)};}},
 {id:'pct',topic:'percent',diff:1,gen:(r,l)=>{const p=ri(r,1,19)*5,n=ri(r,2,40)*20;return{type:'NUM',text:L(l,`احسب ${p}% من ${n}.`,`Calculate ${p}% of ${n}.`),correct:fmt(n*p/100),explain:`${n} × ${p} ÷ 100 = ${fmt(n*p/100)}`};}},
 {id:'avg',topic:'average',diff:1,gen:(r,l)=>{const a=[ri(r,10,50),ri(r,10,50),ri(r,10,50),ri(r,10,50)];const s=a.reduce((x,y)=>x+y,0);return{type:'NUM',text:L(l,`ما متوسط الأعداد: ${a.join('، ')}؟ (قرّب لأقرب منزلتين عشريتين إن لزم)`,`What is the average of: ${a.join(', ')}? (round to 2 decimals if needed)`),correct:fmt(s/4),explain:L(l,`المجموع ${s} ÷ 4 = ${fmt(s/4)}`,`Sum ${s} ÷ 4 = ${fmt(s/4)}`)};}},
 {id:'lin',topic:'equations',diff:2,gen:(r,l)=>{const a=ri(r,2,9),x=ri(r,2,15),b=ri(r,1,20);return{type:'NUM',text:L(l,`حل المعادلة: ${a}س + ${b} = ${a*x+b}. ما قيمة س؟`,`Solve: ${a}x + ${b} = ${a*x+b}. What is x?`),correct:String(x),explain:L(l,`${a}س = ${a*x+b} − ${b} = ${a*x}، إذن س = ${x}`,`${a}x = ${a*x+b} − ${b} = ${a*x}, so x = ${x}`)};}},
 {id:'tri',topic:'area',diff:2,gen:(r,l)=>{const b=ri(r,4,30)*2,h=ri(r,3,25);return{type:'NUM',text:L(l,`مثلث قاعدته ${b} سم وارتفاعه ${h} سم. ما مساحته؟`,`A triangle has base ${b} cm and height ${h} cm. What is its area?`),correct:fmt(b*h/2),explain:`½ × ${b} × ${h} = ${fmt(b*h/2)}`};}},
 {id:'disc',topic:'percent',diff:2,gen:(r,l)=>{const p=ri(r,2,15)*100,d=ri(r,1,8)*5;return{type:'NUM',text:L(l,`سعر سلعة ${p} ريال وعليها خصم ${d}%. ما السعر بعد الخصم؟`,`An item costs ${p} SAR with a ${d}% discount. What is the price after discount?`),correct:fmt(p-p*d/100),explain:L(l,`الخصم = ${fmt(p*d/100)}، السعر النهائي = ${fmt(p-p*d/100)}`,`Discount = ${fmt(p*d/100)}, final price = ${fmt(p-p*d/100)}`)};}},
 {id:'interest',topic:'percent',diff:3,gen:(r,l)=>{const p=ri(r,5,50)*100,rate=ri(r,2,10),y=ri(r,2,5);return{type:'NUM',text:L(l,`استثمر رجل ${p} ريالًا بربح بسيط ${rate}% سنويًا لمدة ${y} سنوات. كم الربح الكلي؟`,`A man invests ${p} SAR at ${rate}% simple interest per year for ${y} years. What is the total profit?`),correct:fmt(p*rate*y/100),explain:`${p} × ${rate}% × ${y} = ${fmt(p*rate*y/100)}`};}},
 {id:'sq',topic:'algebra',diff:1,gen:(r,l)=>{const n=ri(r,6,19);return mcq(r,n*n,[n*n+n,n*n-n,n*2,(n+1)*(n+1)],`${n}² = ${n*n}`,L(l,`ما قيمة ${n}²؟`,`What is ${n}²?`));}},
 {id:'seq',topic:'patterns',diff:2,gen:(r,l)=>{const a=ri(r,2,15),d=ri(r,2,9),s=[0,1,2,3].map(i=>a+d*i);const c=a+d*4;return mcq(r,c,[c+d,c-1,c+1,c-d],L(l,`الفرق بين كل حدين ${d}، فالتالي ${c}`,`The common difference is ${d}, so the next term is ${c}`),L(l,`ما العدد التالي في النمط: ${s.join('، ')}، ؟`,`What is the next number in the pattern: ${s.join(', ')}, ?`));}},
 {id:'prime',topic:'numbers',diff:3,gen:(r,l)=>{const P=[11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97];const C=[21,27,33,39,45,49,51,55,57,63,65,69,75,77,81,87,91,93,95,99];const p=P[ri(r,0,P.length-1)];const w=shuffle(r,C).slice(0,3);return mcq(r,p,w,L(l,`${p} لا يقبل القسمة إلا على 1 ونفسه`,`${p} is divisible only by 1 and itself`),L(l,'أي الأعداد التالية عدد أولي؟','Which of the following is a prime number?'));}},
 {id:'text',topic:'essay',diff:2,gen:(r,l)=>{const t=TEXTS[ri(r,0,TEXTS.length-1)];const k=l==='en'?t.ke:t.k;return{type:'TEXT',text:l==='en'?t.en:t.ar,correct:'',keywords:k,explain:L(l,'تُقيَّم تلقائيًا بالكلمات المفتاحية: ','Auto-graded by keywords: ')+k.join(l==='en'?', ':'، ')};}}
];
const byId=Object.fromEntries(T.map(t=>[t.id,t]));
function gen(tid,seed,lang){const t=byId[tid];const q=t.gen(rng(seed),lang==='en'?'en':'ar');q.tid=tid;q.topic=t.topic;return q;}
function norm(s){return String(s==null?'':s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.').replace(/،/g,'.').replace(/\s+/g,' ').trim();}
function score(q,ans){
  if(ans==null||String(ans).trim()==='')return 0;
  if(q.type==='MCQ')return norm(ans).toLowerCase()===norm(q.correct).toLowerCase()?1:0;
  if(q.type==='NUM'){const a=parseFloat(norm(ans)),c=parseFloat(norm(q.correct));if(!isFinite(a))return 0;return Math.abs(a-c)<=Math.max(0.011,Math.abs(c)*0.0001)?1:0;}
  const n=norm(ans).toLowerCase();const hit=q.keywords.filter(k=>n.includes(k.toLowerCase())).length;return Math.min(1,hit/2)*(n.length>=15?1:0.5);
}
function examQs(exam,sid){const out=[];let i=0;const lang=exam.lang||'ar';
 for(const it of exam.items){
  if(it.custom){const c=it.custom;const r=rng(hash(exam.id+'|'+sid+'|'+(i++)+'|c'+c.id));
   out.push({tid:'custom',type:c.type,topic:c.topic||'custom',text:c.text,options:c.type==='MCQ'?shuffle(r,c.options):null,correct:String(c.correct),explain:c.explain||'',custom:true});continue;}
  for(let c=0;c<it.count;c++){out.push(gen(it.tid,hash(exam.id+'|'+sid+'|'+(i++)+'|'+it.tid),lang));}}
 return out;}
function publicQ(q){return{tid:q.tid,type:q.type,topic:q.topic,text:q.text,options:q.options||null};}
const sameAns=(a,b)=>{const x=norm(a),y=norm(b);if(!x||!y)return false;const nx=parseFloat(x),ny=parseFloat(y);return isFinite(nx)&&isFinite(ny)?Math.abs(nx-ny)<0.011:x.toLowerCase()===y.toLowerCase();};
function similarity(exam,subs){
  const FLAG=0.4;const res=[];
  const data=subs.map(s=>({s,qs:examQs(exam,s.sid)}));
  for(let i=0;i<data.length;i++)for(let j=i+1;j<data.length;j++){
    const A=data[i],B=data[j];const n=Math.min(A.qs.length,B.qs.length);if(!n)continue;
    let copied=0,wrong=0;const detail=[];
    for(let k=0;k<n;k++){
      const qa=A.qs[k],qb=B.qs[k];if(qa.type==='TEXT')continue;
      const aa=A.s.answers[k],ab=B.s.answers[k];if(!aa||!ab)continue;
      const aCorrect=score(qa,aa)===1,bCorrect=score(qb,ab)===1;
      const diffKey=!sameAns(qa.correct,qb.correct);
      if(diffKey&&sameAns(aa,qb.correct)&&!aCorrect){copied++;detail.push({q:k+1,kind:'copy'});}
      else if(diffKey&&sameAns(ab,qa.correct)&&!bCorrect){copied++;detail.push({q:k+1,kind:'copy'});}
      else if(sameAns(aa,ab)&&!aCorrect&&!bCorrect){wrong++;detail.push({q:k+1,kind:'wrong'});}
    }
    const sc=Math.min(1,(copied+wrong*0.7)/Math.max(1,n));
    res.push({a:A.s.sid,b:B.s.sid,score:sc,copied,wrong,flagged:sc>=FLAG&&(copied+wrong)>=2,detail});
  }
  return res.sort((x,y)=>y.score-x.score);
}
module.exports={T,byId,gen,score,examQs,publicQ,similarity,hash,rng,norm};
