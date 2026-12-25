#!/usr/bin/env python3
"""Wandelt ein Backup des alten Portals (SQLite) in ein Import-Skript für die neue Datenbank um.

Aufruf:  python3 scripts/sqlite_to_sql.py BACKUP.db ZIEL.sql [EXTRA-EINSTELLUNGEN.json]

Die Zieldatei enthält Gästedaten und gehört NICHT in dieses Repository.
"""
import json
import pathlib
import sqlite3
import sys

COLUMNS = {
    "houses": ["id", "name", "price_per_night", "sort_order"],
    "bookings": [
        "id", "house_id", "status", "check_in", "check_out", "guest_last_name",
        "guest_first_name", "guest_email", "guest_phone", "guest_street", "guest_zip",
        "guest_city", "guest_count", "dog_count", "price_per_night",
        "surcharge_first_night", "price_per_dog_night", "total_price", "notes",
        "deposit_received", "payment_received", "created_at", "updated_at"],
    "blocks": ["id", "house_id", "date_from", "date_to", "description", "created_at"],
    "settings": ["key", "value"],
}
BOOLEAN = {"deposit_received", "payment_received"}
UTC = {"created_at", "updated_at"}  # SQLite CURRENT_TIMESTAMP ist UTC


def literal(column, value):
    if value is None:
        return "null"
    if column in BOOLEAN:
        return "true" if value else "false"
    if column in UTC:
        value = f"{value}+00"
    if isinstance(value, (int, float)):
        return repr(value)
    return "'" + str(value).replace("'", "''") + "'"


def main():
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    source, target = map(pathlib.Path, sys.argv[1:3])
    if not source.is_file():
        sys.exit(f"Nicht gefunden: {source}")
    db = sqlite3.connect(f"{source.resolve().as_uri()}?mode=ro&immutable=1", uri=True)
    db.row_factory = sqlite3.Row
    extra = json.loads(pathlib.Path(sys.argv[3]).read_text("utf-8")) if len(sys.argv) == 4 else {}

    out = [
        "-- ENTHÄLT GÄSTEDATEN. Nicht weitergeben, nicht in ein Repository legen.",
        "-- Ersetzt den kompletten Datenbestand durch den Stand aus dem Backup.",
        "begin;",
        "set local standard_conforming_strings = on;",
        "alter table public.bookings disable trigger user;",
        "alter table public.blocks disable trigger user;",
        "alter table public.houses disable trigger user;",
        "alter table public.settings disable trigger user;",
        "delete from public.bookings; delete from public.blocks;",
        "delete from public.houses; delete from public.settings;",
    ]
    checks = []
    for table, columns in COLUMNS.items():
        rows = [dict(r) for r in db.execute(f"select {', '.join(columns)} from {table} order by 1")]
        if table == "settings":
            merged = {r["key"]: r["value"] for r in rows} | extra
            rows = [{"key": k, "value": v} for k, v in merged.items()]
        for row in rows:
            values = ", ".join(literal(c, row[c]) for c in columns)
            out.append(f"insert into public.{table} ({', '.join(columns)}) values ({values});")
        checks.append((table, len(rows)))
        print(f"{table}: {len(rows)}")
    total = db.execute("select coalesce(sum(total_price), 0) from bookings").fetchone()[0]

    for table in ("houses", "bookings", "blocks"):
        out.append(f"select setval(pg_get_serial_sequence('public.{table}', 'id'), "
                   f"(select coalesce(max(id), 0) + 1 from public.{table}), false);")
    # Bricht den gesamten Import ab, falls etwas fehlt.
    out.append("do $$ begin")
    for table, count in checks:
        out.append(f"  if (select count(*) from public.{table}) <> {count} then "
                   f"raise exception 'Import unvollständig: {table}'; end if;")
    out.append(f"  if (select coalesce(sum(total_price), 0) from public.bookings) <> {total} then "
               "raise exception 'Summe der Buchungen stimmt nicht'; end if;")
    out.append("end $$;")
    for table in COLUMNS:
        out.append(f"alter table public.{table} enable trigger user;")
    out += ["commit;",
            "select (select count(*) from public.bookings) as buchungen, "
            "(select count(*) from public.blocks) as sperrzeiten, "
            "(select sum(total_price) from public.bookings) as summe;"]
    target.write_text("\n".join(out) + "\n", "utf-8")
    target.chmod(0o600)


main()
