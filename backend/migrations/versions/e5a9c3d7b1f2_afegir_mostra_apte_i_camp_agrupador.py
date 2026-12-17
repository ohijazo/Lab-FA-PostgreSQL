"""Afegir mostra_apte i camp_agrupador a tipus_analisi

Revision ID: e5a9c3d7b1f2
Revises: d4b8e2f1a6c3
Create Date: 2026-12-17 10:00:00.000000

Escrita a ma: l'autogenerate vol eliminar els indexs JSONB creats per SQL cru.
Nomes afegeix columnes; no toca cap dada existent. Tots els tipus queden
amb mostra_apte = true (comportament actual).
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'e5a9c3d7b1f2'
down_revision = 'd4b8e2f1a6c3'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('tipus_analisi', schema=None) as batch_op:
        batch_op.add_column(sa.Column('mostra_apte', sa.Boolean(), nullable=False, server_default=sa.true()))
        batch_op.add_column(sa.Column('camp_agrupador', sa.String(length=100), nullable=True))


def downgrade():
    with op.batch_alter_table('tipus_analisi', schema=None) as batch_op:
        batch_op.drop_column('camp_agrupador')
        batch_op.drop_column('mostra_apte')
