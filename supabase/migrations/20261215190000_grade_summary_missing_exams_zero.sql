-- Opt-in per offering through completion_rules.missing_exams_zero.
-- Missing exam grades remain null in the gradebook.
CREATE OR REPLACE FUNCTION app.grade_summary(p_enrollment_id uuid, p_hide boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_e public.enrollments%rowtype;
  v_o public.offerings%rowtype;
  v_items jsonb;
  v_num numeric;
  v_den numeric;
  v_open integer;
  v_partial numeric;
  v_total numeric;
begin
  select e.* into v_e from public.enrollments e where e.id = p_enrollment_id;
  select o.* into v_o from public.offerings o where o.id = v_e.offering_id;
  if v_e.id is null or v_o.id is null then
    return jsonb_build_object('items', '[]'::jsonb, 'partial', null, 'final', null);
  end if;

  if exists (select 1 from public.offering_dimensions d where d.offering_id = v_o.id) then
    select coalesce(jsonb_agg(jsonb_build_object(
             'grade_item_id', t.id, 'title', t.name, 'source_type', t.kind,
             'weight', t.weight_pct, 'score', t.score, 'max_score', 20, 'hidden', false,
             'normalized', t.score) order by t.position, t.created_at), '[]'::jsonb),
           coalesce(sum(t.weight_pct * t.score) filter (where t.score is not null), 0),
           coalesce(sum(t.weight_pct) filter (where t.score is not null), 0),
           count(*) filter (where t.score is null),
           coalesce(sum(t.weight_pct), 0)
      into v_items, v_num, v_den, v_open, v_total
    from (
      select d.id, d.name, d.kind, d.weight_pct, d.position, d.created_at,
             case when d.kind = 'attendance' then
               case when exists (select 1 from public.attendance_sessions s
                                 where s.offering_id = v_o.id and s.status = 'open')
                    then null
                    else round(app.attendance_pct(p_enrollment_id) * 20 / 100, 2) end
             else (select ds.score from public.dimension_scores ds
                   where ds.dimension_id = d.id and ds.enrollment_id = p_enrollment_id)
             end as score
      from public.offering_dimensions d where d.offering_id = v_o.id
    ) t;
    v_partial := case when v_den > 0 then round(v_num / v_den, 2) end;
    return jsonb_build_object(
      'mode', 'dimensions', 'weights_total', v_total,
      'items', v_items, 'partial', v_partial,
      'final', case
        when coalesce((v_o.completion_rules ->> 'missing_exams_zero')::boolean, false)
          and v_den > 0 and abs(v_total - 100) < 0.005
          and not exists (select 1 from jsonb_array_elements(v_items) item
            where (item->'score') = 'null'::jsonb
              and (item->>'title') not in ('Bizagi', 'Power Automate', 'Power Apps'))
        then round(v_num / v_total, 2)
        when v_open = 0 and v_den > 0 and abs(v_total - 100) < 0.005 then v_partial
      end
    );
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'grade_item_id', t.id, 'title', t.title, 'source_type', t.source_type,
           'weight', t.weight, 'score', t.score, 'max_score', t.max_score, 'hidden', t.hidden,
           'normalized', case when t.score is null then null else round(20 * t.score / t.max_score, 2) end
         ) order by t.source_type, t.title), '[]'::jsonb),
         coalesce(sum(t.weight * t.score / t.max_score) filter (where t.score is not null and t.weight > 0), 0),
         coalesce(sum(t.weight) filter (where t.score is not null and t.weight > 0), 0),
         count(*) filter (where t.score is null and t.weight > 0)
    into v_items, v_num, v_den, v_open
  from (
    select gi.id, gi.title, gi.source_type::text as source_type, gi.weight,
           case when h.hidden then null else g.score end as score,
           case when h.hidden then null else g.max_score end as max_score,
           h.hidden
    from public.grade_items gi
    left join public.grades g on g.grade_item_id = gi.id and g.enrollment_id = p_enrollment_id
    cross join lateral (
      select (p_hide and gi.source_type = 'assessment' and exists (
        select 1 from public.assessments a
        where a.id = gi.source_id and not app.results_visible(a.settings)
      )) as hidden
    ) h
    where gi.tenant_id = v_o.tenant_id and gi.version_id = v_o.version_id
  ) t;

  v_partial := case when v_den > 0 then round(20 * v_num / v_den, 2) end;
  return jsonb_build_object(
    'items', v_items,
    'partial', v_partial,
    'final', case when v_open = 0 and v_den > 0 then v_partial end
  );
end;
$function$

