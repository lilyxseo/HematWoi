-- HematWoi: frontend memakai anon/publishable key + RLS.
-- Jalankan di SQL Editor proyek Supabase AKTIF (nqqchcrqttxgyyqjfqqu)
-- SEBELUM mengganti env Vercel VITE_SUPABASE_ANON_KEY dari service_role
-- menjadi anon key. Idempoten: aman dijalankan ulang.
-- Bot WhatsApp (Edge Function) memakai service_role server-side dan
-- tidak terpengaruh policy ini (service_role bypass RLS).

begin;

-- Helper admin: role di user_profiles. SECURITY DEFINER agar tidak
-- rekursif terhadap policy user_profiles itu sendiri.
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_profiles
    where id = auth.uid() and role = 'admin' and coalesce(is_active, true)
  );
$$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

-- Tabel keuangan milik user: hanya baris sendiri (user_id = auth.uid()).
-- Policy lama apa pun di tabel ini dibuang lalu dibuat ulang agar tidak
-- ada policy permisif (using true) yang tertinggal.
do $$
declare
  t text;
  p record;
  k "char";
  own_tables text[] := array[
    'transactions','categories','accounts','budgets','budgets_weekly',
    'budget_categories','weekly_budget_categories','budget_rules',
    'budget_changes','budget_activity','user_highlight_budgets',
    'debts','debt_payments','goals','goal_entries',
    'subscriptions','subscription_charges','subscription_skips',
    'wishlist_items','transaction_templates','merchants','receipts',
    'backups','salary_simulations','salary_simulation_items',
    'budget_sim_scenarios','budget_sim_items','app_sidebar_items'
  ];
begin
  foreach t in array own_tables loop
    if to_regclass('public.' || t) is null then
      raise notice 'skip, tabel tidak ada: %', t;
      continue;
    end if;
    select relkind into k from pg_class
      where oid = to_regclass('public.' || t);
    if k = 'v' then
      -- View (mis. budget_activity): tidak bisa RLS, pakai security_invoker
      -- agar RLS tabel dasarnya berlaku untuk pemanggil.
      execute format('alter view public.%I set (security_invoker = true)', t);
      execute format('revoke all on public.%I from anon', t);
      execute format('grant select on public.%I to authenticated', t);
      raise notice 'view ditangani security_invoker: %', t;
      continue;
    elsif k not in ('r','p') then
      raise notice 'skip, bukan tabel (relkind %): %', k, t;
      continue;
    end if;
    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t and column_name = 'user_id'
    ) then
      raise notice 'skip, tidak ada kolom user_id: %', t;
      continue;
    end if;
    execute format('alter table public.%I enable row level security', t);
    for p in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = t
    loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    -- app_sidebar_items: item bersama (user_id null) boleh dibaca user login,
    -- tulis hanya admin atau pemilik baris.
    if t = 'app_sidebar_items' then
      execute format(
        'create policy %I on public.%I for select to authenticated using (user_id is null or user_id = auth.uid() or public.is_app_admin())',
        t || '_select_own', t);
      execute format(
        'create policy %I on public.%I for all to authenticated using (user_id = auth.uid() or public.is_app_admin()) with check (user_id = auth.uid() or public.is_app_admin())',
        t || '_write_own', t);
    elsif t = 'categories' then
      -- Kategori bawaan bersama (user_id null) boleh dibaca, tidak boleh diubah.
      execute format(
        'create policy %I on public.%I for select to authenticated using (user_id is null or user_id = auth.uid())',
        t || '_select_own', t);
      execute format(
        'create policy %I on public.%I for insert to authenticated with check (user_id = auth.uid())',
        t || '_insert_own', t);
      execute format(
        'create policy %I on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
        t || '_update_own', t);
      execute format(
        'create policy %I on public.%I for delete to authenticated using (user_id = auth.uid())',
        t || '_delete_own', t);
    else
      execute format(
        'create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
        t || '_own', t);
    end if;
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- user_profiles / profiles: baris sendiri; admin boleh kelola semua profil
-- (fitur admin di frontend). Anon tidak dapat akses.
do $$
declare
  t text;
  p record;
  k "char";
begin
  foreach t in array array['user_profiles','profiles'] loop
    if to_regclass('public.' || t) is null then
      raise notice 'skip, tabel tidak ada: %', t;
      continue;
    end if;
    select relkind into k from pg_class
      where oid = to_regclass('public.' || t);
    if k not in ('r','p') then
      raise notice 'skip, bukan tabel (relkind %): %', k, t;
      continue;
    end if;
    execute format('alter table public.%I enable row level security', t);
    for p in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = t
    loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format(
      'create policy %I on public.%I for select to authenticated using (id = auth.uid() or public.is_app_admin())',
      t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (id = auth.uid() or public.is_app_admin())',
      t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (id = auth.uid() or public.is_app_admin()) with check (id = auth.uid() or public.is_app_admin())',
      t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_app_admin())',
      t || '_delete_admin', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- app_settings: branding/deskripsi boleh dibaca publik, tulis hanya admin.
do $$
declare p record; k "char";
begin
  select relkind into k from pg_class
    where oid = to_regclass('public.app_settings');
  if k in ('r','p') then
    alter table public.app_settings enable row level security;
    for p in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = 'app_settings'
    loop
      execute format('drop policy %I on public.app_settings', p.policyname);
    end loop;
    create policy app_settings_select on public.app_settings
      for select to anon, authenticated using (true);
    create policy app_settings_write_admin on public.app_settings
      for all to authenticated
      using (public.is_app_admin()) with check (public.is_app_admin());
    grant select on public.app_settings to anon, authenticated;
    grant insert, update, delete on public.app_settings to authenticated;
  end if;
end $$;

-- View yang dipakai frontend harus menghormati RLS pemanggil.
do $$
declare v text; k "char";
begin
  foreach v in array array[
    'v_budget_status_month','v_categories_budget','subscriptions_forecast_month','budget_activity'
  ] loop
    select relkind into k from pg_class
      where oid = to_regclass('public.' || v);
    if k = 'v' then
      execute format('alter view public.%I set (security_invoker = true)', v);
      execute format('revoke all on public.%I from anon', v);
      execute format('grant select on public.%I to authenticated', v);
    end if;
  end loop;
end $$;

commit;

-- Verifikasi setelah jalan (jalankan terpisah, hasilkan daftar policy):
-- select tablename, policyname, roles, cmd, qual, with_check
-- from pg_policies where schemaname = 'public' order by tablename, policyname;
-- select relname, relrowsecurity from pg_class
-- where relnamespace = 'public'::regnamespace and relkind = 'r'
-- order by relname;
