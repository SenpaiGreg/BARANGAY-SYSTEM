from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('api', '0032_alter_household_members')]

    operations = [
        migrations.AddField(
            model_name='barangaysettings',
            name='officials',
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
