using CalendarioAppuntamenti.Data;
using Microsoft.EntityFrameworkCore;

try
{
    var builder = WebApplication.CreateBuilder(args);

    // Register EF Core with Pomelo MySQL provider
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseMySql(
            builder.Configuration.GetConnectionString("Default"),
            new MySqlServerVersion(new Version(8, 0, 0))
        )
    );

    builder.Services.AddControllers();

    var app = builder.Build();

    // Apply any pending migrations automatically on startup
    using (var scope = app.Services.CreateScope())
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.Migrate();
    }

    app.UseDefaultFiles();
    app.UseStaticFiles();

    app.MapControllers();

    app.Run();
}
catch (Exception ex)
{
    // Write to C:\Temp — create the folder if it doesn't exist
    var logDir = @"C:\Temp";
    Directory.CreateDirectory(logDir);
    var logPath = Path.Combine(logDir, "startup-error.log");

    var sb = new System.Text.StringBuilder();
    sb.AppendLine($"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] STARTUP EXCEPTION");
    sb.AppendLine($"Type   : {ex.GetType().FullName}");
    sb.AppendLine($"Message: {ex.Message}");
    sb.AppendLine($"Source : {ex.Source}");
    sb.AppendLine("StackTrace:");
    sb.AppendLine(ex.StackTrace);

    if (ex.InnerException != null)
    {
        sb.AppendLine("--- Inner Exception ---");
        sb.AppendLine($"Type   : {ex.InnerException.GetType().FullName}");
        sb.AppendLine($"Message: {ex.InnerException.Message}");
        sb.AppendLine("StackTrace:");
        sb.AppendLine(ex.InnerException.StackTrace);
    }

    File.WriteAllText(logPath, sb.ToString());

    // Also serve the error as plain text in the browser
    var errorApp = WebApplication.Create(args);
    errorApp.Run(async context =>
    {
        context.Response.StatusCode = 500;
        context.Response.ContentType = "text/plain; charset=utf-8";
        await context.Response.WriteAsync(sb.ToString());
    });
    errorApp.Run();
}
