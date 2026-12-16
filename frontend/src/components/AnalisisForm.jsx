import { useState, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { groupCamps } from '../utils/groupCamps'
import { getAlertaColor, getRangInfo } from '../utils/alertes'
import { recomputeFormulas } from '../utils/formula'
import { useConfirm } from '../context/ConfirmContext'
import { usePlegables, clauSeccio, clauGrup, totesLesClaus } from '../hooks/usePlegables'
import Icon from './Icon'
import Button from './ui/Button'

const WIDE_THRESHOLD = 4

export default function AnalisisForm({ seccions, initialData = {}, onSubmit, onCancel, submitting, tipusConfig, storageKey }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(() => {
    const today = new Date().toISOString().slice(0, 10)
    const defaults = {}
    for (const seccio of seccions) {
      for (const camp of seccio.camps) {
        if (camp.type === 'checkbox') {
          defaults[camp.name] = false
        } else if (camp.type === 'date') {
          defaults[camp.name] = today
        } else {
          defaults[camp.name] = ''
        }
      }
    }
    return { ...defaults, ...initialData }
  })

  const confirm = useConfirm()
  const formRef = useRef(null)

  // Seccions i grups plegats. L'estat viu aqui i NO dins de `form`: si hi fos,
  // `teCanvis` donaria fals positiu i demanaria confirmacio en cancel·lar
  // nomes per haver obert una seccio.
  const { obert, toggle, obrirTots, plegarTots, obreAncestres } = usePlegables(storageKey)
  const claus = useMemo(() => totesLesClaus(seccions, groupCamps), [seccions])
  const totObert = claus.length > 0 && claus.every(obert)

  // Fotografia de l'estat de partida. Va en useState i no en useRef
  // perquè llegir una ref durant el render no és legítim; l'inicialitzador
  // mandrós només corre un cop, així que queda congelat igualment.
  const [inicialSerialitzat] = useState(() => JSON.stringify(form))
  const teCanvis = useMemo(
    () => JSON.stringify(form) !== inicialSerialitzat,
    [form, inicialSerialitzat]
  )

  // Cancel·lar descartava els canvis sense avisar.
  async function handleCancel() {
    if (teCanvis) {
      const ok = await confirm({
        title: t('form.descartar_titol'),
        message: t('form.descartar_msg'),
        confirmLabel: t('form.descartar_confirm'),
        cancelLabel: t('form.descartar_seguir'),
        variant: 'danger',
      })
      if (!ok) return
    }
    onCancel()
  }

  // Recalcula tots els camps amb fórmula a partir dels valors actuals.
  // Així si l'usuari canvia un input, els calculats s'actualitzen.
  const computed = useMemo(() => recomputeFormulas(seccions, form), [seccions, form])

  // Label del camp controlador (per mostrar en missatges de rang si cal)
  const controladorLabel = useMemo(() => {
    const name = tipusConfig?.camp_controlador
    if (!name) return null
    for (const s of seccions) {
      for (const c of s.camps) {
        if (c.name === name) return c.label
      }
    }
    return name
  }, [seccions, tipusConfig])

  function handleChange(e) {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    // Els camps de seccions plegades segueixen al DOM (amagats amb `hidden`),
    // aixi la validacio nativa continua valent. Pero el navegador no pot
    // enfocar un camp amagat: cal obrir-li la seccio (i el grup) abans de
    // deixar-lo queixar, o el formulari no s'enviaria i l'usuari no veuria res.
    const el = formRef.current
    const primerInvalid = el && !el.checkValidity() ? el.querySelector(':invalid') : null
    if (primerInvalid) {
      obreAncestres(primerInvalid)
      requestAnimationFrame(() => {
        primerInvalid.focus()
        el.reportValidity()
      })
      return
    }
    // Envia els valors amb els camps calculats actualitzats
    onSubmit(computed)
  }

  function renderCamp(camp) {
    if (camp.type === 'checkbox') {
      return (
        <label key={camp.name} className="form-camp-check">
          <input
            type="checkbox"
            name={camp.name}
            checked={form[camp.name] || false}
            onChange={handleChange}
            role="switch"
          />
          {camp.label}
        </label>
      )
    }
    if (camp.type === 'select') {
      return (
        <label key={camp.name} className={`form-camp${camp.label.length > 30 ? ' form-camp-wide' : ''}`}>
          <span className="form-camp-label">
            {camp.label}
            {camp.required && <span className="required-mark" aria-label="required">*</span>}
          </span>
          <select
            name={camp.name}
            value={form[camp.name] || ''}
            onChange={handleChange}
            required={camp.required}
          >
            <option value="">{t('common.selecciona')}</option>
            {(camp.opcions || []).map((op) => (
              <option key={op} value={op}>{op}</option>
            ))}
          </select>
        </label>
      )
    }
    if (camp.type === 'textarea') {
      return (
        <label key={camp.name} className="form-camp form-camp-wide">
          <span className="form-camp-label">
            {camp.label}
            {camp.required && <span className="required-mark" aria-label="required">*</span>}
          </span>
          <textarea
            name={camp.name}
            value={form[camp.name] || ''}
            onChange={handleChange}
            required={camp.required}
            rows={4}
          />
        </label>
      )
    }
    // Amb prefix de codi al tipus, el codi l'assigna el servidor en crear l'anàlisi
    if (camp.name === 'codi' && tipusConfig?.prefix_codi) {
      return (
        <label key={camp.name} className="form-camp form-camp-calc">
          <span className="form-camp-label">{camp.label}</span>
          <input
            type="text"
            name={camp.name}
            value={form[camp.name] || ''}
            placeholder={t('form.codi_automatic')}
            readOnly
            tabIndex={-1}
          />
        </label>
      )
    }
    const isCalc = !!(camp.formula && camp.formula.trim())
    const displayValue = isCalc ? (computed[camp.name] ?? '') : (form[camp.name] || '')
    const alertColor = getAlertaColor(camp, displayValue, computed, tipusConfig)
    const rangInfo = camp.type === 'number' ? getRangInfo(camp, displayValue, computed, tipusConfig, controladorLabel) : null
    return (
      <label key={camp.name} className={`form-camp${camp.label.length > 30 ? ' form-camp-wide' : ''}${isCalc ? ' form-camp-calc' : ''}`}>
        <span className="form-camp-label">
          {camp.label}
          {!isCalc && camp.required && <span className="required-mark" aria-label="required">*</span>}
          {isCalc && <span className="formula-badge" title={camp.formula}><Icon name="Sigma" size={11} /></span>}
        </span>
        <input
          type={isCalc ? 'text' : camp.type}
          name={camp.name}
          value={displayValue === null || displayValue === undefined ? '' : displayValue}
          onChange={isCalc ? undefined : handleChange}
          readOnly={isCalc}
          tabIndex={isCalc ? -1 : undefined}
          required={!isCalc && camp.required}
          step={camp.type === 'number' && !isCalc ? 'any' : undefined}
          style={alertColor ? { color: alertColor, borderColor: alertColor, fontWeight: 700 } : undefined}
        />
        {rangInfo && rangInfo.kind === 'needs_ctrl' && (
          <small className="form-camp-rang is-hint">
            {t('form.rang_requereix_ctrl', { camp: rangInfo.controladorLabel })}
          </small>
        )}
        {rangInfo && rangInfo.kind !== 'needs_ctrl' && (
          <small className={`form-camp-rang${rangInfo.status === 'below' || rangInfo.status === 'above' ? ' is-alert' : ''}`}>
            {t('form.rang_esperat', { rang: rangInfo.label })}
          </small>
        )}
      </label>
    )
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="form-compact">
      {claus.length > 0 && (
        <div className="plegat-accions">
          <button
            type="button"
            className="plegat-tot"
            onClick={() => (totObert ? plegarTots() : obrirTots(claus))}
          >
            <Icon name="ChevronsUpDown" size={12} />
            {totObert ? t('form.plegar_tot') : t('form.desplegar_tot')}
          </button>
        </div>
      )}
      {seccions.map((seccio) => {
        const isWide = seccio.camps.length > WIDE_THRESHOLD
        const isNarrow = seccio.camps.every((c) => c.type === 'number' && c.label.length <= 25)
        const gridClass = isNarrow ? 'form-camps-grid form-camps-grid-narrow' : 'form-camps-grid'
        const groups = groupCamps(seccio.camps)
        const hasGroups = groups.some((g) => g.grup)
        const clauS = clauSeccio(seccio)
        const obertS = obert(clauS)

        return (
          <fieldset
            key={seccio.titol}
            className={`form-seccio${isWide ? ' form-seccio-wide' : ''}${obertS ? ' is-obert' : ''}`}
          >
            <legend className="form-seccio-legend">
              <button
                type="button"
                className="plegat-toggle form-seccio-toggle"
                aria-expanded={obertS}
                onClick={() => toggle(clauS)}
              >
                <span>{seccio.titol}</span>
                <Icon name={obertS ? 'ChevronDown' : 'ChevronRight'} size={12} />
              </button>
            </legend>
            <div className="form-seccio-cos" data-plegable={clauS} hidden={!obertS}>
              {hasGroups ? (
                groups.map((g, i) => {
                  if (!g.grup) {
                    return (
                      <div key={i} className={gridClass}>
                        {g.camps.map(renderCamp)}
                      </div>
                    )
                  }
                  const clauG = clauGrup(seccio, i, g.grup)
                  const obertG = obert(clauG)
                  return (
                    <div key={`${i}-${g.grup}`} className="form-subgrup">
                      <button
                        type="button"
                        className="plegat-toggle form-subgrup-titol"
                        aria-expanded={obertG}
                        onClick={() => toggle(clauG)}
                      >
                        <span>{g.grup}</span>
                        <Icon name={obertG ? 'ChevronDown' : 'ChevronRight'} size={11} />
                      </button>
                      <div className="form-subgrup-cos" data-plegable={clauG} hidden={!obertG}>
                        <div className={gridClass}>
                          {g.camps.map(renderCamp)}
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className={gridClass}>
                  {seccio.camps.map(renderCamp)}
                </div>
              )}
            </div>
          </fieldset>
        )
      })}
      <div className="form-submit-row">
        <Button
          type="submit"
          variant="primary"
          loading={submitting}
          icon={<Icon name="Save" size={14} />}
        >
          {submitting ? t('common.desant') : t('common.desar')}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={handleCancel} disabled={submitting}>
            {t('common.cancellar')}
          </Button>
        )}
      </div>
    </form>
  )
}
