from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0009_census_address_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='resident',
            name='educational_attainment',
            field=models.JSONField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='email_address',
            field=models.EmailField(blank=True, max_length=254, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='height',
            field=models.CharField(blank=True, max_length=20, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='place_of_birth',
            field=models.CharField(blank=True, max_length=150, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='province',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='provincial_barangay',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='provincial_city_municipality',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='provincial_house_block_lot_no',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='provincial_province',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='provincial_street_purok_sitio_subd',
            field=models.CharField(blank=True, max_length=180, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='religion',
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='weight',
            field=models.CharField(blank=True, max_length=20, null=True),
        ),
    ]
