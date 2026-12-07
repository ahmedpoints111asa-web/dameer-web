'use strict';
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const ri=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const fmt=v=>{const x=Math.round(v*100)/100;return String(x);};
function shuffle(r,arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function mcq(r,correct,wrongs,explain,text){
  const set=[String(correct)];for(const w of wrongs){const s=String(w);if(!set.includes(s))set.push(s);}
  let k=1;while(set.length<4){const s=String(Number(correct)+k*(k%2?1:-1)*ri(r,1,3));if(!set.includes(s))set.push(s);k++;}
  return{text,type:'MCQ',options:shuffle(r,set.slice(0,4)),correct:String(correct),explain};
}
const TEXTS=[
 {q:'اشرح بجملتين: لماذا نحتاج إلى الأمانة في الامتحانات؟',k:['ثقة','عدل','نزاهة','جهد','أمانة','حق']},
 {q:'ما الفرق بين السرعة والمسافة؟ اكتب جملتين.',k:['زمن','وقت','تقطع','المسافة','السرعة','ساعة']},
 {q:'عرّف النسبة المئوية بكلماتك.',k:['مئة','100','جزء','من','كسر']},
 {q:'لماذا تهمّ مراجعة الإجابة قبل التسليم؟',k:['خطأ','أخطاء','تصحيح','مراجعة','دقة','تأكد']}
];
const T=[
 {id:'speed',topic:'السرعة والمسافة',diff:1,gen:r=>{const v=ri(r,40,120),t=ri(r,2,6);return{type:'NUM',text:`تسير سيارة بسرعة ${v} كم/س لمدة ${t} ساعات. ما المسافة بالكيلومتر؟`,correct:fmt(v*t),explain:`المسافة = السرعة × الزمن = ${v} × ${t} = ${v*t}`};}},
 {id:'rect',topic:'المساحة',diff:1,gen:r=>{const a=ri(r,4,25),b=ri(r,3,20);return{type:'NUM',text:`مستطيل طوله ${a} سم وعرضه ${b} سم. ما مساحته بالسنتيمتر المربع؟`,correct:fmt(a*b),explain:`المساحة = الطول × العرض = ${a} × ${b} = ${a*b}`};}},
 {id:'pct',topic:'النسبة المئوية',diff:1,gen:r=>{const p=ri(r,1,19)*5,n=ri(r,2,40)*20;return{type:'NUM',text:`احسب ${p}% من ${n}.`,correct:fmt(n*p/100),explain:`${n} × ${p} ÷ 100 = ${fmt(n*p/100)}`};}},
 {id:'avg',topic:'المتوسط',diff:1,gen:r=>{const a=[ri(r,10,50),ri(r,10,50),ri(r,10,50),ri(r,10,50)];const s=a.reduce((x,y)=>x+y,0);const m=ri(r,0,0);return{type:'NUM',text:`ما متوسط الأعداد: ${a.join('، ')}؟ (قرّب لأقرب منزلتين عشريتين إن لزم)`,correct:fmt(s/4),explain:`المجموع ${s} ÷ 4 = ${fmt(s/4)}`};}},
 {id:'lin',topic:'المعادلات',diff:2,gen:r=>{const a=ri(r,2,9),x=ri(r,2,15),b=ri(r,1,20);return{type:'NUM',text:`حل المعادلة: ${a}س + ${b} = ${a*x+b}. ما قيمة س؟`,correct:String(x),explain:`${a}س = ${a*x+b} − ${b} = ${a*x}، إذن س = ${x}`};}},
 {id:'tri',topic:'المساحة',diff:2,gen:r=>{const b=ri(r,4,30)*2,h=ri(r,3,25);return{type:'NUM',text:`مثلث قاعدته ${b} سم وارتفاعه ${h} سم. ما مساحته؟`,correct:fmt(b*h/2),explain:`½ × ${b} × ${h} = ${fmt(b*h/2)}`};}},
 {id:'disc',topic:'النسبة المئوية',diff:2,gen:r=>{const p=ri(r,2,15)*100,d=ri(r,1,8)*5;return{type:'NUM',text:`سعر سلعة ${p} ريال وعليها خصم ${d}%. ما السعر بعد الخصم؟`,correct:fmt(p-p*d/100),explain:`الخصم = ${fmt(p*d/100)}، السعر النهائي = ${fmt(p-p*d/100)}`};}},
 {id:'interest',topic:'النسبة المئوية',diff:3,gen:r=>{const p=ri(r,5,50)*100,rate=ri(r,2,10),y=ri(r,2,5);return{type:'NUM',text:`استثمر رجل ${p} ريالًا بربح بسيط ${rate}% سنويًا لمدة ${y} سنوات. كم الربح الكلي؟`,correct:fmt(p*rate*y/100),explain:`الربح = ${p} × ${rate}% × ${y} = ${fmt(p*rate*y/100)}`};}},
 {id:'sq',topic:'الجبر',diff:1,gen:r=>{const n=ri(r,6,19);return mcq(r,n*n,[n*n+n,n*n-n,n*2,(n+1)*(n+1)],`${n}² = ${n*n}`,`ما قيمة ${n}²؟`);}},
 {id:'seq',topic:'الأنماط',diff:2,gen:r=>{const a=ri(r,2,15),d=ri(r,2,9),s=[0,1,2,3].map(i=>a+d*i);const c=a+d*4;return mcq(r,c,[c+d,c-1,c+1,c-d],`الفرق بين كل حدين ${d}، فالتالي ${c}`,`ما العدد التالي في النمط: ${s.join('، ')}، ؟`);}},
 {id:'prime',topic:'الأعداد',diff:3,gen:r=>{const P=[11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97];const C=[21,27,33,39,45,49,51,55,57,63,65,69,75,77,81,87,91,93,95,99];const p=P[ri(r,0,P.length-1)];const w=shuffle(r,C).slice(0,3);return mcq(r,p,w,`${p} لا يقبل القسمة إلا على 1 ونفسه`,`أي الأعداد التالية عدد أولي؟`);}},
 {id:'text',topic:'أسئلة مقالية',diff:2,gen:r=>{const t=TEXTS[ri(r,0,TEXTS.length-1)];return{type:'TEXT',text:t.q,correct:'',keywords:t.k,explain:'تُقيَّم تلقائيًا بالكلمات المفتاحية: '+t.k.join('، ')};}}
];
const byId=Object.fromEntries(T.map(t=>[t.id,t]));
function gen(tid,seed){const t=byId[tid];const q=t.gen(rng(seed));q.tid=tid;q.topic=t.topic;return q;}
function norm(s){return String(s==null?'':s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.').replace(/،/g,'.').replace(/\s+/g,' ').trim();}
function score(q,ans){
  if(ans==null||String(ans).trim()==='')return 0;
  if(q.type==='MCQ')return norm(ans)===norm(q.correct)?1:0;
  if(q.type==='NUM'){const a=parseFloat(norm(ans)),c=parseFloat(q.correct);if(!isFinite(a))return 0;return Math.abs(a-c)<=Math.max(0.011,Math.abs(c)*0.0001)?1:0;}
  const n=norm(ans);const hit=q.keywords.filter(k=>n.includes(k)).length;return Math.min(1,hit/2)*(n.length>=15?1:0.5);
}
function examQs(exam,sid){const out=[];let i=0;for(const it of exam.items){for(let c=0;c<it.count;c++){out.push(gen(it.tid,hash(exam.id+'|'+sid+'|'+(i++)+'|'+it.tid)));}}return out;}
function publicQ(q){return{tid:q.tid,type:q.type,topic:q.topic,text:q.text,options:q.options||null};}
const sameAns=(a,b)=>{const x=norm(a),y=norm(b);if(!x||!y)return false;const nx=parseFloat(x),ny=parseFloat(y);return isFinite(nx)&&isFinite(ny)?Math.abs(nx-ny)<0.011:x===y;};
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
      // A's answer equals B's key where the keys differ (different numbers per student)
      const diffKey=!sameAns(qa.correct,qb.correct);
      if(diffKey&&sameAns(aa,qb.correct)&&!aCorrect){copied++;detail.push({q:k+1,kind:'نسخ إجابة الزميل (تطابق مفتاح الآخر)'});}
      else if(diffKey&&sameAns(ab,qa.correct)&&!bCorrect){copied++;detail.push({q:k+1,kind:'نسخ إجابة الزميل (تطابق مفتاح الآخر)'});}
      else if(sameAns(aa,ab)&&!aCorrect&&!bCorrect){wrong++;detail.push({q:k+1,kind:'نفس الإجابة الخاطئة'});}
    }
    const sc=Math.min(1,(copied+wrong*0.7)/Math.max(1,n));
    res.push({a:A.s.sid,b:B.s.sid,score:sc,copied,wrong,flagged:sc>=FLAG&&(copied+wrong)>=2,detail});
  }
  return res.sort((x,y)=>y.score-x.score);
}
module.exports={T,byId,gen,score,examQs,publicQ,similarity,hash,rng,norm};
