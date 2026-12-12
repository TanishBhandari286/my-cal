"""add task estimate and tag

Revision ID: 004
Revises: 003
Create Date: 2026-12-12
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "004"
down_revision: Union[str, None] = "003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("tasks", sa.Column("estimate_minutes", sa.Integer(), nullable=True))
    op.add_column("tasks", sa.Column("tag", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("tasks", "tag")
    op.drop_column("tasks", "estimate_minutes")
