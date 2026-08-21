"""remove recurrence fields and dead password_hash column

Revision ID: 009
Revises: 008
Create Date: 2026-07-30
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "009"
down_revision: Union[str, None] = "008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_column("events", "parent_event_id")
    op.drop_column("events", "recurrence_end")
    op.drop_column("events", "recurrence_rule")
    op.drop_column("users", "password_hash")


def downgrade() -> None:
    op.add_column("users", sa.Column("password_hash", sa.Text(), nullable=True))
    op.add_column("events", sa.Column("recurrence_rule", sa.String(), nullable=True))
    op.add_column("events", sa.Column("recurrence_end", sa.DateTime(timezone=True), nullable=True))
    op.add_column("events", sa.Column("parent_event_id", sa.UUID(), sa.ForeignKey("events.id"), nullable=True))
