-- 0068 · Medir preparaciones (idea del 29 dic 2026). Probada en una copia local de la base; NO corrida en la base real hasta el sí de Jose.
-- Qué hace:
--   1. app.prod_medidas: lo que entró y lo que se botó de cada insumo en una tanda («Lo que entró»).
--      No va en app.prod_usos: esa tabla es del porcionar (0064). Su `item` apunta al inventario (app.inv_items) y
--      29 de los 35 ingredientes de las sub-recetas no están ahí; además dueno_produccion lee una sola fila por tanda.
--   2. app.recetas_antes: la receta como estaba antes de cada «Pasar a la receta», para poder volver.
--   3. Funciones (toda escritura revisa el rol con app.puede; prod_medir_lista solo da nombres):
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
  tandas    uuid[] not null,                    -- las tandas con que se reemplazó, en orden
  puso_ing  jsonb not null,                     -- lo que quedó en la receta: «volver» solo si sigue igual
  puso_rinde numeric not null,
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
--   costo_u = Σ(entró × precio de hoy) ÷ salió     · aprovecha = salió ÷ Σ entró en la misma unidad de lo que sale
create or replace function app.medida_tanda(p_tanda uuid) returns jsonb language sql stable set search_path to 'app', 'extensions', 'public' as $$
  with t as (select * from app.prod_tandas where id = p_tanda),
  l as (select m.*, app.medida_costo(m.insumo, m.sub) cu from app.prod_medidas m where m.tanda = p_tanda),
  -- lo que se anotó en 0 no cuenta: ni para el costo ni para «falta el precio»
  s as (select sum(l.entro * l.cu) filter (where l.entro > 0) costo, coalesce(bool_and(l.cu is not null) filter (where l.entro > 0), false) ok,
               sum(l.entro) filter (where app.medida(l.unidad) = app.medida(t.unidad)) masa,
               sum(l.botado) filter (where app.medida(l.unidad) = app.medida(t.unidad)) bota from l, t)
  select jsonb_build_object(
    'id', t.id, 'h', t.hecha_en, 'por', t.por, 'tandas', t.tandas, 'salio', t.salio, 'u', t.unidad,
    'rinde', round(t.salio / t.tandas, 2),
    'costo', case when s.ok then round(s.costo) end,
    'costo_u', case when s.ok then round(s.costo / t.salio, 2) end,
    'aprovecha', case when app.medida(t.unidad) in ('g', 'ml') and s.masa > 0 then round(t.salio / s.masa, 3) end,
    'botado', s.bota,
    'falta_precio', (select coalesce(jsonb_agg(l.nombre), '[]'::jsonb) from l where l.cu is null and l.entro > 0),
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
               min((j->>'costo_u')::numeric) c0, max((j->>'costo_u')::numeric) c1, bool_and(j->>'costo_u' is not null) ok,
               -- las 3 llevan los mismos insumos: si uno entró en una sola, todavía no se sabe si va
               count(distinct (select string_agg(x->>'k' || (x->>'s'), '|' order by x->>'k', x->>'s') from jsonb_array_elements(j->'lineas') x where (x->>'entro')::numeric > 0)) juegos from t)
  select jsonb_build_object(
    'tandas', (select coalesce(jsonb_agg(j order by j->>'h' desc), '[]'::jsonb) from t),
    'dif_rinde', case when a.n > 0 and a.r0 > 0 then round((a.r1 - a.r0) / a.r0, 3) end,
    'dif_costo', case when a.n > 0 and a.ok and a.c0 > 0 then round((a.c1 - a.c0) / a.c0, 3) end,
    'mismos', a.juegos <= 1,
    'pasada', exists (select 1 from app.recetas_antes ra where ra.tipo = 'sub' and ra.clave = app.taller_clave(p_clave) and ra.vuelta is null
                       and ra.tandas = (select array_agg((j->>'id')::uuid order by (j->>'id')::uuid) from t)),
    'firme', a.n = 3 and a.ok and a.juegos = 1 and (select count(distinct app.medida(j->>'u')) from t) = 1 and a.r0 > 0 and a.c0 > 0 and (a.r1 - a.r0) / a.r0 <= 0.10 and (a.c1 - a.c0) / a.c0 <= 0.10)
  from a
$$;

