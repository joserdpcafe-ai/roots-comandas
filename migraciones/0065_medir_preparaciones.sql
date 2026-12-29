-- 0065 · Medir preparaciones (idea del 29 dic 2026). BORRADOR: no se ha corrido. Espera el sí de Jose.
-- Qué hace:
--   1. app.prod_medidas: lo que entró y lo que se botó de cada insumo en una tanda («Lo que entró»).
--      No va en app.prod_usos: esa tabla es del porcionar (0064). Su `item` apunta al inventario (app.inv_items) y
--      29 de los 35 ingredientes de las sub-recetas no están ahí; además dueno_produccion lee una sola fila por tanda.
--   2. app.recetas_antes: la receta como estaba antes de cada «Pasar a la receta», para poder volver.
--   3. Funciones (toda escritura revisa el rol con app.puede):
--        prod_medir        cocina y barra   guarda lo que entró de una tanda suya, el mismo día
--        dueno_medidas     dueño            las 3 últimas tandas medidas, con rendimiento y costo de hoy
--        receta_pasar      dueño            pasa lo medido a la receta (solo si está firme), guarda la anterior
--        receta_volver     dueño            deja la receta como estaba antes del último paso
--   Las cuentas las hace la base. La pantalla solo muestra.
-- Nada de esto cambia un costo: lo que ya se vende cuesta igual hasta que el dueño toque «Pasar a la receta».

begin;

create table app.prod_medidas (
  id        uuid primary key default gen_random_uuid(),
  tanda     uuid not null references app.prod_tandas(id),
  insumo    text not null,                      -- clave de app.insumos, o de una sub-receta si `sub`
  sub       boolean not null default false,
  nombre    text not null,
  unidad    text not null,                      -- la del insumo: g, ml o und
  entro     numeric not null check (entro >= 0 and entro <= 100000),   -- lo que se pesó, antes de limpiar
  botado    numeric not null default 0 check (botado >= 0 and botado <= entro),  -- de eso, lo que se botó
  agregado  boolean not null default false,     -- no estaba en la receta
  perfil_id text not null,
  por       text not null,
  creada    timestamptz not null default now(),
  unique (tanda, insumo, sub)
);
create index prod_medidas_tanda on app.prod_medidas (tanda);
alter table app.prod_medidas enable row level security;   -- sin políticas: solo las funciones la tocan

create table app.recetas_antes (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null,
  clave     text not null,
  rinde     numeric,
  rinde_u   text,
  ing       jsonb not null,
  tandas    uuid[] not null,                    -- las tandas con que se reemplazó
  por       text not null,
  creada    timestamptz not null default now(),
  vuelta    timestamptz                         -- cuándo se volvió a esta
);
alter table app.recetas_antes enable row level security;

create or replace function app.prod_medidas_no_se_toca() returns trigger language plpgsql set search_path to 'app', 'extensions', 'public' as $$
begin
  if tg_op = 'DELETE' then raise exception 'prod_no_se_borra'; end if;
  raise exception 'prod_no_se_cambia';
end $$;
create trigger prod_medidas_no_se_toca before delete or update on app.prod_medidas for each row execute function app.prod_medidas_no_se_toca();

-- el precio de hoy de una línea: insumo → costo_unitario; sub-receta → su costo por unidad de app.costos()
create or replace function app.medida_costo(p_insumo text, p_sub boolean) returns numeric language sql stable set search_path to 'app', 'extensions', 'public' as $$
  select case when p_sub then (select (c.datos->>'c')::numeric from app.costos() c where c.clase = 'sub' and c.clave = p_insumo)
              else (select i.costo_unitario from app.insumos i where i.clave = p_insumo) end
$$;

-- la sub-receta que corresponde a una clave de producción («ZUMO DE LIMÓN» → «zumo de limon»)
create or replace function app.medida_receta(p_clave text) returns app.recetas language sql stable set search_path to 'app', 'extensions', 'public' as $$
  select r.* from app.recetas r where r.tipo = 'sub' and r.clave = app.taller_clave(p_clave)
$$;

-- una tanda medida, con todas sus cuentas. Costo con el precio de HOY de cada insumo.
--   rinde = salió ÷ veces que se hizo la receta (lo que va en recetas.rinde)
--   costo_u = Σ(entró × precio de hoy) ÷ salió     · aprovecha = salió ÷ Σ entró en g y ml (si sale en g o ml)
create or replace function app.medida_tanda(p_tanda uuid) returns jsonb language sql stable set search_path to 'app', 'extensions', 'public' as $$
  with t as (select * from app.prod_tandas where id = p_tanda),
  l as (select m.*, app.medida_costo(m.insumo, m.sub) cu from app.prod_medidas m where m.tanda = p_tanda),
  s as (select sum(l.entro * l.cu) costo, bool_and(l.cu is not null) ok,
               sum(l.entro) filter (where app.medida(l.unidad) in ('g', 'ml')) masa,
               sum(l.botado) filter (where app.medida(l.unidad) in ('g', 'ml')) bota from l)
  select jsonb_build_object(
    'id', t.id, 'h', t.hecha_en, 'por', t.por, 'tandas', t.tandas, 'salio', t.salio, 'u', t.unidad,
    'rinde', round(t.salio / t.tandas, 2),
    'costo', case when s.ok then round(s.costo) end,
    'costo_u', case when s.ok then round(s.costo / t.salio, 2) end,
    'aprovecha', case when app.medida(t.unidad) in ('g', 'ml') and s.masa > 0 then round(t.salio / s.masa, 3) end,
    'botado', s.bota,
    'falta_precio', (select coalesce(jsonb_agg(l.nombre), '[]'::jsonb) from l where l.cu is null),
    'lineas', (select coalesce(jsonb_agg(jsonb_build_object('n', l.nombre, 'k', l.insumo, 's', l.sub, 'u', l.unidad, 'entro', l.entro, 'botado', l.botado,
                                                            'agregado', l.agregado, 'precio', l.cu, 'costo', round(l.entro * l.cu)) order by l.agregado, l.nombre), '[]'::jsonb) from l))
  from t, s
