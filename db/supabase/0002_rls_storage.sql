-- Jen pro Supabase (spustit po 0001_core.sql). Potřebuje auth.uid() a role anon/authenticated.
-- Zápisy z veřejného webu (poptávka, hlídací pes) jdou přes server se service_role klíčem,
-- anon proto nemá nikde právo zápisu.
begin;

create function app_role() returns text
  language sql stable security definer set search_path = public as
$$ select role from app_users where auth_user_id = auth.uid() and active $$;

create function app_user_id() returns uuid
  language sql stable security definer set search_path = public as
$$ select id from app_users where auth_user_id = auth.uid() and active $$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy admin_all on public.%I for all to authenticated
         using (app_role() = ''admin'') with check (app_role() = ''admin'')', t);
  end loop;
end $$;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- Veřejnost: jen vybrané sloupce zveřejněných nabídek.
grant select (id, ref_code, slug, offer_type, category, subtype, status, title, summary, description,
  price_czk, price_note, fees_czk, deposit_czk, region, city, district, public_lat, public_lng,
  usable_area, plot_area, floor, floors_total, ownership, construction, condition, energy_class,
  energy_note, furnished, has_balcony, has_terrace, has_loggia, has_cellar, has_garage, has_parking,
  has_elevator, has_garden, has_pool, pets_allowed, available_from, featured, broker_id, published_at)
  on properties to anon;
grant select on public_listings to anon;
create policy public_read on properties for select to anon
  using (status in ('published','reserved'));

grant select on property_media to anon;
create policy public_read on property_media for select to anon
  using (exists (select 1 from properties p
                 where p.id = property_id and p.status in ('published','reserved')));

grant select (id, branch_id, role, first_name, last_name, email, phone, position, bio,
  avatar_path, active) on app_users to anon;
create policy public_read on app_users for select to anon using (active and role = 'broker');

grant select on branches, faqs, posts, testimonials to anon;
create policy public_read on branches for select to anon using (true);
create policy public_read on faqs for select to anon using (true);
create policy public_read on posts for select to anon
  using (published_at is not null and published_at <= now());
create policy public_read on testimonials for select to anon using (published);