-- cocina y barra: «Lo que entró». p_lineas = [{"k": clave, "s": es_sub, "entro": n, "botado": n}]
create or replace function public.prod_medir(p_token uuid, p_tanda uuid, p_lineas jsonb) returns jsonb
language plpgsql security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; t app.prod_tandas; r app.recetas; x jsonb; k text; q numeric; b numeric; nom text; u text; n int := 0;
begin
  yo := app.puede(p_token, 'prod_medir');
  select * into t from app.prod_tandas where id = p_tanda for update;    -- dos teléfonos a la vez: el segundo espera y ve que ya está
  if not found or t.anulada then raise exception 'prod_no_existe'; end if;
  if t.perfil_id <> yo.id and coalesce(t.estacion, yo.rol) <> yo.rol then raise exception 'permiso'; end if;
  if not app.prod_hoy(t.creada) then raise exception 'prod_otro_dia'; end if;
  if exists (select 1 from app.prod_medidas where tanda = p_tanda) then return jsonb_build_object('id', p_tanda, 'repetido', true); end if;
  if exists (select 1 from app.prod_une z where z.clave = t.clave and z.activa) then raise exception 'prod_clave'; end if;  -- las porcionadas ya tienen su peso (0064)
  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 or jsonb_array_length(p_lineas) > 40 then raise exception 'medida_datos'; end if;
  r := app.medida_receta(t.clave);
  for x in select e.x from jsonb_array_elements(p_lineas) e(x) loop
    -- solo insumos: una sub-receta dentro de otra no la sabe costear app.costos()
    if coalesce((x->>'s')::boolean, false) then raise exception 'medida_insumo'; end if;
    k := app.taller_clave(x->>'k'); nom := null; u := null;
    q := (x->>'entro')::numeric; b := coalesce(nullif(x->>'botado', '')::numeric, 0);
    if q is null or q < 0 or q > 100000 or b < 0 or b > q then raise exception 'medida_datos'; end if;
    select i.nombre, i.unidad into nom, u from app.insumos i where i.clave = k;
    if nom is null then   -- un renglón de la receta que no está en la lista de insumos: se guarda sin precio y queda «falta el precio»
      select g.y->>'n', g.y->>'u' into nom, u from jsonb_array_elements(coalesce(r.ing, '[]'::jsonb)) g(y)
       where app.taller_clave(g.y->>'n') = k and g.y->'s' is distinct from 'true'::jsonb limit 1;
    end if;
    if nom is null and q = 0 then continue; end if;   -- un 0 de algo que no está en ninguna lista no dice nada
    if nom is null then raise exception 'medida_insumo'; end if;
    insert into app.prod_medidas (tanda, insumo, sub, nombre, unidad, entro, botado, agregado, perfil_id, por)
    values (p_tanda, k, false, btrim(nom), coalesce(app.medida(u), ''), q, b,
            r.clave is null or not exists (select 1 from jsonb_array_elements(r.ing) g(y) where app.taller_clave(g.y->>'n') = k and g.y->'s' is distinct from 'true'::jsonb),
            yo.id, yo.nombre)
    on conflict (tanda, insumo, sub) do nothing;
    if q > 0 then n := n + 1; end if;
  end loop;
  if n = 0 then raise exception 'medida_vacia'; end if;
  return jsonb_build_object('id', p_tanda, 'repetido', false, 'lineas', n);
end $$;