$$;

-- las 3 últimas tandas medidas de una preparación, y si están firmes (10 % o menos entre la mayor y la menor)
create or replace function app.medida_firme(p_clave text) returns jsonb language sql stable set search_path to 'app', 'extensions', 'public' as $$
  with t as (select app.medida_tanda(x.id) j from app.prod_tandas x
              where x.clave = p_clave and not x.anulada and exists (select 1 from app.prod_medidas m where m.tanda = x.id)
              order by x.hecha_en desc, x.id limit 3),
  a as (select count(*) n, min((j->>'rinde')::numeric) r0, max((j->>'rinde')::numeric) r1,
               min((j->>'costo_u')::numeric) c0, max((j->>'costo_u')::numeric) c1, bool_and(j->>'costo_u' is not null) ok from t)
  select jsonb_build_object(
    'tandas', (select coalesce(jsonb_agg(j order by j->>'h' desc), '[]'::jsonb) from t),
    'dif_rinde', case when a.n > 0 and a.r0 > 0 then round((a.r1 - a.r0) / a.r0, 3) end,
    'dif_costo', case when a.n > 0 and a.ok and a.c0 > 0 then round((a.c1 - a.c0) / a.c0, 3) end,
    'firme', a.n = 3 and a.ok and a.r0 > 0 and a.c0 > 0 and (a.r1 - a.r0) / a.r0 <= 0.10 and (a.c1 - a.c0) / a.c0 <= 0.10)
  from a
$$;

-- cocina y barra: «Lo que entró». p_lineas = [{"k": clave, "s": es_sub, "entro": n, "botado": n}]
create or replace function public.prod_medir(p_token uuid, p_tanda uuid, p_lineas jsonb) returns jsonb
language plpgsql security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; t app.prod_tandas; r app.recetas; x jsonb; k text; s boolean; q numeric; b numeric; nom text; u text; n int := 0;
begin
  yo := app.puede(p_token, 'prod_medir');
  select * into t from app.prod_tandas where id = p_tanda;
  if not found or t.anulada then raise exception 'prod_no_existe'; end if;
  if exists (select 1 from app.prod_medidas where tanda = p_tanda) then return jsonb_build_object('id', p_tanda, 'repetido', true); end if;
  if t.perfil_id <> yo.id and coalesce(t.estacion, yo.rol) <> yo.rol then raise exception 'permiso'; end if;
  if not app.prod_hoy(t.creada) then raise exception 'prod_otro_dia'; end if;
  if exists (select 1 from app.prod_une z where z.clave = t.clave and z.activa) then raise exception 'prod_clave'; end if;  -- las porcionadas ya tienen su peso (0064)
  if jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 or jsonb_array_length(p_lineas) > 40 then raise exception 'medida_datos'; end if;
  r := app.medida_receta(t.clave);
  for x in select e.x from jsonb_array_elements(p_lineas) e(x) loop
    k := app.taller_clave(x->>'k'); s := coalesce((x->>'s')::boolean, false);
    q := (x->>'entro')::numeric; b := coalesce(nullif(x->>'botado', '')::numeric, 0);
    if q is null or q < 0 or q > 100000 or b < 0 or b > q then raise exception 'medida_datos'; end if;
    if s then select rr.nombre, rr.rinde_u into nom, u from app.recetas rr where rr.tipo = 'sub' and rr.clave = k;
    else select i.nombre, i.unidad into nom, u from app.insumos i where i.clave = k; end if;
    if nom is null then raise exception 'medida_insumo'; end if;
    insert into app.prod_medidas (tanda, insumo, sub, nombre, unidad, entro, botado, agregado, perfil_id, por)
    values (p_tanda, k, s, nom, coalesce(app.medida(u), ''), q, b,
            r.clave is null or not exists (select 1 from jsonb_array_elements(r.ing) g(y) where app.taller_clave(g.y->>'n') = k and coalesce(g.y->'s' = 'true'::jsonb, false) = s),
            yo.id, yo.nombre)
    on conflict (tanda, insumo, sub) do nothing;
    if q > 0 then n := n + 1; end if;
  end loop;
  if n = 0 then raise exception 'medida_vacia'; end if;
  return jsonb_build_object('id', p_tanda, 'repetido', false, 'lineas', n);
