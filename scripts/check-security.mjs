// Только вымышленные данные в PGlite. Запуск описан в docs/security.md.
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
  console.log("Hemme · Локальный PostgreSQL в PGlite · проверка перед публикацией");
  console.log("Две тестовые роли гостя, один администратор и анонимный сеанс. auth.uid() и auth.users воспроизведены локально. Сетевых запросов к Supabase нет.");
  await db.exec(`create role anon; create role authenticated; create role service_role;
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

  await role("authenticated",A);
  await sql("insert into public.guest_settings(preferences) values ($1)",[{first:"Гость"}]);
  await sql("insert into public.trip_progress(booking_id,stage) values ($1,'before')",[id]);
  await sql("insert into public.trip_messages(booking_id,body) values ($1,'Привет')",[id]);
  const settings="select preferences->>'first' as name from public.guest_settings";
  const chat="select body from public.trip_messages";
  const stage="select stage from public.trip_progress";
  await check("Профиль гостя доступен ему самому",settings,[],[{name:"Гость"}]);
  await check("Владелец видит свою переписку",chat,[],[{body:"Привет"}]);
  await check("Владелец видит состояние поездки",stage,[],[{stage:"before"}]);
  await role("authenticated",B);
  await check("Профиль А скрыт от Б",settings,[],[]);
  await check("Чат А скрыт от Б",chat,[],[]);
  await check("Прогресс поездки А скрыт от Б",stage,[],[]);
  await sql(save.replace("'pine'","'forest'"),[1,null]);
  await check("Гость Б видит свою заявку второго объекта",list,[],[{status:"pending",adults:1}]);
  await role("authenticated",C);
  await check("Управляющий первым объектом видит только первую бронь",list,[],[{status:"approved",adults:3}]);
  await check("Управляющий видит чат подтверждённой брони своего объекта",chat,[],[{body:"Привет"}]);
  await check("Управляющий видит состояние подтверждённой поездки",stage,[],[{stage:"before"}]);
  await check("Полные настройки гостя закрыты от управляющего",settings,[],[]);
  await role("authenticated",A);
  const updatePrefs = "update public.guest_settings set preferences=$1";
  for (const prefs of [{role:"admin"},{first:1},{phone:"12"},{email:"bad"},{room:"z".repeat(121)},{demoDocument:"true"}]) {
    await assert.rejects(sql(updatePrefs,[prefs]), /hemme_preferences_fields/);
    count++;
  }
  await check("После отказов профиль не изменился", settings,[],[{name:"Гость"}]);
  await sql(updatePrefs,[{room:"я".repeat(120),phone:"+1 202 555 0101",email:"guest@example.invalid",demoDocument:false}]);
  await check("Сохранение на границе", "select length(preferences->>'room') as n from public.guest_settings",[],[{n:120}]);
  const take = "select public.hemme_take_recommendation() as ok";
  for(let i=0;i<7;i++) await check("Лимит подбора",take,[],[{ok:i<6}]);
  await role("authenticated",B);
  await check("Другой гость сохраняет свою квоту",take,[],[{ok:true}]);
  const sms="select public.hemme_take_sms($1,repeat('a',64),repeat('b',64),repeat($2,64)) as ok";
  for(const r of ["authenticated","anon"]) {
    await role(r,r==="anon"?"":A);
    await assert.rejects(sql(sms,["send","c"]), /permission denied/);
    await assert.rejects(sql("select * from hemme_private.windows"), /permission denied/);
    count+=2;
  }
  await role("service_role");
  const trySms=(title,op,want,proof="c")=>check(title,sms,[op,proof],[{ok:want}]);
  await trySms("Первая отправка","send",true);
  await trySms("Повтор в ту же минуту","send",false);
  await trySms("Другой браузер","verify",false,"d");
  for(let i=0;i<6;i++) await trySms("Попытка проверки","verify",i<5);
  await trySms("Один успешный вход","consume",true);
  await trySms("Повторное использование запрещено","consume",false);
  await db.exec("reset role");
  await db.exec("update hemme_private.windows set hits=array[now()-interval '2 minutes'] where bucket like 'cooldown:%'");
  await role("service_role");
  await trySms("Повтор после паузы","send",true);
  await db.exec("reset role");
  await db.exec("update hemme_private.challenges set expires=now()-interval '1 second'");
  await role("service_role");
  await trySms("Истёкший запрос","consume",false);
  const editZones = "insert into public.cabin_privacy(cabin_id,terrace) values ($1,$2) on conflict(cabin_id) do update set cabin_id=excluded.cabin_id, terrace=excluded.terrace returning terrace";
  const denied = 'new row violates row-level security policy for table "cabin_privacy"';
  await role("authenticated",C);
  await check("Владелец сохраняет видимость",editZones,["pine","visible"],[{terrace:"visible"}]);
  await check("Владелец меняет видимость",editZones,["pine","private"],[{terrace:"private"}]);
  await check("Чужой объект недоступен",editZones,["rock","private"],denied);
  await check("Нельзя перенести настройки на чужой объект","update public.cabin_privacy set cabin_id='rock'",[],denied);
  await role("authenticated",A);
  await check("Гость не меняет условия",editZones,["pine","visible"],denied);
  await role("anon");
  await check("Публичны только условия","select * from public.cabin_privacy",[],
    [{cabin_id:"pine",terrace:"private",tub:"unknown",bedroom:"unknown",yard:"unknown"}]);
  await check("Анонимный сеанс только читает",editZones,["pine","visible"],"permission denied for table cabin_privacy");
  console.log("\nПроверок пройдено —",count);
} finally {await db.close()}
