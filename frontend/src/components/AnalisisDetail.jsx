import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { groupCamps } from '../utils/groupCamps'
import { alertaStyle, getRangInfo } from '../utils/alertes'
import { usePlegables, clauSeccio, clauGrup, totesLesClaus } from '../hooks/usePlegables'
import { recomputeFormulas } from '../utils/formula'
import Icon from './Icon'

const WIDE_THRESHOLD = 4

export default function AnalisisDetail({ seccions, analisi, tipusConfig, storageKey }) {
  const { t } = useTranslation()
  const { obert, toggle, obrirTots, plegarTots } = usePlegables(storageKey)
  const claus = useMemo(() => totesLesClaus(seccions, groupCamps), [seccions])
  const totObert = claus.length > 0 && claus.every(obert)
  // Recalcula els camps amb fórmula a partir dels valors desats
  // (sempre actualitzat segons les fórmules actuals)
  const data = useMemo(() => recomputeFormulas(seccions, analisi || {}), [seccions, analisi])
  function formatValue(camp, val) {
    if (val === null || val === undefined || val === '') return '—'
    if (camp.type === 'checkbox') return val ? t('common.si') : t('common.no')
    if (camp.type === 'date' && typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
      const [y, m, d] = val.split('-')
      return `${d}-${m}-${y}`
    }
    const str = String(val).replace(',', '.')
    const n = typeof val === 'number' ? val : parseFloat(str)
    if (!isNaN(n) && str.match(/^\d+\.\d{5,}$/)) {
      return parseFloat(n.toFixed(4))
    }
    return val
  }

  function renderCamp(camp) {
    const isWideItem = camp.label.length > 30 || camp.type === 'textarea'
    const isCalc = !!(camp.formula && camp.formula.trim())
    const val = data[camp.name]
    const style = alertaStyle(camp, val, data, tipusConfig)
    const rangInfo = camp.type === 'number' ? getRangInfo(camp, val, data, tipusConfig) : null
    const showRang = style && rangInfo && rangInfo.kind !== 'needs_ctrl'
    return (
      <div key={camp.name} className={`camp-item${isWideItem ? ' camp-item-wide' : ''}${camp.type === 'textarea' ? ' camp-item-textarea' : ''}`}>
        <span className="camp-label">
          {camp.label}:
        </span>
        <span className="camp-value" style={style}>
          {isCalc && <span className="formula-badge" title={camp.formula}><Icon name="Sigma" size={11} /></span>}
          {formatValue(camp, val)}
          {showRang && (
            <small className="camp-rang-hint"> ({t('form.rang_esperat', { rang: rangInfo.label })})</small>
          )}
        </span>
      </div>
    )
  }

  return (
    <div className="analisis-seccions">
      {claus.length > 0 && (
        <div className="plegat-accions no-print">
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
        const gridClass = isNarrow ? 'camps-grid camps-grid-narrow' : 'camps-grid'
        const groups = groupCamps(seccio.camps)
        const hasGroups = groups.some((g) => g.grup)
        const clauS = clauSeccio(seccio)
        const obertS = obert(clauS)

        return (
          <section
            key={seccio.titol}
            className={`analisis-seccio${isWide ? ' seccio-wide' : ''}${obertS ? ' is-obert' : ''}`}
          >
            <h3 className="seccio-titol">
              <button
                type="button"
                className="plegat-toggle seccio-titol-toggle"
                aria-expanded={obertS}
                onClick={() => toggle(clauS)}
              >
                <span>{seccio.titol}</span>
                <Icon name={obertS ? 'ChevronDown' : 'ChevronRight'} size={12} />
              </button>
            </h3>
            <div className="analisis-seccio-cos" data-plegable={clauS} hidden={!obertS}>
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
                    <div key={`${i}-${g.grup}`} className="detail-subgrup">
                      <button
                        type="button"
                        className="plegat-toggle detail-subgrup-titol"
                        aria-expanded={obertG}
                        onClick={() => toggle(clauG)}
                      >
                        <span>{g.grup}</span>
                        <Icon name={obertG ? 'ChevronDown' : 'ChevronRight'} size={11} />
                      </button>
                      <div className="detail-subgrup-cos" data-plegable={clauG} hidden={!obertG}>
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
          </section>
        )
      })}
    </div>
  )
}
