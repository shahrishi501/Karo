"""Exercise app SQL with synthetic users in a disposable, socket-only PostgreSQL cluster."""

import re
import subprocess
import tempfile
from pathlib import Path
from uuid import uuid4

import psycopg


def run_query(db, path, prefix, **values):
    statements = re.findall(r"sql`([^`]+)`", Path(path).read_text())
    (statement,) = [s for s in statements if s.startswith(prefix)]
    params = []

    def bind(match):
        params.append(values[match[1]])
        return "%s"

    return db.execute(re.sub(r"\$\{([^}]+)\}", bind, statement), params)


def check(db):
    db.execute("CREATE SCHEMA neon_auth")
    db.execute('CREATE TABLE neon_auth."user"(id uuid PRIMARY KEY)')
    for path in sorted(Path("migrations").glob("[0-9]*.sql")):
        db.execute(path.read_text())
    a, b, thread, turn, doc = [uuid4() for _ in range(5)]
    db.execute('INSERT INTO neon_auth."user" VALUES (%s),(%s)', (a, b))
    db.execute(
        "INSERT INTO karigar_memory(id,owner_id,label,kind,value,document) VALUES (%s,%s,'Test','pdf','test.pdf',%s)",
        (doc, b, b"fixture"),
    )
    db.execute(
        "INSERT INTO karigar_chats(owner_id,thread_id,turn_id,question,answer) VALUES (%s,%s,%s,'test','{}')",
        (b, thread, turn),
    )
    db.execute(
        "INSERT INTO karigar_templates(owner_id,template,entries) VALUES (%s,'spaces-v1','[]')",
        (b,),
    )
    db.execute("INSERT INTO karigar_preferences VALUES (%s,false)", (b,))
    memory = "app/api/memory/[id]/route.ts"
    chats = "app/api/chat/route.ts"
    spaces = "app/api/templates/route.ts"
    for path, prefix, args in [
        (memory, "SELECT value", dict(id=doc)),
        (chats, "SELECT auto_memory", {}),
        (chats, "SELECT DISTINCT ON", {}),
        (chats, "SELECT thread_id AS thread", dict(thread=thread)),
        (spaces, "SELECT revision,entries", {}),
        (spaces, "UPDATE karigar_templates", dict(data="[]", revision=1)),
        (memory, "DELETE FROM", dict(id=doc)),
        (chats, "DELETE FROM", dict(id=thread)),
    ]:
        for owner, expected in [(a, 0), (b, 1)]:
            row = run_query(db, path, prefix, owner=owner, **args)
            assert row.rowcount == expected, (path, prefix, row.rowcount)
    print("Passed 16 owner-isolation checks against eight application queries.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="karo-", dir="/tmp") as root:
        cluster = root + "/pg"
        subprocess.run(
            [
                "initdb",
                "-D",
                cluster,
                "--no-locale",
                "-E",
                "UTF8",
                "--auth-local=trust",
                "--auth-host=reject",
            ],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        ctl = ["pg_ctl", "-D", cluster]
        subprocess.run(
            [
                *ctl,
                "-l",
                root + "/log",
                "-o",
                f"-k {root} -c listen_addresses=''",
                "-w",
                "start",
            ],
            check=True,
        )
        try:
            with psycopg.connect(dbname="postgres", host=root, port=5432) as db:
                check(db)
        finally:
            subprocess.run([*ctl, "-m", "fast", "-w", "stop"], check=True)
