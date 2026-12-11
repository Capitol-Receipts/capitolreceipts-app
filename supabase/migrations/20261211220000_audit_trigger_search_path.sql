-- The append-only guard on the admin audit log runs with a fixed search_path (security advisor 0011).
alter function private.audit_log_is_append_only() set search_path = '';
