-- Neue Nachtpreise für Anreisen ab 01.01.2027.
-- Bestehende Buchungen speichern ihren Preis selbst und bleiben unverändert.
-- Einmalig im SQL-Editor ausführen.

begin;

alter table public.houses
  add column next_price_per_night numeric(10,2) check (next_price_per_night >= 0),
  add column next_price_from date,
  add constraint houses_next_price_complete check ((next_price_per_night is null) = (next_price_from is null));

do $$
declare v_count integer;
begin
  update public.houses h set next_price_per_night = p.price, next_price_from = date '2027-01-01'
  from (values ('Dalarna', 85), ('Lönneberga', 85), ('Lappland', 65), ('Småland', 95), ('Värmland', 75)) as p(name, price)
  where h.name = p.name;
  get diagnostics v_count = row_count;
  -- Bei einer Neueinrichtung ist die Tabelle noch leer, die Preise kommen dann mit den Daten.
  if v_count <> 5 and exists (select 1 from public.houses) then
    raise exception 'Nur % von 5 Häusern gefunden, es wurde nichts geändert.', v_count;
  end if;
end $$;

-- Freigabe einer Anfrage: Preis nach Anreisedatum
create or replace function public.accept_request(p_id bigint)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  r public.requests;
  v_booking bigint;
begin
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'Anfrage nicht gefunden'; end if;
  if r.status <> 'new' then raise exception 'Die Anfrage wurde bereits bearbeitet.'; end if;

  insert into public.bookings (house_id, status, check_in, check_out, guest_last_name,
    guest_first_name, guest_email, guest_phone, guest_count, dog_count, price_per_night, notes)
  select r.house_id, 'reservation', r.check_in, r.check_out, r.guest_last_name, r.guest_first_name,
    r.guest_email, r.guest_phone, r.guest_count, r.dog_count,
    case when r.check_in >= h.next_price_from then h.next_price_per_night else h.price_per_night end, null
  from public.houses h where h.id = r.house_id
  returning id into v_booking;

  update public.requests set status = 'accepted', booking_id = v_booking, decided_at = now() where id = p_id;
  return v_booking;
end $$;

commit;

select name, price_per_night as bis_2026, next_price_per_night as ab_2027 from public.houses order by sort_order;
