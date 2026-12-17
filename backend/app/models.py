from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy.dialects.postgresql import JSONB
from app import db


# --------------- User model ---------------

class User(db.Model):
    __tablename__ = "user"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), nullable=False, unique=True)
    nom = db.Column(db.String(100), nullable=False, default="")
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="user")
    preferencies = db.Column(JSONB, nullable=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def get_columnes_llista(self, slug):
        prefs = self.preferencies or {}
        cols_map = prefs.get("columnes_llista") or {}
        val = cols_map.get(slug)
        return val if isinstance(val, list) else None

    def set_columnes_llista(self, slug, cols):
        prefs = dict(self.preferencies or {})
        cols_map = dict(prefs.get("columnes_llista") or {})
        cols_map[slug] = list(cols)
        prefs["columnes_llista"] = cols_map
        self.preferencies = prefs

    def clear_columnes_llista(self, slug):
        prefs = dict(self.preferencies or {})
        cols_map = dict(prefs.get("columnes_llista") or {})
        if slug in cols_map:
            del cols_map[slug]
        prefs["columnes_llista"] = cols_map
        self.preferencies = prefs

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "nom": self.nom,
            "role": self.role,
        }


# --------------- Config models (CRUD-manageable) ---------------

class TipusAnalisi(db.Model):
    __tablename__ = "tipus_analisi"

    id = db.Column(db.Integer, primary_key=True)
    nom = db.Column(db.String(100), nullable=False)
    slug = db.Column(db.String(50), nullable=False, unique=True, index=True)
    descripcio = db.Column(db.String(255), default="")
    columnes_llista = db.Column(JSONB, default=list)
    camp_controlador = db.Column(db.String(100), nullable=True)
    # Codi automàtic: si hi ha prefix, en crear una anàlisi s'assigna "<prefix>-0001", "<prefix>-0002"...
    prefix_codi = db.Column(db.String(10), nullable=True)
    proper_numero_codi = db.Column(db.Integer, nullable=False, default=1, server_default="1")
    # Mostrar la valoracio APTO / NO APTO (i la pantalla Recepcio) per aquest tipus
    mostra_apte = db.Column(db.Boolean, nullable=False, default=True, server_default=db.true())
    # Camp que agrupa analisis (p.ex. ordre de compra): marca el primer de cada valor
    camp_agrupador = db.Column(db.String(100), nullable=True)

    seccions = db.relationship("Seccio", backref="tipus", cascade="all, delete-orphan",
                               order_by="Seccio.ordre")

    def get_columnes_llista(self):
        return self.columnes_llista or []

    def set_columnes_llista(self, cols):
        self.columnes_llista = cols

    def to_dict(self):
        return {
            "id": self.id,
            "nom": self.nom,
            "slug": self.slug,
            "descripcio": self.descripcio,
            "columnes_llista": self.get_columnes_llista(),
            "camp_controlador": self.camp_controlador or "",
            "prefix_codi": self.prefix_codi or "",
            "proper_numero_codi": self.proper_numero_codi or 1,
            "mostra_apte": self.mostra_apte is not False,
            "camp_agrupador": self.camp_agrupador or "",
        }

    def to_config(self):
        """Full config dict compatible with frontend expectations."""
        return {
            "id": self.id,
            "nom": self.nom,
            "slug": self.slug,
            "descripcio": self.descripcio,
            "columnes_llista": self.get_columnes_llista(),
            "camp_controlador": self.camp_controlador or "",
            "prefix_codi": self.prefix_codi or "",
            "proper_numero_codi": self.proper_numero_codi or 1,
            "mostra_apte": self.mostra_apte is not False,
            "camp_agrupador": self.camp_agrupador or "",
            "seccions": [s.to_dict() for s in self.seccions],
        }


class Seccio(db.Model):
    __tablename__ = "seccio"

    id = db.Column(db.Integer, primary_key=True)
    tipus_id = db.Column(db.Integer, db.ForeignKey("tipus_analisi.id"), nullable=False)
    titol = db.Column(db.String(100), nullable=False)
    ordre = db.Column(db.Integer, default=0)

    camps = db.relationship("Camp", backref="seccio", cascade="all, delete-orphan",
                            order_by="Camp.ordre")

    def to_dict(self):
        return {
            "id": self.id,
            "titol": self.titol,
            "ordre": self.ordre,
            "camps": [c.to_dict() for c in self.camps],
        }


