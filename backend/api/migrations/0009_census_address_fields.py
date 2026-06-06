from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0008_household_census_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='household',
            name='barangay',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='household',
            name='city_municipality',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='household',
            name='house_block_lot_no',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='household',
            name='street_purok_sitio_subd',
            field=models.CharField(blank=True, max_length=180, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='barangay',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='city_municipality',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='house_block_lot_no',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='resident',
            name='street_purok_sitio_subd',
            field=models.CharField(blank=True, max_length=180, null=True),
        ),
    ]
