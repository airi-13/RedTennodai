-- Keep requests and their attendance updates in one transaction.
-- The server action validates authentication, grade, deadlines and availability first.
create or replace function public.submit_student_attendance_batch(
  p_student_id integer, p_target_date date, p_request_type text, p_reason text, p_slots jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  slot record;
  affected integer;
begin
  if p_request_type is null or p_request_type not in ('absence', 'makeup')
      or p_slots is null or pg_catalog.jsonb_array_length(p_slots) not between 1 and 24 then
    raise exception 'Invalid attendance request' using errcode = '22023';
  end if;

  -- Serialize this student’s batches and recheck transfer collisions after the lock.
  perform 1 from public.students where id = p_student_id for update;
  for slot in
    select * from pg_catalog.jsonb_to_recordset(p_slots) as s(
      period_id integer, subject_id integer, transfer_record_id integer, makeup_date date, makeup_period_id integer
    ) order by period_id
  loop
    if slot.transfer_record_id is not null then
      update public.attendance_records
        set makeup_attendance_status = 'absent', note = p_reason
        where id = slot.transfer_record_id and student_id = p_student_id and status = 'makeup'
          and p_request_type = 'absence' and makeup_date = p_target_date and makeup_period_id = slot.period_id
          and makeup_attendance_status is null;
      get diagnostics affected = row_count;
      if affected <> 1 then
        raise exception 'Attendance record changed' using errcode = '40001';
      end if;
    else
      if p_request_type = 'makeup' and exists (
        select 1 from public.attendance_records
        where student_id = p_student_id and status = 'makeup'
          and makeup_date = slot.makeup_date and makeup_period_id = slot.makeup_period_id
      ) then
        raise exception 'Makeup slot already used' using errcode = '23505';
      end if;

      insert into public.attendance_records
        (student_id, date, period_id, subject_id, status, makeup_date, makeup_period_id, note)
      values (p_student_id, p_target_date, slot.period_id, slot.subject_id,
        case when p_request_type = 'makeup' then 'makeup' else 'absent' end,
        slot.makeup_date, slot.makeup_period_id, p_reason);
    end if;

    insert into public.attendance_requests
      (student_id, request_type, target_date, target_period_id, reason, makeup_date, makeup_period_id, status, processed_at)
    values (p_student_id, p_request_type, p_target_date, slot.period_id, p_reason,
      slot.makeup_date, slot.makeup_period_id, 'approved', pg_catalog.now());
  end loop;
end;
$$;

revoke execute on function public.submit_student_attendance_batch(integer, date, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.submit_student_attendance_batch(integer, date, text, text, jsonb)
  to service_role;
