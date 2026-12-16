"""Afegir prefix_codi i proper_numero_codi a tipus_analisi (codi automatic)

Revision ID: d4b8e2f1a6c3
Revises: c3f1a9e2b7d4
Create Date: 2026-12-16 10:00:00.000000

Escrita a ma: l'autogenerate vol eliminar els indexs JSONB creats per SQL cru.
Nomes afegeix columnes; no toca cap dada existent.
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'd4b8e2f1a6c3'
down_revision = 'c3f1a9e2b7d4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('tipus_analisi', schema=None) as batch_op:
        batch_op.add_column(sa.Column('prefix_codi', sa.String(length=10), nullable=True))
        batch_op.add_column(sa.Column('proper_numero_codi', sa.Integer(), nullable=False, server_default='1'))


def downgrade():
    with op.batch_alter_table('tipus_analisi', schema=None) as batch_op:
        batch_op.drop_column('proper_numero_codi')
        batch_op.drop_column('prefix_codi')