class Camp(db.Model):
    __tablename__ = "camp"
    __table_args__ = (
        db.UniqueConstraint("seccio_id", "name", name="uq_camp_seccio_name"),
    )

    id = db.Column(db.Integer, primary_key=True)
    seccio_id = db.Column(db.Integer, db.ForeignKey("seccio.id"), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    label = db.Column(db.String(100), nullable=False)
    type = db.Column(db.String(20), nullable=False, default="text")
    required = db.Column(db.Boolean, default=False)
    ordre = db.Column(db.Integer, default=0)
    grup = db.Column(db.String(100), default="")
    opcions = db.Column(JSONB, default=list)
    alerta_min = db.Column(db.Float, nullable=True)
    alerta_max = db.Column(db.Float, nullable=True)
    alerta_color_min = db.Column(db.String(20), nullable=True)
    alerta_color_max = db.Column(db.String(20), nullable=True)
    formula = db.Column(db.String(500), nullable=True)
    rangs_condicionals = db.Column(JSONB, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "label": self.label,
            "type": self.type,
            "required": self.required,
            "ordre": self.ordre,
            "grup": self.grup or "",
            "opcions": self.opcions or [],
            "alerta_min": self.alerta_min,
            "alerta_max": self.alerta_max,
            "alerta_color_min": self.alerta_color_min,
            "alerta_color_max": self.alerta_color_max,
            "formula": self.formula or "",
            "rangs_condicionals": self.rangs_condicionals or {},
        }


# --------------- Data model ---------------

class Analisi(db.Model):
    __tablename__ = "analisi"

    id = db.Column(db.Integer, primary_key=True)
    tipus = db.Column(db.String(50), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    dades = db.Column(JSONB, nullable=False, default=dict)
    created_by = db.Column(db.String(120))
    updated_by = db.Column(db.String(120))
    finalitzat = db.Column(db.Boolean, nullable=False, default=False, server_default="false", index=True)
    alerta = db.Column(db.Boolean, nullable=False, default=False, server_default="false", index=True)
    alerta_motiu = db.Column(db.String(500), nullable=True)
    apte = db.Column(db.String(10), nullable=True, default=None, index=True)

    # passive_deletes: qui esborra les files és el ON DELETE CASCADE de Postgres,
    # no cal carregar-les. Els fitxers del disc sí que s'esborren explícitament.
    adjunts = db.relationship(
        "Adjunt", backref="analisi", cascade="all, delete-orphan",
        passive_deletes=True, order_by="Adjunt.id",
    )

    def get_dades(self):
        return self.dades or {}

    def set_dades(self, data):
        self.dades = data

    def to_dict(self):
        d = dict(self.get_dades())
        d["id"] = self.id
        d["tipus"] = self.tipus
        d["created_at"] = self.created_at.isoformat() if self.created_at else None
        d["updated_at"] = self.updated_at.isoformat() if self.updated_at else None
        d["created_by"] = self.created_by
        d["updated_by"] = self.updated_by
        d["finalitzat"] = bool(self.finalitzat)
        d["alerta"] = bool(self.alerta)
        d["alerta_motiu"] = self.alerta_motiu or ""
        d["apte"] = self.apte
        return d


# --------------- Email log ---------------

class EmailLog(db.Model):
    __tablename__ = "email_log"

    id = db.Column(db.Integer, primary_key=True)
    analisi_id = db.Column(db.Integer, db.ForeignKey("analisi.id", ondelete="CASCADE"), nullable=False, index=True)
    tipus_slug = db.Column(db.String(50), nullable=False)
    destinatari = db.Column(db.String(200), nullable=False)
    assumpte = db.Column(db.String(300), nullable=False, default="")
    enviat_per = db.Column(db.String(120), nullable=False)
    enviat_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "analisi_id": self.analisi_id,
            "tipus_slug": self.tipus_slug,
            "destinatari": self.destinatari,
            "assumpte": self.assumpte,
            "enviat_per": self.enviat_per,
            "enviat_at": self.enviat_at.isoformat() if self.enviat_at else None,
        }


# --------------- Adjunts (imatges i vídeos d'un anàlisi) ---------------

class Adjunt(db.Model):
    __tablename__ = "adjunt"

    id = db.Column(db.Integer, primary_key=True)
    analisi_id = db.Column(db.Integer, db.ForeignKey("analisi.id", ondelete="CASCADE"), nullable=False, index=True)
    tipus_slug = db.Column(db.String(50), nullable=False, default="")
    nom = db.Column(db.String(255), nullable=False)            # nom original, per mostrar i descarregar
    fitxer = db.Column(db.String(120), nullable=False)         # uuid + extensió: el nom real al disc
    fitxer_thumb = db.Column(db.String(120), nullable=True)    # miniatura, si el navegador n'ha pogut fer
    mime = db.Column(db.String(100), nullable=False, default="")
    kind = db.Column(db.String(10), nullable=False, default="image")  # 'image' | 'video'
    mida = db.Column(db.Integer, nullable=False, default=0)    # bytes
    comentari = db.Column(db.String(300), nullable=True)
    pujat_per = db.Column(db.String(120), nullable=False, default="")
    pujat_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "analisi_id": self.analisi_id,
            "nom": self.nom,
            "mime": self.mime,
            "kind": self.kind,
            "mida": self.mida,
            "comentari": self.comentari,
            "pujat_per": self.pujat_per,
            "pujat_at": self.pujat_at.isoformat() if self.pujat_at else None,
            "url": f"/api/adjunts/{self.id}/fitxer",
            "thumb_url": f"/api/adjunts/{self.id}/thumb" if self.fitxer_thumb else None,
        }


# --------------- Edit lock (presence) ---------------

class EditLock(db.Model):
    __tablename__ = "edit_lock"

    id = db.Column(db.Integer, primary_key=True)
    analisi_id = db.Column(db.Integer, db.ForeignKey("analisi.id", ondelete="CASCADE"), nullable=False, index=True)
    user_email = db.Column(db.String(120), nullable=False)
    locked_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    EXPIRY_MINUTES = 5

    def is_expired(self):
        return (datetime.utcnow() - self.locked_at).total_seconds() > self.EXPIRY_MINUTES * 60

    def to_dict(self):
        return {
            "analisi_id": self.analisi_id,
            "user_email": self.user_email,
            "locked_at": self.locked_at.isoformat() if self.locked_at else None,
        }
