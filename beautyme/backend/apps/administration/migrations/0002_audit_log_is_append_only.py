from django.db import migrations

CREATE = """
CREATE FUNCTION refuse_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'The audit log cannot be changed';
END $$;
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON administration_adminauditlog
FOR EACH ROW EXECUTE FUNCTION refuse_audit_change();
"""
DROP = """
DROP TRIGGER audit_log_append_only ON administration_adminauditlog;
DROP FUNCTION refuse_audit_change();
"""


class Migration(migrations.Migration):
    dependencies = [("administration", "0001_initial")]
    operations = [migrations.RunSQL(CREATE, DROP)]
