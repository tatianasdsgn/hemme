// Выполнить в отдельной папке с установленным @electric-sql/pglite 0.6.3.
// Аргумент — путь к чистой копии Hemme. Сеть и ключи не нужны.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const root = resolve(process.argv[2], "supabase");
const db = new PGlite();
const files = readdirSync(resolve(root,"migrations")).filter(f=>f.endsWith(".sql")).sort();
const A="10000000-0000-4000-8000-000000000001";
const B="10000000-0000-4000-8000-000000000002";
const C="10000000-0000-4000-8000-000000000003";
const sql = async (q, params=[]) => (await db.query(q,params)).rows;
let count=0;
async function role(name, uid="") {
  await db.exec("reset role");
  await sql("select set_config('hemme.test_id',$1,false)",[uid]);
  await db.exec("set role "+name);
}
async function check(title,q,params,expected) {
  let got;
  try {got=await sql(q,params)} catch(e){got=e.message}
  if(typeof expected==="string")assert.equal(got,expected);
  else assert.deepEqual(got,expected);
  count++;
  console.log("\n"+count+". "+title+"\n"+q+"\n"+JSON.stringify(params)+" → "+JSON.stringify(got));
}
try {
  console.log("Hemme · Локальный PostgreSQL в PGlite · 16 декабря 2026");
  console.log("Две тестовые роли гостя, один администратор и анонимный сеанс. auth.uid() и auth.users воспроизведены локально. Сетевых запросов к Supabase нет.");
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('hemme.test_id',true),'')::uuid $$;
    grant usage on schema auth to anon, authenticated;`);
  for(const file of files) {await db.exec(readFileSync(resolve(root,"migrations",file),"utf8")); console.log("OK",file)}
  await db.exec(readFileSync(resolve(root,"seed.sql"),"utf8"));
  await sql("insert into auth.users values ($1),($2),($3)",[A,B,C]);
  await sql("update public.profiles set role='admin' where id=$1",[C]);
  await sql("update public.properties set admin_id=$1 where name='Сосновый берег'",[C]);
  const list="select status, adults from public.bookings";
  const save="select public.hemme_save_request('pine',current_date+10,current_date+12,$1,0,'тест',$2,null) as id";
  const decide="select public.hemme_decide($1,'approved')";
  await role("anon");
  await check("Посетитель видит пустой календарь","select * from public.hemme_calendar()",[],[]);
  await check("Чужие заявки до входа закрыты",list,[],"permission denied for table bookings");
  await role("authenticated",A);
  await check("У нового гостя пока нет поездок",list,[],[]);
  await check("Нельзя назначить себя администратором","update public.profiles set role='admin' where id=auth.uid()",[],"permission denied for table profiles");
  await check("Ноль взрослых отклоняется функцией базы",save,[0,null],"INVALID_TRIP");
  const id=(await sql(save,[2,null]))[0].id;
  console.log("\nГость A создал заявку\n"+save+"\n[2,null] → "+id);
  await check("Гость А видит созданную заявку",list,[],[{status:"pending",adults:2}]);
  await check("Гость А исправляет число взрослых",save,[3,id],[{id}]);
  await role("authenticated",B);
  await check("Гость Б не видит заявку А",list,[],[]);
  await check("Гость Б не может изменить заявку А",save,[4,id],"REQUEST_UNAVAILABLE");
  await check("Гость Б не может подтвердить заявку А",decide,[id],"REQUEST_UNAVAILABLE");
  await role("authenticated",C);
  await check("Администратор видит изменения А",list,[],[{status:"pending",adults:3}]);
  await sql(decide,[id]);
  console.log("\nАдминистратор подтвердил заявку\n"+decide+"\n"+id);
  await role("authenticated",A);
  await check("Статус у гостя А изменился",list,[],[{status:"approved",adults:3}]);
  await check("Повторная заявка на эти ночи отклонена",save,[1,null],"DATES_TAKEN");
  await role("anon");
  await check("Без входа виден только занятый интервал","select cabin_id, check_in-current_date as arrival, check_out-current_date as departure from public.hemme_calendar()",[],[{cabin_id:"pine",arrival:10,departure:12}]);
  console.log("\nПроверок пройдено —",count);
} finally {await db.close()}
