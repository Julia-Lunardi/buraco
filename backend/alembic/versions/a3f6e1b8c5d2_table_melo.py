"""table melo (the "melô" easter egg: someone flipped the table)

Revision ID: a3f6e1b8c5d2
Revises: d9e2a7c4b1f8
Create Date: 2026-12-23 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a3f6e1b8c5d2'
down_revision: Union[str, Sequence[str], None] = 'd9e2a7c4b1f8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('game_tables', sa.Column('melo_count', sa.Integer(), server_default='0', nullable=False))
    op.add_column('game_tables', sa.Column('melo_seat', sa.Integer(), nullable=True))
    op.add_column('game_tables', sa.Column('melo_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('game_tables', 'melo_at')
    op.drop_column('game_tables', 'melo_seat')
    op.drop_column('game_tables', 'melo_count')
