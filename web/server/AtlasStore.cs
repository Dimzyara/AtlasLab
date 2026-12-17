using System.Security.Principal;
using Microsoft.Data.Sqlite;

internal sealed record AtlasUser(string Sid, string Name);
internal sealed record ProjectInfo(string Id, string Name, string Role, long Revision, string UpdatedAt);
internal sealed record Revision(long Number, string Author, string CreatedAt, string Operation, long? RestoredFrom);
internal sealed record Member(string Sid, string Name, string Role);

internal sealed class AtlasStore(string databasePath)
{
    private SqliteConnection Open()
    {
        var connection = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = databasePath, ForeignKeys = true, DefaultTimeout = 12,
        }.ToString());
        connection.Open();
        return connection;
    }

    public void Initialize()
    {
        using var db = Open();
        using (var mode = Command(db, null, "PRAGMA journal_mode = WAL")) mode.ExecuteScalar();
        using var tx = db.BeginTransaction();
        using var schema = Command(db, tx, """
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, owner_sid TEXT NOT NULL, owner_name TEXT NOT NULL,
                revision INTEGER NOT NULL, updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS revisions (
                project_id TEXT NOT NULL REFERENCES projects(id), number INTEGER NOT NULL,
                payload TEXT NOT NULL, author_sid TEXT NOT NULL, author_name TEXT NOT NULL,
                created_at TEXT NOT NULL, operation TEXT NOT NULL, restored_from INTEGER,
                PRIMARY KEY(project_id, number)
            );
            CREATE TABLE IF NOT EXISTS members (
                project_id TEXT NOT NULL REFERENCES projects(id), sid TEXT NOT NULL,
                name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('reader', 'editor')), PRIMARY KEY(project_id, sid)
            );
            CREATE INDEX IF NOT EXISTS member_projects ON members(sid, project_id);
            CREATE TABLE IF NOT EXISTS audit (
                id INTEGER PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
                actor_sid TEXT NOT NULL, actor_name TEXT NOT NULL, created_at TEXT NOT NULL,
                action TEXT NOT NULL, target TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS project_audit ON audit(project_id, id DESC);
            """);
        schema.ExecuteNonQuery();
        tx.Commit();
    }

    private static SqliteCommand Command(SqliteConnection db, SqliteTransaction? tx, string sql,
        params (string Key, object? Value)[] parameters)
    {
        var command = db.CreateCommand();
        command.Transaction = tx;
        command.CommandText = sql;
        foreach (var (key, value) in parameters) command.Parameters.AddWithValue(key, value ?? DBNull.Value);
        return command;
    }

    private static ProjectInfo ProjectRow(SqliteDataReader reader) =>
        new(reader.GetString(0), reader.GetString(1), reader.GetString(2), reader.GetInt64(3), reader.GetString(4));

    private static ProjectInfo Access(SqliteConnection db, SqliteTransaction tx, string id, AtlasUser user, string minimum = "reader")
    {
        using var query = Command(db, tx, """
            SELECT p.id, p.name, CASE WHEN p.owner_sid=$sid THEN 'owner' ELSE m.role END, p.revision, p.updated_at
            FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.sid=$sid
            WHERE p.id=$id AND (p.owner_sid=$sid OR m.sid IS NOT NULL)
            """, ("$id", id), ("$sid", user.Sid));
        using var reader = query.ExecuteReader();
        if (!reader.Read()) throw new AtlasError(404, "Проект не найден или доступ закрыт.");
        var info = ProjectRow(reader);
        if ((minimum == "owner" && info.Role != "owner") || (minimum == "editor" && info.Role == "reader"))
            throw new AtlasError(403, "У вашей роли нет прав на это действие.");
        return info;
    }

    public List<ProjectInfo> List(AtlasUser user)
    {
        using var db = Open();
        using var query = Command(db, null, """
            SELECT p.id, p.name, CASE WHEN p.owner_sid=$sid THEN 'owner' ELSE m.role END, p.revision, p.updated_at
            FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.sid=$sid
            WHERE p.owner_sid=$sid OR m.sid IS NOT NULL ORDER BY p.updated_at DESC, p.id
            """, ("$sid", user.Sid));
        using var reader = query.ExecuteReader();
        var projects = new List<ProjectInfo>();
        while (reader.Read()) projects.Add(ProjectRow(reader));
        return projects;
    }

    public (ProjectInfo Info, string Payload) Read(string id, AtlasUser user, long? revision = null)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        var project = Access(db, tx, id, user);
        return (project, ReadPayload(db, tx, id, revision ?? project.Revision));
    }

    public void RequireEdit(string id, AtlasUser user)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        Access(db, tx, id, user, "editor");
    }

    public void RequireRevision(string id, AtlasUser user, long expected)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        var current = Access(db, tx, id, user);
        if (expected != current.Revision)
            throw new AtlasError(409, "Версия проекта на сервере изменилась. Откройте актуальную версию и повторите анализ.");
    }

    private static string ReadPayload(SqliteConnection db, SqliteTransaction tx, string id, long revision)
    {
        using var query = Command(db, tx, "SELECT payload FROM revisions WHERE project_id=$id AND number=$number",
            ("$id", id), ("$number", revision));
        return (string?)query.ExecuteScalar() ?? throw new AtlasError(404, "Версия проекта не найдена.");
    }

    public ProjectInfo Create(AtlasUser user, string name, string payload, string operation)
    {
        using var db = Open();
        using var tx = db.BeginTransaction();
        var info = new ProjectInfo(Guid.NewGuid().ToString("D"), name, "owner", 1, Now());
        using (var command = Command(db, tx, "INSERT INTO projects VALUES($id,$name,$sid,$owner,1,$at)",
            ("$id", info.Id), ("$name", name), ("$sid", user.Sid), ("$owner", user.Name), ("$at", info.UpdatedAt)))
            command.ExecuteNonQuery();
        AddRevision(db, tx, info, user, payload, operation, null);
        tx.Commit();
        return info;
    }

    public ProjectInfo Save(string id, AtlasUser user, long expected, string? name, string? payload, long? restore = null)
    {
        using var db = Open();
        using var tx = db.BeginTransaction();
        var current = Access(db, tx, id, user, restore.HasValue ? "owner" : "editor");
        if (expected != current.Revision) throw new AtlasError(409, $"На сервере уже версия {current.Revision}. Скачайте свои изменения или откройте актуальную версию проекта.");
        if (restore.HasValue)
        {
            payload = ReadPayload(db, tx, id, restore.Value);
            using var json = System.Text.Json.JsonDocument.Parse(payload);
            name = json.RootElement.GetProperty("name").GetString()!.Trim();
        }
        var next = current with { Name = name!, Revision = current.Revision + 1, UpdatedAt = Now() };
        using (var command = Command(db, tx, "UPDATE projects SET name=$name, revision=$number, updated_at=$at WHERE id=$id",
            ("$name", name), ("$number", next.Revision), ("$at", next.UpdatedAt), ("$id", id)))
            command.ExecuteNonQuery();
        AddRevision(db, tx, next, user, payload!, restore.HasValue ? "restore" : "save", restore);
        tx.Commit();
        return next;
    }

    private static void AddRevision(SqliteConnection db, SqliteTransaction tx, ProjectInfo info, AtlasUser user,
        string payload, string operation, long? restoredFrom)
    {
        using var command = Command(db, tx, "INSERT INTO revisions VALUES($id,$number,$payload,$sid,$name,$at,$operation,$from)",
            ("$id", info.Id), ("$number", info.Revision), ("$payload", payload), ("$sid", user.Sid), ("$name", user.Name),
            ("$at", info.UpdatedAt), ("$operation", operation), ("$from", restoredFrom));
        command.ExecuteNonQuery();
        Log(db, tx, info.Id, user, operation, info.Revision.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    public List<Revision> History(string id, AtlasUser user, long before)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        Access(db, tx, id, user);
        using var command = Command(db, tx, """
            SELECT number,author_name,created_at,operation,restored_from FROM revisions
            WHERE project_id=$id AND number<$before ORDER BY number DESC LIMIT 50
            """, ("$id", id), ("$before", before));
        using var reader = command.ExecuteReader();
        var result = new List<Revision>();
        while (reader.Read()) result.Add(new(reader.GetInt64(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
            reader.IsDBNull(4) ? null : reader.GetInt64(4)));
        return result;
    }

    public List<Member> Members(string id, AtlasUser user)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        Access(db, tx, id, user, "owner");
        using var command = Command(db, tx, """
            SELECT owner_sid,owner_name,'owner' FROM projects WHERE id=$id
            UNION ALL SELECT sid,name,role FROM members WHERE project_id=$id ORDER BY 3,2
            """, ("$id", id));
        using var reader = command.ExecuteReader();
        var result = new List<Member>();
        while (reader.Read()) result.Add(new(reader.GetString(0), reader.GetString(1), reader.GetString(2)));
        return result;
    }

    public void UpdateMember(string id, AtlasUser user, string account, string role)
    {
        using (var read = Open())
        using (var txRead = read.BeginTransaction(deferred: true))
            Access(read, txRead, id, user, "owner");
        if (role is not ("reader" or "editor") || account.Length > 256 || account.Count(c => c == '\\') != 1)
            throw new AtlasError(400, "Укажите учётную запись в формате ДОМЕН\\пользователь и выберите роль.");
        SecurityIdentifier sid;
        string name;
        try
        {
            sid = (SecurityIdentifier)new NTAccount(account).Translate(typeof(SecurityIdentifier));
            name = sid.Translate(typeof(NTAccount)).Value;
        }
        catch (IdentityNotMappedException) { throw new AtlasError(400, "Учётная запись Windows не найдена."); }
        if (!sid.IsAccountSid() || sid.Value == user.Sid) throw new AtlasError(400, "Выберите учётную запись другого сотрудника.");
        using var db = Open();
        using var tx = db.BeginTransaction();
        Access(db, tx, id, user, "owner");
        using var command = Command(db, tx, """
            INSERT INTO members VALUES($id,$sid,$name,$role) ON CONFLICT(project_id,sid)
            DO UPDATE SET name=excluded.name, role=excluded.role
            """, ("$id", id), ("$sid", sid.Value), ("$name", name), ("$role", role));
        command.ExecuteNonQuery();
        Log(db, tx, id, user, "grant", $"{name} ({sid.Value}) · {role}");
        tx.Commit();
    }

    public void RemoveMember(string id, AtlasUser user, string sid)
    {
        using var db = Open();
        using var tx = db.BeginTransaction();
        Access(db, tx, id, user, "owner");
        using var command = Command(db, tx, "DELETE FROM members WHERE project_id=$id AND sid=$sid RETURNING name",
            ("$id", id), ("$sid", sid));
        var name = (string?)command.ExecuteScalar();
        if (name is null) throw new AtlasError(404, "Участник проекта не найден.");
        Log(db, tx, id, user, "revoke", $"{name} ({sid})");
        tx.Commit();
    }

    public List<object> Audit(string id, AtlasUser user)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        Access(db, tx, id, user, "owner");
        using var command = Command(db, tx, "SELECT actor_name,created_at,action,target FROM audit WHERE project_id=$id ORDER BY id DESC LIMIT 100", ("$id", id));
        using var reader = command.ExecuteReader();
        var result = new List<object>();
        while (reader.Read()) result.Add(new { Author = reader.GetString(0), CreatedAt = reader.GetString(1), Action = reader.GetString(2), Target = reader.GetString(3) });
        return result;
    }

    private static void Log(SqliteConnection db, SqliteTransaction tx, string id, AtlasUser user, string action, string target)
    {
        using var command = Command(db, tx, "INSERT INTO audit(project_id,actor_sid,actor_name,created_at,action,target) VALUES($id,$sid,$name,$at,$action,$target)",
            ("$id", id), ("$sid", user.Sid), ("$name", user.Name), ("$at", Now()), ("$action", action), ("$target", target));
        command.ExecuteNonQuery();
    }

    public void Backup(string destination)
    {
        using var source = Open();
        using var target = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = destination, Pooling = false }.ToString());
        target.Open();
        source.BackupDatabase(target);
        using var check = Command(target, null, "PRAGMA integrity_check");
        if ((string?)check.ExecuteScalar() != "ok") throw new InvalidOperationException("Backup integrity check failed.");
    }

    private static string Now() => DateTimeOffset.UtcNow.ToString("O");
}