end $$;

-- el dueño: lo medido de cada preparación del catálogo
create or replace function public.dueno_medidas(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles;
begin
  yo := app.puede(p_token, 'dueno_medidas');
  return (select coalesce(jsonb_object_agg(c.clave, app.medida_firme(c.clave)
            || jsonb_build_object('receta', (select jsonb_build_object('rinde', r.rinde, 'u', r.rinde_u, 'ing', r.ing,
                                                   'costo_u', (select (z.datos->>'c')::numeric from app.costos() z where z.clase = 'sub' and z.clave = r.clave))
                                              from app.medida_receta(c.clave) r where r.clave is not null),
                                  'antes', (select count(*) from app.recetas_antes a where a.tipo = 'sub' and a.clave = app.taller_clave(c.clave) and a.vuelta is null))),
            '{}'::jsonb)
            from app.prod_catalogo() c
           where exists (select 1 from app.prod_tandas t join app.prod_medidas m on m.tanda = t.id where t.clave = c.clave and not t.anulada));
end $$;

-- el dueño pasa lo medido a la receta. Se vuelve a calcular aquí: si ya no está firme o cambiaron las tandas, no hace nada.
create or replace function public.receta_pasar(p_token uuid, p_clave text, p_tandas uuid[]) returns jsonb
language plpgsql security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; f jsonb; r app.recetas; ids uuid[]; L jsonb; ri numeric;
begin
  yo := app.puede(p_token, 'receta_pasar');
  r := app.medida_receta(p_clave);
  if r.clave is null then raise exception 'receta_no_existe'; end if;
  select * into r from app.recetas where tipo = 'sub' and clave = r.clave for update;
  f := app.medida_firme(p_clave);
  select array_agg((j->>'id')::uuid order by (j->>'id')) into ids from jsonb_array_elements(f->'tandas') j;
  if not coalesce((f->>'firme')::boolean, false) then raise exception 'medida_no_firme'; end if;
  if ids is distinct from (select array_agg(x order by x) from unnest(p_tandas) x) then raise exception 'medida_cambio'; end if;
  -- la receta nueva: por cada insumo, el promedio de lo que entró por receta; el rinde, el promedio de salió por receta
  select round(avg((j->>'rinde')::numeric), 1) into ri from jsonb_array_elements(f->'tandas') j;
  select jsonb_agg(jsonb_build_object('n', z.n, 'q', z.q, 'u', z.u) || case when z.s then '{"s": true}'::jsonb else '{}'::jsonb end order by z.agregado, z.n) into L
    from (select min(m.nombre) n, m.insumo, m.sub s, min(m.unidad) u, bool_and(m.agregado) agregado,
                 round(sum(m.entro / t.tandas) / 3, 1) q            -- las 3 tandas; la que no lo tuvo cuenta 0
            from app.prod_medidas m join app.prod_tandas t on t.id = m.tanda
           where m.tanda = any (ids) group by m.insumo, m.sub) z
   where z.q > 0;
  if L is null or ri is null or ri <= 0 then raise exception 'medida_datos'; end if;
  insert into app.recetas_antes (tipo, clave, rinde, rinde_u, ing, tandas, por) values (r.tipo, r.clave, r.rinde, r.rinde_u, r.ing, ids, yo.nombre);
  update app.recetas set ing = L, rinde = ri, actualizado = now() where tipo = r.tipo and clave = r.clave;
  return jsonb_build_object('clave', r.clave, 'rinde', ri, 'ing', L);
end $$;

-- el dueño vuelve a la receta que había antes del último paso
create or replace function public.receta_volver(p_token uuid, p_clave text) returns jsonb
language plpgsql security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; a app.recetas_antes;
begin
  yo := app.puede(p_token, 'receta_pasar');
  select * into a from app.recetas_antes where tipo = 'sub' and clave = app.taller_clave(p_clave) and vuelta is null order by creada desc limit 1 for update;
  if not found then raise exception 'receta_sin_antes'; end if;
  update app.recetas set ing = a.ing, rinde = a.rinde, actualizado = now() where tipo = a.tipo and clave = a.clave;
  update app.recetas_antes set vuelta = now() where id = a.id;
  return jsonb_build_object('clave', a.clave, 'rinde', a.rinde);
end $$;

revoke all on function public.prod_medir(uuid, uuid, jsonb), public.dueno_medidas(uuid), public.receta_pasar(uuid, text, uuid[]), public.receta_volver(uuid, text) from public;
grant execute on function public.prod_medir(uuid, uuid, jsonb), public.dueno_medidas(uuid), public.receta_pasar(uuid, text, uuid[]), public.receta_volver(uuid, text) to anon;

insert into app.permisos (rol, accion, alcance) values ('cocina', 'prod_medir', 'estacion'), ('barra', 'prod_medir', 'estacion'), ('dueno', 'dueno_medidas', 'todo'), ('dueno', 'receta_pasar', 'todo')
on conflict do nothing;

commit;
