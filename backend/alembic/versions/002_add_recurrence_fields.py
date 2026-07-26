"""add recurrence fields

Revision ID: 002
Revises: 001
Create Date: 2026-07-19
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("events", sa.Column("recurrence_rule", sa.String(), nullable=True))
    op.add_column("events", sa.Column("recurrence_end", sa.DateTime(timezone=True), nullable=True))
    op.add_column("events", sa.Column("parent_event_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_events_parent_event_id",
        "events", "events",
        ["parent_event_id"], ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_events_parent_event_id", "events", type_="foreignkey")
    op.drop_column("events", "parent_event_id")
    op.drop_column("events", "recurrence_end")
    op.drop_column("events", "recurrence_rule")
