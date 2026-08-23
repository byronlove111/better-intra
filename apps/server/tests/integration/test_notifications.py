"""Integration — notifications inbox + 7-day TTL purge."""

from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.notifications import notification_repository
from app.notifications.notification_schemas import NotificationType
from tests.conftest import auth_header


def test_list_notifications_and_purge_expired(
    client: TestClient,
    db: Session,
    user_a: dict[str, Any],
) -> None:
    user_id = user_a["user"]["id"]

    fresh = notification_repository.create(
        db,
        user_id=user_id,
        type=NotificationType.announcement.value,
        body="fresh notif",
        url="/",
    )
    stale = notification_repository.create(
        db,
        user_id=user_id,
        type=NotificationType.dm.value,
        body="old notif",
        url="/conversations/1",
    )
    # Force created_at older than TTL
    stale.created_at = datetime.now(UTC) - timedelta(days=8)
    db.add(stale)
    db.commit()

    response = client.get("/notifications", headers=auth_header(user_a["access_token"]))
    assert response.status_code == 200, response.text
    items = response.json()["items"]
    bodies = {n["body"] for n in items}
    assert "fresh notif" in bodies
    assert "old notif" not in bodies
    assert fresh.id in {n["id"] for n in items}
    assert response.json()["unread_count"] == 1
    assert items[0]["read_at"] is None


def test_mark_one_and_read_all(
    client: TestClient,
    db: Session,
    user_a: dict[str, Any],
    user_b: dict[str, Any],
) -> None:
    user_id = user_a["user"]["id"]
    first = notification_repository.create(
        db,
        user_id=user_id,
        type=NotificationType.dm.value,
        body="one",
        url="/conversations/1",
    )
    notification_repository.create(
        db,
        user_id=user_id,
        type=NotificationType.follow.value,
        body="two",
        url="/profile/bob",
    )
    other = notification_repository.create(
        db,
        user_id=user_b["user"]["id"],
        type=NotificationType.announcement.value,
        body="not yours",
        url="/",
    )

    headers = auth_header(user_a["access_token"])
    stolen = client.post(f"/notifications/{other.id}/read", headers=headers)
    assert stolen.status_code == 404

    marked = client.post(f"/notifications/{first.id}/read", headers=headers)
    assert marked.status_code == 200, marked.text
    assert marked.json()["read_at"] is not None

    again = client.post(f"/notifications/{first.id}/read", headers=headers)
    assert again.status_code == 200
    assert again.json()["read_at"] == marked.json()["read_at"]

    listed = client.get("/notifications", headers=headers)
    assert listed.status_code == 200
    assert listed.json()["unread_count"] == 1

    all_read = client.post("/notifications/read-all", headers=headers)
    assert all_read.status_code == 200
    assert all_read.json()["updated"] == 1

    listed_after = client.get("/notifications", headers=headers)
    assert listed_after.json()["unread_count"] == 0
    assert all(item["read_at"] is not None for item in listed_after.json()["items"])


def test_notifications_require_intra(client: TestClient, user_unlinked: dict[str, Any]) -> None:
    response = client.get("/notifications", headers=auth_header(user_unlinked["access_token"]))
    assert response.status_code == 403