-- cocina y barra: qué ingredientes lleva la tanda, para pesarlos. Con lo que dice la receta por las veces que se hizo
-- (`q`, en la unidad de la receta `qu`; lo pidió Jose el 29 dic 2026), nunca precios. `todos`: los insumos, para «agregar uno que no está».
-- `falta`: el renglón de la receta no está en la lista de insumos (se anota igual, sin precio).
create or replace function public.prod_medir_lista(p_token uuid, p_tanda uuid) returns jsonb
language plpgsql stable security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; t app.prod_tandas; r app.recetas;
begin
  yo := app.puede(p_token, 'prod_medir');
  select * into t from app.prod_tandas where id = p_tanda;
  if not found or t.anulada then raise exception 'prod_no_existe'; end if;
  if t.perfil_id <> yo.id and coalesce(t.estacion, yo.rol) <> yo.rol then raise exception 'permiso'; end if;
  r := app.medida_receta(t.clave);
  return jsonb_build_object('id', t.id, 'n', t.nombre, 'tandas', t.tandas,
    'ya', exists (select 1 from app.prod_medidas m where m.tanda = t.id),
    'hoy', app.prod_hoy(t.creada),
    'ing', (select coalesce(jsonb_agg(jsonb_build_object('k', app.taller_clave(g.y->>'n'), 's', coalesce(g.y->'s' = 'true'::jsonb, false), 'n', g.y->>'n',
                                                         'falta', not exists (select 1 from app.insumos i where i.clave = app.taller_clave(g.y->>'n')),
                                                         'q', trim_scale(round((g.y->>'q')::numeric * t.tandas, 2)), 'qu', app.medida(g.y->>'u'),
                                                         'u', coalesce(app.medida(case when g.y->'s' = 'true'::jsonb then (select rr.rinde_u from app.recetas rr where rr.tipo = 'sub' and rr.clave = app.taller_clave(g.y->>'n'))
                                                                                       else (select i.unidad from app.insumos i where i.clave = app.taller_clave(g.y->>'n')) end), app.medida(g.y->>'u'))) order by g.o), '[]'::jsonb)
              from jsonb_array_elements(coalesce(r.ing, '[]'::jsonb)) with ordinality g(y, o)),
    'todos', (select coalesce(jsonb_agg(z order by z->>'n'), '[]'::jsonb) from (
                select jsonb_build_object('k', i.clave, 's', false, 'n', btrim(i.nombre), 'u', app.medida(i.unidad)) z from app.insumos i
                 where coalesce(i.estado, '') not ilike '%INACTIVO%' and app.medida(i.unidad) is not null
               ) q));
end $$;

