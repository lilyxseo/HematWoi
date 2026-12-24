"""Apply the bot's additive prerequisite schema before deploying its Edge Function."""
import json
import os
from pathlib import Path
import re
import secrets
import urllib.error
import urllib.request


def apply_migration():
    token = os.environ.get("SUPABASE_ACCESS_TOKEN", "")
    project = os.environ.get("PROJECT_ID", "")
    if not token or not re.fullmatch(r"[a-z0-9]+", project):
        raise RuntimeError("SUPABASE_ACCESS_TOKEN and a valid PROJECT_ID are required")
    root = Path(__file__).resolve().parents[1] / "supabase/migrations"
    migrations = [root / "20261026000000_bot_recording_workflow.sql", root / "20261030000000_bot_balance_adjuster.sql", root / "20261030010000_bot_bulk_history_delete.sql"]
    migration_sql = "\n".join(migration.read_text() for migration in migrations)
    # Atomic and serialized across concurrent deployment attempts; reruns preserve data.
    query = "BEGIN;\nSELECT pg_advisory_xact_lock(hashtextextended('hematwoi:bot-recording-schema', 0));\n" + migration_sql + "\nCOMMIT;"
    request = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{project}/database/query",
        data=json.dumps({"query": query}).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            # The Management API query endpoint returns 201 Created on success.
            # Retain compatibility with gateways returning 200 OK as well.
            if response.status not in (200, 201):
                raise RuntimeError(f"Database migration returned HTTP {response.status}")
            response.read()
    except urllib.error.HTTPError as error:
        details = error.read(4096).decode(errors="replace").replace(token, "[REDACTED]")
        raise RuntimeError(f"Database migration failed (HTTP {error.code}): {details}") from None
    print("Bot database prerequisites applied; PostgREST schema reload requested.")
    rotate_ai_secret(token, project)


def rotate_ai_secret(token, project):
    """Pasang shared secret AI WhatsApp tanpa key manual.

    Pesan tak dikenal dijawab Groq lewat workflow n8n "HematWoi AI".
    Secret baru dibuat tiap deploy: dikirim ke webhook setup n8n (yang
    memverifikasi Supabase access token pemilik proyek, tanpa menyimpannya),
    lalu dipasang sebagai Supabase secret untuk Edge Function. Kegagalan di
    sini tidak menggagalkan deploy; bot memakai fallback jujur sampai deploy
    berikutnya.
    """
    secret = secrets.token_hex(32)
    try:
        setup = urllib.request.Request(
            "https://n8n.bydrz.app/webhook/hematwoi-ai-setup",
            data=json.dumps({"secret": secret, "projectRef": project}).encode(),
            headers={"Content-Type": "application/json", "x-supabase-access-token": token, "User-Agent": "hematwoi-deploy/1.0"},
            method="POST",
        )
        with urllib.request.urlopen(setup, timeout=30) as response:
            if response.status != 200:
                raise RuntimeError(f"n8n setup returned HTTP {response.status}")
            response.read()
        request = urllib.request.Request(
            f"https://api.supabase.com/v1/projects/{project}/secrets",
            data=json.dumps([
                {"name": "HEMATWOI_AI_SHARED_SECRET", "value": secret},
                {"name": "HEMATWOI_AI_WEBHOOK_URL", "value": "https://n8n.bydrz.app/webhook/hematwoi-ai"},
            ]).encode(),
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            if response.status not in (200, 201):
                raise RuntimeError(f"Supabase secrets returned HTTP {response.status}")
            response.read()
        print("HematWoi AI shared secret rotated (n8n + Supabase).")
    except urllib.error.HTTPError as error:
        print(f"WARNING: HematWoi AI secret rotation failed: HTTP {error.code} from {error.url.split('/')[2]}")
    except Exception as error:  # noqa: BLE001 - deploy must not fail on AI setup
        print(f"WARNING: HematWoi AI secret rotation failed: {type(error).__name__}: {error}")


if __name__ == "__main__":
    apply_migration()
