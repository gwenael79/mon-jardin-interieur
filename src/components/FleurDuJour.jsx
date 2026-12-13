// FleurDuJour — partie basse de l'écran « Voir ma fleur »
// Vitalité (une seule fois) + 5 zones, bilan VRAI de la journée (rituels faits ou non),
// lien avec la routine du jour, bouton « Je prends soin de moi ».
// Suit l'univers : couleurs (palette) et ton (féerique tutoie, zen vouvoie).
import { useEffect, useState } from 'react'
import { supabase } from '../core/supabaseClient'
import { useUnivers } from '../hooks/useAmbiance'
import { vouvoyer } from './RituelsCatalogue'

const ZONES = [
  { key: 'zone_racines',  label: 'Racines',  emoji: '🌱', color: '#B07A4A' },
  { key: 'zone_tige',     label: 'Tige',     emoji: '🌿', color: '#5E8F5A' },
  { key: 'zone_feuilles', label: 'Feuilles', emoji: '🍃', color: '#4F9A7A' },
  { key: 'zone_fleurs',   label: 'Fleurs',   emoji: '🌸', color: '#C0688E' },
  { key: 'zone_souffle',  label: 'Souffle',  emoji: '🌬️', color: '#6E8FB8' },
]

function debutDuJour() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString() }

