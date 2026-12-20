from django.db import migrations, models


def replace_example_phone(apps, schema_editor):
    settings = apps.get_model('api', 'BarangaySettings')
    settings.objects.filter(phone__in=['+63 2 1234 5678', '+63 2 1234 56789']).update(phone='8714-80-54')


class Migration(migrations.Migration):
    dependencies = [('api', '0033_barangay_officials')]

    operations = [
        migrations.AlterField(
            model_name='barangaysettings',
            name='phone',
            field=models.CharField(blank=True, default='8714-80-54', max_length=50, null=True),
        ),
        migrations.RunPython(replace_example_phone, migrations.RunPython.noop),
    ]