-- Zaměstnanci: společné čtení provozních dat.
do $$
declare t text;
begin
  foreach t in array array['branches','app_users','properties','property_media',
    'property_price_history','calendar_events','event_attendees','contract_templates','portals',
    'portal_publications','portal_stats_daily','posts','testimonials','faqs','settings'] loop
    execute format(
      'create policy staff_read on public.%I for select to authenticated
         using (app_role() in (''broker'',''assistant''))', t);
  end loop;
end $$;

-- Makléř zapisuje jen do svého.
create policy broker_write on properties for all to authenticated
  using (app_role() = 'broker' and broker_id = app_user_id())
  with check (app_role() = 'broker' and broker_id = app_user_id());

do $$
declare t text;
begin
  foreach t in array array['property_media','property_price_history'] loop
    execute format(
      'create policy broker_write on public.%I for all to authenticated
         using (app_role() = ''broker'' and exists (select 1 from properties p
                where p.id = property_id and p.broker_id = app_user_id()))
         with check (app_role() = ''broker'' and exists (select 1 from properties p
                where p.id = property_id and p.broker_id = app_user_id()))', t);
  end loop;
end $$;

create policy own_or_assistant on contacts for all to authenticated
  using (app_role() = 'assistant' or (app_role() = 'broker' and owner_user_id = app_user_id()))
  with check (app_role() = 'assistant' or (app_role() = 'broker' and owner_user_id = app_user_id()));

-- Makléř vidí i cizí kontakt, pokud s ním pracuje (jeho poptávka, obchod nebo prohlídka).
create policy broker_linked_read on contacts for select to authenticated
  using (app_role() = 'broker' and (
    exists (select 1 from inquiries i
            where i.contact_id = contacts.id and i.assigned_to = app_user_id())
    or exists (select 1 from deals d where d.broker_id = app_user_id()
               and contacts.id in (d.seller_contact_id, d.buyer_contact_id))
    or exists (select 1 from event_attendees a join calendar_events e on e.id = a.event_id
               where a.contact_id = contacts.id and e.broker_id = app_user_id())));

create policy own_feed on calendar_feeds for all to authenticated
  using (user_id = app_user_id()) with check (user_id = app_user_id());

create policy own_or_assistant on demands for all to authenticated
  using (app_role() = 'assistant' or (app_role() = 'broker' and broker_id = app_user_id()))
  with check (app_role() = 'assistant' or (app_role() = 'broker' and broker_id = app_user_id()));

-- Makléř nepřiřazenou poptávku vidí a může si ji vzít, ale nesmaže ji.
create policy assistant_all on inquiries for all to authenticated
  using (app_role() = 'assistant') with check (app_role() = 'assistant');
create policy broker_read on inquiries for select to authenticated
  using (app_role() = 'broker' and (assigned_to = app_user_id() or assigned_to is null));
create policy broker_insert on inquiries for insert to authenticated
  with check (app_role() = 'broker' and assigned_to = app_user_id());
create policy broker_update on inquiries for update to authenticated
  using (app_role() = 'broker' and (assigned_to = app_user_id() or assigned_to is null))
  with check (app_role() = 'broker' and assigned_to = app_user_id());

create policy own_deals on deals for all to authenticated
  using (app_role() = 'broker' and broker_id = app_user_id())
  with check (app_role() = 'broker' and broker_id = app_user_id());

create policy own_events on calendar_events for all to authenticated
  using (app_role() = 'assistant' or (app_role() = 'broker' and broker_id = app_user_id()))
  with check (app_role() = 'assistant' or (app_role() = 'broker' and broker_id = app_user_id()));

create policy event_owner on event_attendees for all to authenticated
  using (app_role() = 'assistant' or exists (select 1 from calendar_events e
         where e.id = event_id and e.broker_id = app_user_id()))
  with check (app_role() = 'assistant' or exists (select 1 from calendar_events e
         where e.id = event_id and e.broker_id = app_user_id()));

create policy own_tasks on tasks for all to authenticated
  using (app_role() in ('broker','assistant')
         and (assignee_id = app_user_id() or created_by = app_user_id()))
  with check (app_role() in ('broker','assistant')
         and (assignee_id = app_user_id() or created_by = app_user_id()));

create policy own_activities on activities for all to authenticated
  using (app_role() = 'assistant' or (app_role() = 'broker' and (user_id = app_user_id()
         or exists (select 1 from properties p
                    where p.id = property_id and p.broker_id = app_user_id()))))
  with check (app_role() in ('broker','assistant') and user_id = app_user_id());

create policy own_contracts on contracts for all to authenticated
  using (app_role() = 'assistant' or (app_role() = 'broker' and (created_by = app_user_id()
         or exists (select 1 from deals d where d.id = deal_id and d.broker_id = app_user_id()))))
  with check (app_role() = 'assistant' or (app_role() = 'broker' and (created_by = app_user_id()
         or exists (select 1 from deals d where d.id = deal_id and d.broker_id = app_user_id()))));

-- Asistentka smlouvy připravuje, obchodní případy jen čte.
create policy assistant_read on deals for select to authenticated using (app_role() = 'assistant');

-- Kdo vidí smlouvu (RLS na contracts), vidí i podepisující a průběh podpisu.
do $$
declare t text;
begin
  foreach t in array array['contract_parties','signature_requests'] loop
    execute format(
      'create policy contract_access on public.%I for all to authenticated
         using (exists (select 1 from contracts c where c.id = contract_id))
         with check (exists (select 1 from contracts c where c.id = contract_id))', t);
  end loop;
end $$;
create policy contract_access_read on signature_events for select to authenticated
  using (exists (select 1 from signature_requests r where r.id = request_id));

create policy broker_documents on documents for all to authenticated
  using (app_role() = 'broker' and (uploaded_by = app_user_id()
         or exists (select 1 from properties p
                    where p.id = property_id and p.broker_id = app_user_id())
         or exists (select 1 from contracts c where c.id = contract_id)))
  with check (app_role() = 'broker' and uploaded_by = app_user_id());
create policy assistant_documents on documents for all to authenticated
  using (app_role() = 'assistant' and kind <> 'id_copy')
  with check (app_role() = 'assistant' and kind <> 'id_copy');

create policy own_aml on aml_checks for all to authenticated
  using (app_role() = 'broker' and exists (select 1 from contacts c
         where c.id = contact_id and c.owner_user_id = app_user_id()))
  with check (app_role() = 'broker' and performed_by = app_user_id() and exists
         (select 1 from contacts c where c.id = contact_id and c.owner_user_id = app_user_id()));

-- Storage: veřejné fotky, neveřejné dokumenty. Přeskočí se mimo Supabase.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values
      ('property-media', 'property-media', true),
      ('documents', 'documents', false)
    on conflict (id) do nothing;

    execute $p$create policy staff_media on storage.objects for all to authenticated
      using (bucket_id = 'property-media' and public.app_role() is not null)
      with check (bucket_id = 'property-media' and public.app_role() is not null)$p$;
    execute $p$create policy own_documents on storage.objects for all to authenticated
      using (bucket_id = 'documents'
             and (public.app_role() = 'admin' or owner_id = auth.uid()::text))
      with check (bucket_id = 'documents' and public.app_role() is not null)$p$;
  end if;
end $$;

commit;
