"""add per-user custom email banner

Revision ID: 010
Revises: 009
Create Date: 2026-08-28
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "010"
down_revision: Union[str, None] = "009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("banner_image", sa.LargeBinary(), nullable=True))
    op.add_column("users", sa.Column("banner_content_type", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "banner_content_type")
    op.drop_column("users", "banner_image")
