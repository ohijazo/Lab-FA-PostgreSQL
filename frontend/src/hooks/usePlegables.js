import { useCallback, useState } from 'react'

/*
 * Estat de seccions/grups plegables amb memoria al navegador.
 *
 * Es guarda el conjunt de claus OBERTES: conjunt buit = tot plegat, que es
 * el comportament per defecte que volem la primera vegada.
 *
 * `storageKey` ha de distingir context i tipus (p. ex. "form:bases"), perque
 * cada tipus d'analisi recordi les seves seccions per separat.
 */
export function usePlegables(storageKey) {
  const clauLS = storageKey ? `labfa:oberts:${storageKey}` : null

  const [oberts, setOberts] = useState(() => {
    if (!clauLS) return new Set()
    try {
      const cru = localStorage.getItem(clauLS)
      return new Set(cru ? JSON.parse(cru) : [])
    } catch {
      return new Set()
    }
  })

  // Si el localStorage falla (mode privat, quota), seguim funcionant en memoria.
  const desar = useCallback((set) => {
    if (!clauLS) return
    try {
      localStorage.setItem(clauLS, JSON.stringify([...set]))
    } catch { /* prescindible */ }
  }, [clauLS])

  const aplicar = useCallback((fn) => {
    setOberts((prev) => {
      const next = fn(prev)
      desar(next)
      return next
    })
  }, [desar])

  const obert = useCallback((clau) => oberts.has(clau), [oberts])

  const toggle = useCallback((clau) => {
    aplicar((prev) => {
      const next = new Set(prev)
      if (next.has(clau)) next.delete(clau)
      else next.add(clau)
      return next
    })
  }, [aplicar])

  const obrirTots = useCallback((claus) => {
    aplicar(() => new Set(claus))
  }, [aplicar])

  const plegarTots = useCallback(() => {
    aplicar(() => new Set())
  }, [aplicar])

  // Obre tots els contenidors plegables que envolten un element del DOM
  // (tipicament un input invalid: cal obrir alhora el seu grup i la seva seccio).
  const obreAncestres = useCallback((el) => {
    const claus = []
    let node = el && el.closest ? el.closest('[data-plegable]') : null
    while (node) {
      claus.push(node.dataset.plegable)
      node = node.parentElement ? node.parentElement.closest('[data-plegable]') : null
    }
    if (claus.length === 0) return
    aplicar((prev) => new Set([...prev, ...claus]))
  }, [aplicar])

  return { obert, toggle, obrirTots, plegarTots, obreAncestres }
}

/*
 * Claus de plegat compartides entre el formulari i el detall, perque totes
 * dues pantalles facin servir el mateix format.
 *
 * El grup porta l'index perque `groupCamps` talla per trams consecutius i pot
 * retornar el mateix nom de grup mes d'un cop dins la mateixa seccio.
 */
export const clauSeccio = (seccio) => `s::${seccio.titol}`
export const clauGrup = (seccio, i, grup) => `g::${seccio.titol}::${i}::${grup}`

export function totesLesClaus(seccions, groups) {
  const claus = []
  for (const seccio of seccions || []) {
    claus.push(clauSeccio(seccio))
    groups(seccio.camps).forEach((g, i) => {
      if (g.grup) claus.push(clauGrup(seccio, i, g.grup))
    })
  }
  return claus
}
