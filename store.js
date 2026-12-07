'use strict';
// Persistence: Postgres (DATABASE_URL) when available, otherwise a JSON file. Whole DB is one JSON document.
const fs=require('fs'),path=require('path');
const FILE=path.join(process.env.DATA_DIR||__dirname,'data.json');
let pool=null,mode='file';
async function init(def){
  let db=def;
  const url=process.env.DATABASE_URL;
  if(url){
    try{
      const {Pool}=require('pg');
      pool=new Pool({connectionString:url,ssl:/\.render\.com|sslmode=require/.test(url)?{rejectUnauthorized:false}:false,max:3,connectionTimeoutMillis:8000});
      await pool.query('create table if not exists kv(id int primary key, data jsonb not null, updated timestamptz default now())');
      const r=await pool.query('select data from kv where id=1');
      if(r.rows[0])db=Object.assign(db,r.rows[0].data);else await pool.query('insert into kv(id,data) values(1,$1)',[JSON.stringify(db)]);
      mode='postgres';console.log('store: postgres');return db;
    }catch(e){console.error('postgres unavailable, using file:',e.message);pool=null;}
  }
  try{db=Object.assign(db,JSON.parse(fs.readFileSync(FILE,'utf8')));}catch(e){}
  console.log('store: file');return db;
}
let tmr=null,busy=false,dirty=false;
function save(db){dirty=true;if(tmr)return;tmr=setTimeout(async function run(){tmr=null;if(busy){tmr=setTimeout(run,300);return;}busy=true;dirty=false;
  try{if(pool)await pool.query('update kv set data=$1,updated=now() where id=1',[JSON.stringify(db)]);else{fs.writeFileSync(FILE+'.tmp',JSON.stringify(db));fs.renameSync(FILE+'.tmp',FILE);}}
  catch(e){console.error('save failed',e.message);}busy=false;if(dirty)save(db);},400);}
module.exports={init,save,mode:()=>mode};
