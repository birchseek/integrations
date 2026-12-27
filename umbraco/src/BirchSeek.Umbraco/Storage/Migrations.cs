using Umbraco.Cms.Core.Packaging;
using Umbraco.Cms.Infrastructure.Migrations;

namespace BirchSeek.Receiver.Storage;

internal sealed class BirchSeekMigrationPlan() : PackageMigrationPlan("BirchSeek")
{
    protected override void DefinePlan() => To<CreateTables>("birchseek-1.0.0");
}

internal sealed class CreateTables(IMigrationContext context) : AsyncMigrationBase(context)
{
    protected override Task MigrateAsync()
    {
        CreateTable<SettingsRow>(SettingsRow.Table);
        CreateTable<DeliveryRow>(DeliveryRow.Table);
        CreateTable<PageRow>(PageRow.Table);
        return Task.CompletedTask;
    }

    private void CreateTable<T>(string name)
    {
        if (!TableExists(name))
        {
            Create.Table<T>().Do();
        }
    }
}
