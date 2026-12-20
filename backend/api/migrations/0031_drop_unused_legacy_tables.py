from django.db import migrations


def clean_stale_legacy_content_types(apps, schema_editor):
    ContentType = apps.get_model('contenttypes', 'ContentType')
    Permission = apps.get_model('auth', 'Permission')
    LogEntry = apps.get_model('admin', 'LogEntry')

    stale_cts = ContentType.objects.filter(
        app_label='api',
        model__in=['audittrail', 'audittraildetail', 'request'],
    )
    for ct in stale_cts:
        if not LogEntry.objects.filter(content_type_id=ct.id).exists():
            Permission.objects.filter(content_type_id=ct.id).delete()
            ct.delete()


class Migration(migrations.Migration):
    dependencies = [
        ('api', '0030_document_print_details'),
        ('contenttypes', '0002_remove_content_type_name'),
        ('auth', '0012_alter_user_first_name_max_length'),
        ('admin', '0003_logentry_add_action_flag_choices'),
    ]

    operations = [
        migrations.RunSQL(
            sql=[
                'DROP TABLE IF EXISTS "audit_trail_details";',
                'DROP TABLE IF EXISTS "audit_trail";',
                'DROP TABLE IF EXISTS "request";',
                'DROP TABLE IF EXISTS "household_members";',
            ],
            reverse_sql=migrations.RunSQL.noop,
        ),
        migrations.RunPython(
            clean_stale_legacy_content_types,
            reverse_code=migrations.RunPython.noop,
        ),
    ]
