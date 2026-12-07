-- Append-only audit tables (data-model.md AuditEntry and SecurityEvent; research R9 and R16).
-- Rows can be inserted but never changed or removed. TRUNCATE is not covered: it is an
-- administrative operation, used only by the integration-test helper to reset the database.

CREATE FUNCTION "reject_append_only_change"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- Default SQLSTATE P0001 (raise_exception): drivers keep the message intact.
  RAISE EXCEPTION 'table "%" is append-only: % is not allowed', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER "audit_entries_append_only"
  BEFORE UPDATE OR DELETE ON "audit_entries"
  FOR EACH ROW EXECUTE FUNCTION "reject_append_only_change"();

CREATE TRIGGER "security_events_append_only"
  BEFORE UPDATE OR DELETE ON "security_events"
  FOR EACH ROW EXECUTE FUNCTION "reject_append_only_change"();
