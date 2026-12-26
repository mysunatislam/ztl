-- FirstPass production design for Postgres 16+. The public demo does not use a database.
-- Times are UTC (timestamptz). The clinic's tz turns them into local days.
create extension if not exists pgcrypto;
create type plan_type as enum ('medicare_advantage','medicaid','employer','ny_state','marketplace');
create type app_role as enum ('coordinator','doctor','patient','steward','admin');
create type finding_result as enum ('met','not_met','not_found');
create type polarity as enum ('present','absent','possible','past');

create table clinics (id uuid primary key default gen_random_uuid(), name text not null, state char(2) not null, tz text not null, region text not null);
create table users (id uuid primary key, clinic_id uuid references clinics, role app_role not null, display_name text not null);
create table plans (id text primary key, name text not null, type plan_type not null, state char(2) not null);
create table policies (id text primary key, plan_id text not null references plans, code text not null, item text not null check (item in ('service','drug')), version text not null, source text not null, unique (plan_id, code, version));
create table criteria (policy_id text references policies, id text, name text not null, kind text not null, label text not null, threshold int, window_days int, waiver text, primary key (policy_id, id));
create table patients (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, alias text not null, lang text not null default 'en', user_id uuid references users);
create table coverages (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, patient_id uuid not null references patients, plan_id text not null references plans, active_from date not null, active_to date, in_network boolean not null, referral text not null, checked_at timestamptz);
create table rules (key text primary key, id text not null, plan_types plan_type[], item text not null, urgency text not null, kind text not null, value int, unit text, valid_from date not null, valid_to date, status text not null check (status in ('in_force','proposed')), citation text not null, url text not null, approved_by uuid references users);
create table cases (id text primary key, clinic_id uuid not null references clinics, patient_id uuid not null references patients, coverage_id uuid not null references coverages, code text not null, doctor_id uuid references users, urgency text not null default 'standard', status text not null default 'new', received_at timestamptz, due_at timestamptz, rule_key text references rules, visit_date date);
create table chart_lines (case_id text references cases, line_no int, clinic_id uuid not null references clinics, text text not null check (length(text) <= 2000), label text, polarity polarity, confidence real check (confidence between 0 and 1), primary key (case_id, line_no));
create table findings (case_id text references cases, criterion_id text, clinic_id uuid not null references clinics, result finding_result not null, line_no int, amount int, needed int, confirmed_by uuid references users, primary key (case_id, criterion_id),
  foreign key (case_id, line_no) references chart_lines (case_id, line_no),
  constraint met_needs_a_line check (result <> 'met' or line_no is not null),
  constraint not_found_has_no_line check (result <> 'not_found' or line_no is null));
create table letters (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, case_id text not null references cases, kind text not null, sentences jsonb not null, approved_by uuid references users, created_at timestamptz not null default now());
create table risk_scores (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, case_id text not null references cases, score real not null, band text not null, reasons jsonb not null, model_version text not null);
create table messages (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, case_id text not null references cases, recipient text not null, text text not null, status text not null default 'not_sent', approved_by uuid references users, constraint sent_needs_approval check (status = 'not_sent' or approved_by is not null));
create table escalations (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, case_id text not null references cases, step int not null check (step between 1 and 4), owner text not null, due_at timestamptz not null);
create table decisions (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, case_id text not null references cases, outcome text not null, reason text, notice_date date not null);
create table appeals (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, decision_id uuid not null references decisions, due_date date, letter_id uuid references letters, filed_at timestamptz);
create table attestations (id uuid primary key default gen_random_uuid(), clinic_id uuid not null references clinics, case_id text not null references cases, doctor_id uuid not null references users, statement text not null, at timestamptz not null default now());
create table audit_log (clinic_id uuid not null references clinics, seq bigint not null, at timestamptz not null default now(), actor text not null, action text not null, before text not null, after text not null, prev_hash char(64) not null, hash char(64) not null, primary key (clinic_id, seq));

create index on cases (clinic_id, status, due_at);
create index on chart_lines (clinic_id);

-- Row-level security. The API sets app.user_id, app.clinic_id and app.role from a verified session.
create function my_clinic() returns uuid language sql stable as $$ select nullif(current_setting('app.clinic_id', true), '')::uuid $$;
create function my_role() returns text language sql stable as $$ select coalesce(current_setting('app.role', true), '') $$;
create function my_user() returns uuid language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

do $$ declare t text; begin
  foreach t in array array['patients','coverages','cases','chart_lines','findings','letters','risk_scores','messages','escalations','decisions','appeals'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy staff_own_clinic on %I using (clinic_id = my_clinic() and my_role() in (''coordinator'',''doctor'')) with check (clinic_id = my_clinic() and my_role() in (''coordinator'',''doctor''))', t);
  end loop; end $$;
-- A patient reads only the status of their own cases.
create policy patient_own_case on cases for select using (my_role() = 'patient' and exists (select 1 from patients p where p.id = patient_id and p.user_id = my_user()));
create policy patient_self on patients for select using (my_role() = 'patient' and user_id = my_user());
-- Only a doctor attests, and only as themselves.
alter table attestations enable row level security; alter table attestations force row level security;
create policy staff_read_attestations on attestations for select using (clinic_id = my_clinic() and my_role() in ('coordinator','doctor'));
create policy doctor_attests on attestations for insert with check (clinic_id = my_clinic() and my_role() = 'doctor' and doctor_id = my_user());
-- Everyone reads rules; only a steward changes them.
alter table rules enable row level security; alter table rules force row level security;
create policy read_rules on rules for select using (true);
create policy steward_rules on rules for all using (my_role() = 'steward') with check (my_role() = 'steward');
-- The audit log can be added to and read, never edited or deleted.
alter table audit_log enable row level security; alter table audit_log force row level security;
create policy add_audit on audit_log for insert with check (clinic_id = my_clinic());
create policy read_audit on audit_log for select using (clinic_id = my_clinic() and my_role() in ('steward','admin'));
