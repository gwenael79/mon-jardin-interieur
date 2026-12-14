// FleurDuJour — partie basse de l'écran « Voir ma fleur »
// Vitalité (une seule fois), bilan VRAI de la journée (rituels faits ou non),
// lien avec la routine du jour, bouton « Je prends soin de moi ».
// Suit l'univers : couleurs (palette) et ton (féerique tutoie, zen vouvoie).
import { useEffect, useState } from 'react'
import { supabase } from '../core/supabaseClient'
import { useUnivers } from '../hooks/useAmbiance'
import { vouvoyer } from './RituelsCatalogue'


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

  const petitTitre = { fontFamily: "'Jost',sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: '.16em', textTransform: 'uppercase', color: palette.accent }
  const separateur = <div style={{ height: 1, background: 'rgba(60,45,30,0.09)', margin: '18px 0' }}/>
  const titreSection = { fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 23 : 25, fontWeight: 600, color: '#2a1f14', lineHeight: 1.15 }

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>

      {/* ── 1. État de la fleur (l'anneau de vitalité est posé dans le sol de la scène) ── */}
      <div>
        <div style={petitTitre}>{ton('Vitalité de ta fleur', 'Vitalité de votre fleur')} · {animHealth} %</div>
        <div style={{ ...titreSection, fontSize: isMobile ? 21 : 23, marginTop: 6 }}>
          {displayDelta > 0
            ? ton(`+${displayDelta} % grâce à ton attention`, `+${displayDelta} % grâce à votre attention`)
            : nourrie ? ton('Elle a reçu tes soins aujourd’hui', 'Elle a reçu vos soins aujourd’hui')
                      : ton('Elle attend ton prochain geste', 'Elle attend votre prochain geste')}
        </div>
        <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(42,31,20,0.62)', marginTop: 4 }}>
          {ton('Chaque rituel ajoute +2 % à ta fleur', 'Chaque rituel ajoute +2 % à votre fleur')}
        </div>
      </div>

      {separateur}

      {/* ── 2. La journée, telle qu'elle est ── */}
      {faitsDuJour != null && (nourrie ? (
        <div>
          <div style={petitTitre}>{ton('Ta journée', 'Votre journée')} · {nbFaits} rituel{nbFaits > 1 ? 's' : ''}</div>
          <div style={{ ...titreSection, marginTop: 6 }}>{ton('Aujourd’hui, tu as nourri ta fleur', 'Aujourd’hui, vous avez nourri votre fleur')}</div>
          {nomsUniques.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {nomsUniques.slice(0, 6).map(n => (
                <span key={n} style={{ fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: '#2a1f14', background: `${palette.accent}12`, borderRadius: 100, padding: '5px 11px' }}>✓ {n}</span>
              ))}
            </div>
          )}
          {!jardinInsightLoading && jardinInsight && (
            <p style={{ margin: '12px 0 0', fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 17.5 : 18.5, fontStyle: 'italic', color: '#2a1f14', lineHeight: 1.5 }}>{adapter(jardinInsight)}</p>
          )}
          {(aiBenefits ?? benefits)?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
              {(aiBenefits ?? benefits).map((b, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <span style={{ flexShrink: 0, width: 34, height: 34, borderRadius: '50%', background: `${palette.accent}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>{b.icon || '🌿'}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, paddingTop: 1 }}>
                    <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 600, color: '#2a1f14', lineHeight: 1.3 }}>{adapter(b.title)}</span>
                    <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(42,31,20,0.66)', lineHeight: 1.45 }}>{adapter(b.desc)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div>
          <div style={petitTitre}>{ton('Ta journée', 'Votre journée')}</div>
          <div style={{ ...titreSection, marginTop: 6 }}>{ton('Ta fleur t’attend aujourd’hui', 'Votre fleur vous attend aujourd’hui')}</div>
          <p style={{ margin: '8px 0 0', fontFamily: "'Jost',sans-serif", fontSize: 14, color: 'rgba(42,31,20,0.72)', lineHeight: 1.6 }}>
            Pas encore de rituel aujourd’hui. Quelques minutes suffisent : un souffle, une pause, et elle reprend des couleurs.
          </p>
        </div>
      ))}

      {/* ── 3. Routine du jour ── */}
      {routine && routine.total > 0 && (
        <>
          {separateur}
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
              <span style={petitTitre}>{ton('Tes rituels du jour', 'Vos rituels du jour')}</span>
              <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 700, color: routine.faits === routine.total ? '#3a7a46' : palette.accent }}>{routine.faits}/{routine.total}</span>
            </div>
            <div style={{ display: 'flex', gap: 5, marginTop: 9 }}>
              {Array.from({ length: routine.total }, (_, i) => (
                <span key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < routine.faits ? (routine.faits === routine.total ? '#3a7a46' : palette.accent) : 'rgba(60,45,30,0.10)' }}/>
              ))}
            </div>
            <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: 'rgba(42,31,20,0.75)', marginTop: 9 }}>
              {routine.suivant
                ? <>Prochain : <strong style={{ color: '#2a1f14', fontWeight: 600 }}>{routine.suivant.title}</strong>{routine.suivant.dur ? ` · ${routine.suivant.dur}` : ''}</>
                : 'Tout est fait pour aujourd’hui. Bravo 🌸'}
            </div>
          </div>
        </>
      )}

      {/* ── 4. Bouton ── */}
      <button onClick={onCta} style={{
        marginTop: 22, width: '100%', padding: '15px 28px', borderRadius: 100, border: 'none', cursor: 'pointer',
        fontFamily: "'Jost',sans-serif", fontSize: 17, fontWeight: 600, color: '#fff', letterSpacing: '.01em',
        background: palette.banniere, boxShadow: `0 10px 26px ${palette.banniereOmbre}`, transition: 'transform .15s',
      }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)' }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'none' }}
      >
        Je prends soin de moi
      </button>
      <span style={{ textAlign: 'center', fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: 'rgba(42,31,20,0.55)', marginTop: 7 }}>
        {ton('Un rituel, quelques minutes, et ta fleur grandit', 'Un rituel, quelques minutes, et votre fleur grandit')}
      </span>

      {/* ── 5. Citation ── */}
      {jardinQuote && (
        <p style={{ margin: '18px 0 0', textAlign: 'center', fontFamily: "'Cormorant Garamond',serif", fontSize: 17, fontStyle: 'italic', color: 'rgba(42,31,20,0.7)', lineHeight: 1.5 }}>
          « {adapter(jardinQuote)} »
        </p>
      )}
    </div>
  )
}

// ── Vitalité posée dans le sol de la scène ─────────────────────────────
export function VitaliteSol({ animHealth, displayDelta, isMobile }) {
  const { ton, zen } = useUnivers()
  const deg = Math.round(animHealth * 3.6)
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: isMobile ? 12 : 16,
      padding: isMobile ? '10px 18px 10px 10px' : '12px 24px 12px 12px', borderRadius: 100,
      background: 'rgba(30,18,10,0.38)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
      border: '1px solid rgba(255,235,200,0.22)', boxShadow: '0 10px 30px rgba(0,0,0,0.30)',
    }}>
      <div style={{
        width: isMobile ? 54 : 62, height: isMobile ? 54 : 62, borderRadius: '50%', flexShrink: 0, padding: 4, boxSizing: 'border-box',
        background: `conic-gradient(from -90deg, ${zen ? '#a8d4ac' : '#f2b8d2'} ${deg}deg, rgba(255,255,255,0.16) 0deg)`,
      }}>
        <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'rgba(30,18,10,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 16 : 18, fontWeight: 600, color: '#fff', lineHeight: 1 }}>{animHealth}<span style={{ fontSize: 11, fontWeight: 500, marginLeft: 1 }}>%</span></span>
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 10.5, fontWeight: 600, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,240,215,0.75)' }}>
          {ton('Vitalité de ta fleur', 'Vitalité de votre fleur')}
        </div>
        <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 18 : 20, fontStyle: 'italic', color: '#fff', lineHeight: 1.2, marginTop: 2 }}>
          {displayDelta > 0
            ? ton(`+${displayDelta} % grâce à ton attention`, `+${displayDelta} % grâce à votre attention`)
            : 'Chaque rituel ajoute +2 %'}
        </div>
      </div>
    </div>
  )
}