-- el dueño: lo medido de cada preparación del catálogo
create or replace function public.dueno_medidas(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles;
begin
  yo := app.puede(p_token, 'dueno_medidas');
  return (select coalesce(jsonb_object_agg(c.clave, f.f
            || jsonb_build_object('propuesta', case when (f.f->>'firme')::boolean then app.medida_propuesta(c.clave, f.f) end,'receta', (select jsonb_build_object('rinde', r.rinde, 'u', r.rinde_u, 'ing', r.ing,
                                                   'costo_u', (select (z.datos->>'c')::numeric from app.costos() z where z.clase = 'sub' and z.clave = r.clave))
                                              from app.medida_receta(c.clave) r where r.clave is not null),
                                  'antes', (select count(*) from app.recetas_antes a where a.tipo = 'sub' and a.clave = app.taller_clave(c.clave) and a.vuelta is null))),
            '{}'::jsonb)
            from app.prod_catalogo() c cross join lateral (select app.medida_firme(c.clave) f) f
           where exists (select 1 from app.prod_tandas t join app.prod_medidas m on m.tanda = t.id where t.clave = c.clave and not t.anulada));
end $$;

-- lo que quedaría en la receta con las 3 tandas: por insumo, el promedio de lo que entró por receta (la que no lo tuvo cuenta 0);
-- el rinde, el promedio de lo que salió por receta; el costo por unidad, con el precio de hoy. Lo usan dueno_medidas y receta_pasar.
create or replace function app.medida_propuesta(p_clave text, f jsonb) returns jsonb language sql stable set search_path to 'app', 'extensions', 'public' as $$
  with ids as (select (j->>'id')::uuid id from jsonb_array_elements(f->'tandas') j),
  r as (select * from app.medida_receta(p_clave)),
  z as (select min(m.nombre) n, m.insumo, m.sub s, min(m.unidad) u, trim_scale(round(sum(m.entro / t.tandas) / (select count(*) from ids), 2)) q
          from app.prod_medidas m join app.prod_tandas t on t.id = m.tanda where m.tanda in (select id from ids) group by m.insumo, m.sub),
  ri as (select trim_scale(round(avg((j->>'rinde')::numeric), 1)) v from jsonb_array_elements(f->'tandas') j)
  select jsonb_build_object('rinde', (select v from ri),
    'costo_u', (select round(sum(z.q * app.medida_costo(z.insumo, z.s)) / nullif((select v from ri), 0), 2) from z where z.q > 0),
    'ing', (select jsonb_agg(jsonb_build_object('n', z.n, 'q', z.q, 'u', z.u) || case when z.s then '{"s": true}'::jsonb else '{}'::jsonb end
                             order by (select g.o from r, jsonb_array_elements(r.ing) with ordinality g(y, o) where app.taller_clave(g.y->>'n') = z.insumo limit 1) nulls last, z.n)
              from z where z.q > 0))
$$;

-- el dueño pasa lo medido a la receta. Se vuelve a calcular aquí: si ya no está firme o cambiaron las tandas, no hace nada.
create or replace function public.receta_pasar(p_token uuid, p_clave text, p_tandas uuid[]) returns jsonb
language plpgsql security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; f jsonb; r app.recetas; ids uuid[]; pr jsonb;
begin
  yo := app.puede(p_token, 'receta_pasar');
  r := app.medida_receta(p_clave);
  if r.clave is null then raise exception 'receta_no_existe'; end if;
  select * into r from app.recetas where tipo = 'sub' and clave = r.clave for update;
  f := app.medida_firme(p_clave);
  select array_agg((j->>'id')::uuid order by (j->>'id')::uuid) into ids from jsonb_array_elements(f->'tandas') j;
  if not coalesce((f->>'firme')::boolean, false) then raise exception 'medida_no_firme'; end if;
  if ids is distinct from (select array_agg(x order by x) from unnest(p_tandas) x) then raise exception 'medida_cambio'; end if;
  if coalesce((f->>'pasada')::boolean, false) then raise exception 'medida_ya_pasada'; end if;      -- otro teléfono ya la pasó
  if (select app.medida(t.unidad) from app.prod_tandas t where t.id = ids[1]) is distinct from app.medida(r.rinde_u) then raise exception 'medida_unidad'; end if;
  pr := app.medida_propuesta(p_clave, f);
  if jsonb_typeof(pr->'ing') is distinct from 'array' or coalesce((pr->>'rinde')::numeric, 0) <= 0 then raise exception 'medida_datos'; end if;
  insert into app.recetas_antes (tipo, clave, rinde, rinde_u, ing, tandas, puso_ing, puso_rinde, por)
  values (r.tipo, r.clave, r.rinde, r.rinde_u, r.ing, ids, pr->'ing', (pr->>'rinde')::numeric, yo.nombre);
  update app.recetas set ing = pr->'ing', rinde = (pr->>'rinde')::numeric, actualizado = now() where tipo = r.tipo and clave = r.clave;
  return jsonb_build_object('clave', r.clave) || pr;
end $$;

-- el dueño vuelve a la receta que había antes del último paso. Si alguien cambió la receta después (p. ej. «Cambios de receta»), no la pisa.
create or replace function public.receta_volver(p_token uuid, p_clave text) returns jsonb
language plpgsql security definer set search_path to 'app', 'extensions', 'public' as $$
declare yo app.perfiles; a app.recetas_antes; r app.recetas;
begin
  yo := app.puede(p_token, 'receta_pasar');
  select * into r from app.recetas where tipo = 'sub' and clave = app.taller_clave(p_clave) for update;   -- primero la receta, como receta_pasar
  if not found then raise exception 'receta_no_existe'; end if;
  select * into a from app.recetas_antes where tipo = r.tipo and clave = r.clave and vuelta is null order by creada desc limit 1 for update;
  if not found then raise exception 'receta_sin_antes'; end if;
  if r.ing is distinct from a.puso_ing or r.rinde is distinct from a.puso_rinde then raise exception 'receta_cambiada'; end if;
  update app.recetas set ing = a.ing, rinde = a.rinde, actualizado = now() where tipo = a.tipo and clave = a.clave;
  update app.recetas_antes set vuelta = now() where id = a.id;
  return jsonb_build_object('clave', a.clave, 'rinde', a.rinde);
end $$;

revoke all on function public.prod_medir(uuid, uuid, jsonb), public.prod_medir_lista(uuid, uuid), public.dueno_medidas(uuid), public.receta_pasar(uuid, text, uuid[]), public.receta_volver(uuid, text) from public;
revoke all on function public.prod_medir(uuid, uuid, jsonb), public.prod_medir_lista(uuid, uuid), public.dueno_medidas(uuid), public.receta_pasar(uuid, text, uuid[]), public.receta_volver(uuid, text) from authenticated;
grant execute on function public.prod_medir(uuid, uuid, jsonb), public.prod_medir_lista(uuid, uuid), public.dueno_medidas(uuid), public.receta_pasar(uuid, text, uuid[]), public.receta_volver(uuid, text) to anon;

insert into app.permisos (rol, accion, alcance) values ('cocina', 'prod_medir', 'estacion'), ('barra', 'prod_medir', 'estacion'), ('dueno', 'dueno_medidas', 'todo'), ('dueno', 'receta_pasar', 'todo')
on conflict do nothing;

commit;
