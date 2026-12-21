-- Kontrolní seznam obchodu: co je u zakázky hotové (LV, PENB, rezervace, kupní smlouva,
-- úschova, katastr, předání). Řádek existuje jen u odškrtnutých nebo poznámkou doplněných bodů.
begin;

create table deal_checklist_items (
  deal_id uuid not null references deals(id) on delete cascade,
  item text not null check (item in
    ('ownership_extract','penb','reservation','purchase_contract','escrow','cadastre','handover')),
  done_at timestamptz,
  done_by uuid references app_users(id),
  note text,
  primary key (deal_id, item)
);

commit;