export default function FleurDuJour({
  userId, plant, animHealth, displayDelta, isMobile,
  jardinInsight, jardinInsightLoading, aiBenefits, benefits, jardinQuote,
  onCta,
}) {
  const { zen, ton, palette } = useUnivers()
  const adapter = t => (zen && t ? vouvoyer(t) : t)

  const [faitsDuJour, setFaitsDuJour] = useState(null) // [{ name }] rituels faits aujourd'hui
  const [routine, setRoutine] = useState(null)         // { total, faits, suivant }
  const [rafraichir, setRafraichir] = useState(0)

  // Se met à jour dès qu'un rituel fait évoluer la fleur
  useEffect(() => {
    const maj = () => setRafraichir(k => k + 1)
    window.addEventListener('plantHealthPatched', maj)
    return () => window.removeEventListener('plantHealthPatched', maj)
  }, [])

  useEffect(() => {
    if (!userId) { setFaitsDuJour([]); return }
    let actif = true
    Promise.all([
      supabase.from('rituals').select('name, ritual_id, completed_at').eq('user_id', userId).gte('completed_at', debutDuJour()).order('completed_at'),
      supabase.from('user_ritual_selections').select('ritual_ids').eq('user_id', userId).maybeSingle(),
    ]).then(async ([faits, sel]) => {
      if (!actif) return
      const liste = faits.data || []
      setFaitsDuJour(liste)
      const ids = (sel.data?.ritual_ids || []).map(Number).filter(n => !Number.isNaN(n))
      if (!ids.length) { setRoutine({ total: 0, faits: 0, suivant: null }); return }
      const faitsN = new Set(liste.map(x => Number(x.ritual_id)).filter(n => !Number.isNaN(n)))
      const restants = ids.filter(n => !faitsN.has(n))
      let suivant = null
      if (restants.length) {
        const { data } = await supabase.from('rituels').select('n, title, dur').eq('n', restants[0]).maybeSingle()
        suivant = data || null
      }
      if (actif) setRoutine({ total: ids.length, faits: ids.length - restants.length, suivant })
    })
    return () => { actif = false }
  }, [userId, rafraichir])

  const nbFaits = faitsDuJour?.length ?? 0
  const nourrie = nbFaits > 0
  const nomsUniques = [...new Set((faitsDuJour || []).map(x => x.name).filter(Boolean))]

  const carte = {
    borderRadius: 20, padding: isMobile ? '18px 18px' : '20px 24px',
    background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.9)', boxShadow: '0 6px 24px rgba(60,40,30,0.08)',
  }
  const petitTitre = { fontFamily: "'Jost',sans-serif", fontSize: 11.5, fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', color: palette.accent }

  return (
    <>
      {/* ── 1. Vitalité + zones ── */}
      <div style={{ ...carte, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{
            width: 78, height: 78, borderRadius: '50%', flexShrink: 0, padding: 5, boxSizing: 'border-box',
            background: `conic-gradient(from -90deg, ${palette.accent} ${Math.round(animHealth * 3.6)}deg, rgba(60,45,30,0.10) 0deg)`,
          }}>
            <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#fffdfa', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 21, fontWeight: 600, color: '#2a1f14', lineHeight: 1 }}>{animHealth}%</span>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={petitTitre}>{ton('Vitalité de ta fleur', 'Vitalité de votre fleur')}</div>
            <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 21 : 24, fontWeight: 600, color: '#2a1f14', lineHeight: 1.2, marginTop: 3 }}>
              {displayDelta > 0
                ? ton(`+${displayDelta} % grâce à ton attention`, `+${displayDelta} % grâce à votre attention`)
                : nourrie ? ton('Elle a reçu tes soins aujourd’hui', 'Elle a reçu vos soins aujourd’hui')
                          : ton('Elle attend ton prochain geste', 'Elle attend votre prochain geste')}
            </div>
            <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: 'rgba(42,31,20,0.65)', marginTop: 3 }}>
              {ton('Chaque rituel ajoute +2 % à ta fleur et à sa zone.', 'Chaque rituel ajoute +2 % à votre fleur et à sa zone.')}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 9, marginTop: 18 }}>
          {ZONES.map(z => {
            const v = Math.max(0, Math.min(100, Math.round(plant?.[z.key] ?? 0)))
            return (
              <div key={z.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 108 }}>
                  <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 600, color: '#2a1f14', whiteSpace: 'nowrap' }}>{z.emoji} {z.label}</span>
                                  </div>
                <div style={{ flex: 1, height: 7, borderRadius: 4, background: 'rgba(60,45,30,0.10)', overflow: 'hidden' }}>
                  <div style={{ width: `${v}%`, height: '100%', borderRadius: 4, background: z.color, transition: 'width .6s ease' }}/>
                </div>
                <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, color: 'rgba(42,31,20,0.6)', width: 34, textAlign: 'right' }}>{v}%</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── 2. Bilan vrai de la journée ── */}
      {faitsDuJour != null && (
        <div style={{ ...carte, borderLeft: `4px solid ${palette.accent}` }}>
          {nourrie ? (
            <>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 23 : 28, fontWeight: 600, color: '#2a1f14', lineHeight: 1.2 }}>
                  {ton('Aujourd’hui, tu as nourri ta fleur', 'Aujourd’hui, vous avez nourri votre fleur')}
                </div>
                <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 700, color: palette.accent, background: `${palette.accent}14`, borderRadius: 100, padding: '4px 12px' }}>
                  {nbFaits} rituel{nbFaits > 1 ? 's' : ''}
                </span>
              </div>
              {nomsUniques.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {nomsUniques.slice(0, 6).map(n => (
                    <span key={n} style={{ fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: '#2a1f14', background: 'rgba(255,255,255,0.85)', border: '1px solid rgba(60,45,30,0.12)', borderRadius: 100, padding: '4px 11px' }}>✓ {n}</span>
                  ))}
                </div>
              )}
              {jardinInsightLoading ? null : jardinInsight && (
                <p style={{ margin: '12px 0 0', fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 18 : 21, fontStyle: 'italic', color: '#2a1f14', lineHeight: 1.55 }}>{adapter(jardinInsight)}</p>
              )}
            </>
          ) : (
            <>
              <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 23 : 28, fontWeight: 600, color: '#2a1f14', lineHeight: 1.2 }}>
                {ton('Ta fleur t’attend aujourd’hui', 'Votre fleur vous attend aujourd’hui')}
              </div>
              <p style={{ margin: '8px 0 0', fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 14.5 : 15.5, color: 'rgba(42,31,20,0.75)', lineHeight: 1.6 }}>
                {ton('Pas encore de rituel aujourd’hui. Quelques minutes suffisent : un souffle, une pause, et elle reprend des couleurs.',
                     'Pas encore de rituel aujourd’hui. Quelques minutes suffisent : un souffle, une pause, et elle reprend des couleurs.')}
              </p>
            </>
          )}
        </div>
      )}

      {/* ── 3. Bienfaits — seulement si la fleur a été nourrie aujourd'hui ── */}
      {nourrie && (aiBenefits ?? benefits)?.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ ...petitTitre, textAlign: 'center' }}>{ton('Ce que cela t’apporte', 'Ce que cela vous apporte')}</div>
          <div style={{ display: 'flex', gap: 10, flexDirection: 'column' }}>
            {(aiBenefits ?? benefits).map((b, i) => (
              <div key={i} style={{ ...carte, flex: 1, padding: '14px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {b.icon && <span style={{ fontSize: 20 }}>{b.icon}</span>}
                <span style={{ fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 16 : 17, fontWeight: 600, color: '#2a1f14', lineHeight: 1.3 }}>{adapter(b.title)}</span>
                <span style={{ fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 14 : 14.5, color: 'rgba(42,31,20,0.7)', lineHeight: 1.5 }}>{adapter(b.desc)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 4. Routine du jour ── */}
      {routine && routine.total > 0 && (
        <div style={{ ...carte, display: 'flex', alignItems: 'center', gap: 16, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={petitTitre}>{ton('Tes rituels du jour', 'Vos rituels du jour')} · {routine.faits}/{routine.total}</div>
            <div style={{ height: 7, borderRadius: 4, background: 'rgba(60,45,30,0.10)', marginTop: 8, overflow: 'hidden' }}>
              <div style={{ width: `${Math.round(100 * routine.faits / routine.total)}%`, height: '100%', borderRadius: 4, background: routine.faits === routine.total ? '#3a7a46' : palette.accent }}/>
            </div>
            <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 14, color: 'rgba(42,31,20,0.75)', marginTop: 8 }}>
              {routine.suivant
                ? <>{ton('Prochain : ', 'Prochain : ')}<strong style={{ color: '#2a1f14' }}>{routine.suivant.title}</strong>{routine.suivant.dur ? ` · ${routine.suivant.dur}` : ''}</>
                : ton('Tout est fait pour aujourd’hui. Bravo 🌸', 'Tout est fait pour aujourd’hui. Bravo 🌸')}
            </div>
          </div>
        </div>
      )}

      {/* ── 5. Citation ── */}
      {jardinQuote && (
        <p style={{ margin: 0, textAlign: 'center', fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 19 : 21, fontStyle: 'italic', color: 'rgba(42,31,20,0.8)', lineHeight: 1.5, padding: '0 12px' }}>
          « {adapter(jardinQuote)} »
        </p>
      )}

      {/* ── 6. Bouton ── */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <button onClick={onCta} style={{
          width: '100%', padding: '16px 34px', borderRadius: 100, border: 'none', cursor: 'pointer',
          fontFamily: "'Jost',sans-serif", fontSize: 18, fontWeight: 600, color: '#fff',
          background: palette.banniere, boxShadow: `0 8px 24px ${palette.banniereOmbre}`, transition: 'transform .15s',
        }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'none' }}
        >
          Je prends soin de moi
        </button>
        <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(42,31,20,0.6)' }}>
          {ton('Un rituel, quelques minutes, et ta fleur grandit', 'Un rituel, quelques minutes, et votre fleur grandit')}
        </span>
      </div>
    </>
  )
}
