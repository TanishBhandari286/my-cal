"""Google Sign-In + two-way Calendar sync — add Google OAuth/sync fields, drop password reset

Revision ID: 007
Revises: 006
Create Date: 2026-07-28
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "007"
down_revision: Union[str, None] = "006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("users", "password_hash", existing_type=sa.Text(), nullable=True)

    op.add_column("users", sa.Column("google_id", sa.String(), nullable=True))
    op.create_unique_constraint("uq_users_google_id", "users", ["google_id"])
    op.create_index("ix_users_google_id", "users", ["google_id"])
    op.add_column("users", sa.Column("name", sa.String(), nullable=True))
    op.add_column("users", sa.Column("picture", sa.String(), nullable=True))
    op.add_column("users", sa.Column("google_access_token_encrypted", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("google_refresh_token_encrypted", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("google_token_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("google_sync_token", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("google_last_synced_at", sa.DateTime(timezone=True), nullable=True))

    op.add_column("events", sa.Column("google_event_id", sa.String(), nullable=True))
    op.create_index("ix_events_google_event_id", "events", ["google_event_id"])
    op.add_column("events", sa.Column("google_calendar_id", sa.String(), server_default="primary", nullable=True))
    op.add_column("events", sa.Column("google_updated_at", sa.DateTime(timezone=True), nullable=True))

    op.drop_index("ix_password_reset_codes_user_id", table_name="password_reset_codes")
    op.drop_table("password_reset_codes")


def downgrade() -> None:
    op.create_table(
        "password_reset_codes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("code_hash", sa.Text(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_password_reset_codes_user_id", "password_reset_codes", ["user_id"])

    op.drop_column("events", "google_updated_at")
    op.drop_column("events", "google_calendar_id")
    op.drop_index("ix_events_google_event_id", table_name="events")
    op.drop_column("events", "google_event_id")

    op.drop_column("users", "google_last_synced_at")
    op.drop_column("users", "google_sync_token")
    op.drop_column("users", "google_token_expires_at")
    op.drop_column("users", "google_refresh_token_encrypted")
    op.drop_column("users", "google_access_token_encrypted")
    op.drop_column("users", "picture")
    op.drop_column("users", "name")
    op.drop_index("ix_users_google_id", table_name="users")
    op.drop_constraint("uq_users_google_id", "users", type_="unique")
    op.drop_column("users", "google_id")

    op.alter_column("users", "password_hash", existing_type=sa.Text(), nullable=False)
