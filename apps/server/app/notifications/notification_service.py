from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.notifications import notification_repository
from app.notifications.notification_model import Notification
from app.notifications.notification_schemas import (
    NotificationListOut,
    NotificationOut,
    NotificationReadAllOut,
    NotificationType,
)
from app.realtime.ws_manager import ws_manager


def _to_out(row: Notification) -> NotificationOut:
    return NotificationOut(
        id=row.id,
        type=NotificationType(row.type),
        body=row.body,
        url=row.url,
        created_at=row.created_at,
        read_at=row.read_at,
    )


async def notify(
    db: Session,
    *,
    user_id: int,
    type: NotificationType | str,
    body: str,
    url: str,
) -> NotificationOut:
    """Create a notification and push it over WebSocket if the user is online."""
    ntype = NotificationType(type) if not isinstance(type, NotificationType) else type
    row = notification_repository.create(
        db,
        user_id=user_id,
        type=ntype.value,
        body=body.strip(),
        url=url.strip(),
    )
    out = _to_out(row)
    await ws_manager.broadcast_to_users(
        [user_id],
        {"type": "notification.created", "payload": out.model_dump(mode="json")},
    )
    return out


async def notify_many(
    db: Session,
    *,
    user_ids: list[int],
    type: NotificationType | str,
    body: str,
    url: str,
) -> list[NotificationOut]:
    """Fan-out the same notification to many users (e.g. new event)."""
    ntype = NotificationType(type) if not isinstance(type, NotificationType) else type
    rows = notification_repository.create_many(
        db,
        user_ids=user_ids,
        type=ntype.value,
        body=body.strip(),
        url=url.strip(),
    )
    outs: list[NotificationOut] = []
    for row in rows:
        out = _to_out(row)
        outs.append(out)
        await ws_manager.broadcast_to_users(
            [row.user_id],
            {"type": "notification.created", "payload": out.model_dump(mode="json")},
        )
    return outs


def list_notifications(db: Session, *, user_id: int, limit: int = 50) -> NotificationListOut:
    rows = notification_repository.list_for_user(db, user_id=user_id, limit=limit)
    return NotificationListOut(
        items=[_to_out(r) for r in rows],
        unread_count=notification_repository.count_unread(db, user_id=user_id),
    )


def mark_notification_read(db: Session, *, user_id: int, notification_id: int) -> NotificationOut:
    row = notification_repository.get_for_user(db, user_id=user_id, notification_id=notification_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    return _to_out(notification_repository.mark_read(db, row))


def mark_all_notifications_read(db: Session, *, user_id: int) -> NotificationReadAllOut:
    updated = notification_repository.mark_all_read(db, user_id=user_id)
    return NotificationReadAllOut(updated=updated)
