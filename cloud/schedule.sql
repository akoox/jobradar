-- Server-side jobs run even when the owner's computer is off.
-- Credentials are read from Vault at execution time, not written into cron SQL.
-- A second check avoids missing a whole six-hour window when the previous
-- source lease expires seconds after the first scheduled check.
-- The source TTL still prevents fetching either provider early.
select cron.schedule('jobradar-refresh','15,20 */6 * * *',$schedule$
  select net.http_post(
    url:='https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/refresh',
    headers:=jsonb_build_object('Content-Type','application/json','X-Jobradar-Secret',(select decrypted_secret from vault.decrypted_secrets where name='jobradar_cron')),
    body:=jsonb_build_object('source',source_index),timeout_milliseconds:=120000)
  from generate_series(0,coalesce((select value::integer from public.jobradar_meta where key='source-count'),10)-1) source_index;
$schedule$);
select cron.schedule('jobradar-imports','* * * * *',$schedule$
  select net.http_post(
    url:='https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/ingest',
    headers:=jsonb_build_object('Content-Type','application/json','X-Jobradar-Secret',(select decrypted_secret from vault.decrypted_secrets where name='jobradar_cron')),
    body:=jsonb_build_object('batchId',id),timeout_milliseconds:=120000)
  from public.jobradar_imports where processed_jobs is null order by created_at,id limit 40;
$schedule$);
select cron.schedule('jobradar-updates','* * * * *',$schedule$
  select net.http_post(
    url:='https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/process',
    headers:=jsonb_build_object('Content-Type','application/json','X-Jobradar-Secret',(select decrypted_secret from vault.decrypted_secrets where name='jobradar_cron')),
    body:=jsonb_build_object('updateId',update_id),timeout_milliseconds:=120000)
  from public.jobradar_updates where not completed order by created_at,update_id limit 30;
$schedule$);
select cron.schedule('jobradar-alerts','* * * * *',$schedule$
  select net.http_post(
    url:='https://YOUR_PROJECT_REF.supabase.co/functions/v1/jobradar/alerts',
    headers:=jsonb_build_object('Content-Type','application/json','X-Jobradar-Secret',(select decrypted_secret from vault.decrypted_secrets where name='jobradar_cron')),
    body:=jsonb_build_object('userId',id),timeout_milliseconds:=120000)
  from public.jobradar_users where alerts order by id;
$schedule$);
select cron.schedule('jobradar-cleanup','35 3 * * *',$schedule$
  delete from public.jobradar_updates where completed and created_at<now()-interval '1 day';
  delete from public.jobradar_imports where created_at<now()-interval '2 days';
  delete from public.jobradar_leases where expires_at<now()-interval '1 day';
  delete from public.jobradar_sessions where expires_at<now();
$schedule$);
