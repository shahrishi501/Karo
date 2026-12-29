"""Offline screen of reachable Git blobs, tracked files and browser assets. Never print matches."""

from pathlib import Path
import re
import subprocess
import sys

patterns = {
    "private key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
    "credential URI": rb"(?:postgres(?:ql)?|mongodb(?:\+srv)?|redis)://[^:/\s]+:[^@/\s]{8,}@",
    "provider key": rb"(?:AKIA[A-Z0-9]{16}|AIza[\w-]{35}|gh[pousr]_[A-Za-z0-9]{36,}|sk-(?:proj-)?[a-zA-Z0-9_-]{40,}|GOCSPX-[\w-]{24,})",
    "secret assignment": rb"""(?im)^\s*(?:SARVAM_API_KEY|NEON_AUTH_COOKIE_SECRET|INTELLIGENCE_TOKEN|GOOGLE_CLIENT_SECRET)\s*=\s*['"]?[a-zA-Z0-9_./+-]{20,}""",
}
secrets = set()
for env in [*Path(".").glob(".env*"), *Path("backend").glob(".env*")]:
    if env.name.endswith(".example") or not env.is_file():
        continue
    for line in env.read_bytes().splitlines():
        key, _, value = line.partition(b"=")
        value = value.strip().strip(b"\"'")
        if len(value) >= 16 and re.search(
            rb"(SECRET|TOKEN|PASSWORD|API_KEY|DATABASE_URL)", key
        ):
            secrets.add(value)
            if b"://" in value and b"@" in value:
                password = (
                    value.split(b"://", 1)[1].split(b"@", 1)[0].partition(b":")[2]
                )
                if len(password) >= 16:
                    secrets.add(password)
checks = {name: re.compile(expr) for name, expr in patterns.items()}
issues = set()


def scan(path, data):
    if any(secret in data for secret in secrets):
        issues.add((path, "environment secret"))
    for name, test in checks.items():
        if test.search(data):
            issues.add((path, name))


def git(*args):
    return subprocess.check_output(["git", *args])


objects = git("rev-list", "--objects", "--all").splitlines()
proc = subprocess.Popen(
    ["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE
)
count = 0
for entry in objects:
    oid, _, path = entry.partition(b" ")
    proc.stdin.write(oid + b"\n")
    proc.stdin.flush()
    _, kind, size = proc.stdout.readline().split()
    data = proc.stdout.read(int(size))
    assert proc.stdout.read(1) == b"\n"
    if kind in (b"blob", b"commit", b"tag"):
        scan(path.decode(errors="replace") or oid[:10].decode(), data)
        count += 1
proc.stdin.close()
assert proc.wait() == 0
files = [
    Path(p.decode())
    for p in git("ls-files", "-co", "--exclude-standard", "-z").split(b"\0")
    if p
]
files.extend(Path(".next/static").rglob("*"))
for f in files:
    if not f.is_symlink() and f.is_file():
        scan(str(f), f.read_bytes())
print(f"Screened {count} Git objects and {len(files)} working tree and frontend paths.")
for path, kind in sorted(issues):
    print(kind, path)
sys.exit(bool(issues))
