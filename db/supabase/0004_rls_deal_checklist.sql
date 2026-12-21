-- RLS pro kontrolní seznam obchodu (spustit po 0003_deal_checklist.sql a 0002_rls_storage.sql).
alter table deal_checklist_items enable row level security;

create policy admin_all on deal_checklist_items for all to authenticated
  using (app_role() = 'admin') with check (app_role() = 'admin');
-- Makléř u svých obchodů, asistentka jen čte (stejně jako deals).
create policy own_deals on deal_checklist_items for all to authenticated
  using (exists (select 1 from deals d where d.id = deal_id and d.broker_id = app_user_id() and app_role() = 'broker'))
  with check (exists (select 1 from deals d where d.id = deal_id and d.broker_id = app_user_id() and app_role() = 'broker'));
create policy assistant_read on deal_checklist_items for select to authenticated using (app_role() = 'assistant');
