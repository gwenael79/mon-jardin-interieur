import { useEffect, useRef, useState } from 'react'
import { supabase } from '../core/supabaseClient'
import { useUnivers } from '../hooks/useAmbiance'

// Soutien mensuel : une fois par mois, entre le 1er et le 10, une fenêtre propose
// de soutenir Mon Jardin Intérieur (1 €). Refus → la personne peut laisser un avis.
//
// SOUTIEN_URL : lien de paiement Stripe (Payment Link) de 1 €.
// Dans Stripe, régler « Après le paiement » → rediriger vers <adresse de l'appli>/?soutien=merci
// pour afficher le remerciement au retour.
// Tant que le lien est vide, la fenêtre ne s'ouvre qu'en test (?soutien-test).
export const SOUTIEN_URL = ''

const LATER_DAYS = 3 // « Plus tard » : la question revient 3 jours après, toujours avant le 10

const cleMois = (uid, d = new Date()) =>
  `mji-soutien-${uid || 'anon'}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

function doitOuvrir(user) {
  const now = new Date()
  if (new URLSearchParams(window.location.search).has('soutien-test')) return true
  if (!SOUTIEN_URL) return false
  if (now.getDate() > 10) return false
  // pas pendant la première semaine : on laisse d'abord découvrir l'appli
  const cree = user?.created_at ? new Date(user.created_at) : null
  if (cree && now - cree < 7 * 86400000) return false
  const v = localStorage.getItem(cleMois(user?.id))
  if (!v) return true
  if (v.startsWith('plus-tard:')) return now - Number(v.slice(10)) > LATER_DAYS * 86400000
  return false
}

export function SoutienMensuel({ user }) {
  const { palette, ton, zen } = useUnivers()
  const [etape, setEtape] = useState(null) // null | 'demande' | 'avis' | 'merci-paye' | 'merci-avis'
  const [note, setNote] = useState(0)
  const [mot, setMot] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const cle = cleMois(user?.id)
  const cta = useRef(null)

  useEffect(() => {
    if (!user?.id) return
    const params = new URLSearchParams(window.location.search)
    if (params.get('soutien') === 'merci') {
      localStorage.setItem(cle, 'soutenu')
      setEtape('merci-paye')
      window.history.replaceState(null, '', window.location.pathname + window.location.hash)
      return
    }
    // on laisse l'écran se poser avant d'ouvrir la fenêtre
    const t = setTimeout(() => { if (doitOuvrir(user)) setEtape('demande') }, 3500)
    return () => clearTimeout(t)
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!etape) return
    cta.current?.focus?.()
    const onKey = e => { if (e.key === 'Escape') fermer() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [etape]) // eslint-disable-line react-hooks/exhaustive-deps

  function fermer() {
    if (etape === 'demande') localStorage.setItem(cle, `plus-tard:${Date.now()}`)
    setEtape(null)
  }
  function soutenir() {
    localStorage.setItem(cle, 'soutenu')
    if (SOUTIEN_URL) {
      const url = new URL(SOUTIEN_URL)
      if (user?.email) url.searchParams.set('prefilled_email', user.email)
      window.open(url.toString(), '_blank', 'noopener')
    }
    setEtape('merci-paye')
  }
  async function envoyerAvis(e) {
    e.preventDefault()
    if (!note) return
    setEnvoi(true)
    try {
      await supabase.from('app_avis').insert({ note, commentaire: mot.trim().slice(0, 1000), ambiance: zen ? 'zen' : 'feerique' })
    } catch { /* l'avis n'empêche rien */ }
    setEnvoi(false)
    setEtape('merci-avis')
    setTimeout(() => setEtape(null), 3200)
  }

  if (!etape) return null
  const mois = new Date().toLocaleDateString('fr-FR', { month: 'long' })
  const serif = "'Cormorant Garamond',Georgia,serif"
  const titre = { fontFamily: serif, fontWeight: 400, fontSize: 31, lineHeight: 1.12, color: '#3a2d36', margin: '0 0 12px', letterSpacing: '-.005em' }
  const texte = { fontSize: 14.5, lineHeight: 1.65, color: 'rgba(58,45,54,0.74)', margin: '0 0 6px' }
  const etiquette = { fontSize: 11, letterSpacing: '.22em', textTransform: 'uppercase', color: palette.accent, opacity: .8, margin: '0 0 8px' }
  const boutonPlein = { width: '100%', padding: '16px 22px', borderRadius: 999, border: 'none', background: palette.banniere, color: '#fff', fontSize: 16, fontWeight: 500, letterSpacing: '.02em', cursor: 'pointer', outline: 'none', boxShadow: `0 12px 28px ${palette.banniereOmbre}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }
  const lienDiscret = { background: 'none', border: 'none', borderRadius: 0, color: 'rgba(58,45,54,0.58)', fontSize: 14, fontWeight: 400, cursor: 'pointer', padding: '10px 6px', textDecoration: 'underline', textDecorationColor: 'rgba(58,45,54,0.25)', textUnderlineOffset: 4 }
  const libelles = ['', 'Pas convaincu', 'Peut mieux faire', 'Pas mal', 'Très bien', 'Je l’adore !']

  // Bandeau du haut, aux couleurs de l'univers, avec des pétales qui flottent
  const Bandeau = ({ children }) => (
    <div style={{ position: 'relative', height: 128, background: palette.audioFond, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(120% 90% at 50% 120%, rgba(255,255,255,.85), transparent 60%), radial-gradient(60% 80% at 15% 0%, ${palette.halo1.replace(/[\d.]+\)$/, '.6)')}, transparent 70%), radial-gradient(60% 80% at 85% 10%, ${palette.halo2.replace(/[\d.]+\)$/, '.5)')}, transparent 70%)` }}/>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} aria-hidden="true" style={{ position: 'absolute', left: `${8 + i * 10.5}%`, bottom: -14, fontSize: 10 + (i % 3) * 4, color: i % 3 === 1 ? '#e8b04a' : palette.accent, opacity: .35, animation: `smPetale ${6 + (i % 4)}s ${i * 0.7}s linear infinite` }}>{i % 2 ? '❀' : '✦'}</span>
      ))}
      {children}
    </div>
  )
  const Medaillon = ({ children }) => (
    <div style={{ position: 'relative', width: 104, height: 104, margin: '-56px auto 14px', borderRadius: '50%', background: '#fff', padding: 4, boxShadow: '0 10px 28px rgba(58,45,54,0.16)' }}>
      {children}
    </div>
  )
  const portrait = <img src="/equipe/voix-gwenael.jpg" alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', display: 'block' }}/>
  const icone = e => <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: palette.audioFond, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>{e}</div>

  return (
    <div className="sm-pop" onClick={e => e.target === e.currentTarget && fermer()}
      style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(40,28,36,0.45)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, animation: 'smFond .4s ease' }}>
      <style>{`
        .sm-pop, .sm-pop button, .sm-pop textarea, .sm-pop p, .sm-pop span { font-family: 'Jost', sans-serif !important; }
        .sm-pop .sm-serif { font-family: 'Cormorant Garamond', Georgia, serif !important; }
        .sm-pop button:hover { border-color: transparent; }
        @keyframes smFond{from{opacity:0}to{opacity:1}}
        @keyframes smCarte{from{opacity:0;transform:translateY(20px) scale(.97)}to{opacity:1;transform:none}}
        @keyframes smPetale{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(-150px) rotate(200deg)}}
        @keyframes smEclat{0%{opacity:0;transform:rotate(var(--a)) translateY(0) scale(.4)}25%{opacity:1}100%{opacity:0;transform:rotate(var(--a)) translateY(-110px) scale(1)}}
        @keyframes smBat{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
      `}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="sm-titre"
        style={{ position: 'relative', width: '100%', maxWidth: 430, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', background: '#fffaf6', borderRadius: 28, textAlign: 'center', boxShadow: '0 34px 90px rgba(40,28,36,0.32), 0 0 0 1px rgba(255,255,255,.6) inset', animation: 'smCarte .55s cubic-bezier(.2,.8,.2,1)' }}>
        <button onClick={fermer} aria-label="Fermer"
          style={{ position: 'absolute', top: 14, right: 14, zIndex: 2, width: 34, height: 34, minWidth: 0, padding: 0, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.75)', color: 'rgba(58,45,54,0.55)', fontSize: 18, lineHeight: '34px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(58,45,54,0.10)' }}>✕</button>

        {etape === 'demande' && (
          <>
            <Bandeau/>
            <Medaillon>{portrait}</Medaillon>
            <div style={{ padding: '0 30px 24px' }}>
              <p style={etiquette}>Un mot de Gwenaël</p>
              <h2 id="sm-titre" className="sm-serif" style={titre}>
                {ton('Ton jardin te fait', 'Votre jardin vous fait')} <em style={{ color: palette.titreEm, whiteSpace: 'nowrap' }}>du bien&nbsp;?</em>
              </h2>
              <p style={texte}>
                {ton(
                  'Mon Jardin Intérieur est gratuit, sans publicité, et tes données ne sont jamais vendues. S’il t’accompagne entre deux séances, tu peux soutenir son existence.',
                  'Mon Jardin Intérieur est gratuit, sans publicité, et vos données ne sont jamais vendues. S’il vous accompagne entre deux séances, vous pouvez soutenir son existence.'
                )}
              </p>
              <p className="sm-serif" style={{ fontStyle: 'italic', fontSize: 17, color: palette.titreEm, margin: '4px 0 22px' }}>Gwenaël, {ton('ton', 'votre')} hypnothérapeute</p>

              <button ref={cta} onClick={soutenir} style={boutonPlein}>
                <span aria-hidden="true" style={{ display: 'inline-block', animation: 'smBat 1.6s ease-in-out infinite' }}>♥</span>
                <span>Je soutiens pour <b style={{ fontWeight: 600 }}>1&nbsp;€</b></span>
              </button>
              <p style={{ fontSize: 12.5, color: 'rgba(58,45,54,0.55)', margin: '10px 0 4px' }}>
                Pour le mois de {mois} · sans engagement
              </p>
              <button onClick={() => { localStorage.setItem(cle, 'refus'); setEtape('avis') }} style={{ ...lienDiscret, display: 'block', margin: '0 auto' }}>
                Non, merci, et j’offre un avis
              </button>
              <div style={{ height: 1, background: 'rgba(58,45,54,0.08)', margin: '12px 0 12px' }}/>
              <p style={{ fontSize: 11.5, color: 'rgba(58,45,54,0.45)', margin: 0 }}>
                🔒 Paiement sécurisé par Stripe · une fois par mois au plus
              </p>
              {!SOUTIEN_URL && <p style={{ fontSize: 11.5, color: '#b0504a', margin: '6px 0 0' }}>Test : le lien de paiement n’est pas encore réglé.</p>}
            </div>
          </>
        )}

        {etape === 'avis' && (
          <form onSubmit={envoyerAvis}>
            <Bandeau/>
            <Medaillon>{icone('💬')}</Medaillon>
            <div style={{ padding: '0 30px 22px' }}>
              <p style={etiquette}>{ton('Merci pour ta franchise', 'Merci pour votre franchise')}</p>
              <h2 id="sm-titre" className="sm-serif" style={titre}>{ton('Ton', 'Votre')} <em style={{ color: palette.titreEm }}>avis</em> compte</h2>
              <p style={{ ...texte, marginBottom: 12 }}>{ton('Comment trouves-tu Mon Jardin Intérieur ?', 'Comment trouvez-vous Mon Jardin Intérieur ?')}</p>
              <div role="radiogroup" aria-label="Note sur 5" style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" role="radio" aria-checked={note === n} aria-label={`${n} sur 5`} onClick={() => setNote(n)}
                    style={{ background: 'none', border: 'none', borderRadius: 0, cursor: 'pointer', fontSize: 40, lineHeight: 1, padding: 2, color: n <= note ? '#e8b04a' : 'rgba(58,45,54,0.15)', transform: n <= note ? 'scale(1.08)' : 'none', transition: 'transform .15s, color .15s', textShadow: n <= note ? '0 4px 12px rgba(232,176,74,.35)' : 'none' }}>★</button>
                ))}
              </div>
              <p style={{ fontSize: 13, color: 'rgba(58,45,54,0.6)', minHeight: 20, margin: '6px 0 12px' }}>{libelles[note]}</p>
              <textarea rows={3} maxLength={1000} value={mot} onChange={e => setMot(e.target.value)}
                placeholder={ton('Ce que tu aimes, ce qui te manque, une idée…', 'Ce que vous aimez, ce qui vous manque, une idée…')}
                aria-label="Commentaire (facultatif)"
                style={{ width: '100%', boxSizing: 'border-box', borderRadius: 16, border: `1px solid ${palette.audioBord}`, background: '#fff', padding: '12px 14px', fontSize: 15, color: '#3a2d36', resize: 'vertical', outline: 'none', marginBottom: 14 }}/>
              <button disabled={!note || envoi} style={{ ...boutonPlein, opacity: !note || envoi ? 0.45 : 1, cursor: !note || envoi ? 'default' : 'pointer' }}>
                {envoi ? 'Envoi…' : 'Envoyer mon avis'}
              </button>
              <button type="button" onClick={() => setEtape(null)} style={{ ...lienDiscret, display: 'block', margin: '6px auto 0' }}>Plus tard</button>
            </div>
          </form>
        )}

        {etape === 'merci-paye' && (
          <div>
            <Bandeau>
              <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '88%', pointerEvents: 'none' }}>
                {Array.from({ length: 14 }, (_, i) => (
                  <span key={i} style={{ position: 'absolute', left: -6, top: -6, fontSize: 13, color: i % 2 ? '#e8b04a' : palette.accent, '--a': `${i * (360 / 14)}deg`, animation: `smEclat 1.6s ${(i % 4) * 0.06}s ease-out both` }}>{['♥', '✦', '●'][i % 3]}</span>
                ))}
              </div>
            </Bandeau>
            <Medaillon>{portrait}</Medaillon>
            <div style={{ padding: '0 30px 26px' }}>
              <h2 id="sm-titre" className="sm-serif" style={titre}>Merci <em style={{ color: palette.titreEm }}>du fond du cœur</em>&nbsp;!</h2>
              <p style={{ ...texte, marginBottom: 20 }}>{ton(
                'Grâce à toi, Mon Jardin Intérieur continue de fleurir, sans publicité. Prends soin de toi.',
                'Grâce à vous, Mon Jardin Intérieur continue de fleurir, sans publicité. Prenez soin de vous.'
              )}</p>
              <button ref={cta} onClick={() => setEtape(null)} style={boutonPlein}>Avec plaisir</button>
            </div>
          </div>
        )}

        {etape === 'merci-avis' && (
          <div>
            <Bandeau/>
            <Medaillon>{icone('🌸')}</Medaillon>
            <div style={{ padding: '0 30px 28px' }}>
              <h2 id="sm-titre" className="sm-serif" style={titre}>Merci, <em style={{ color: palette.titreEm }}>ça compte aussi</em>&nbsp;!</h2>
              <p style={{ ...texte, marginBottom: 0 }}>{ton(
                'Ton avis aide Mon Jardin Intérieur à grandir. Prends soin de toi.',
                'Votre avis aide Mon Jardin Intérieur à grandir. Prenez soin de vous.'
              )}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Page de connexion : nombre d'avis et note moyenne en étoiles (remplissage proportionnel).
// N'apparaît qu'à partir du premier avis.
export function AvisEtoiles() {
  const [s, setS] = useState(null)
  useEffect(() => {
    supabase.rpc('app_avis_stats').then(r => {
      const row = Array.isArray(r.data) ? r.data[0] : r.data
      if (!r.error && row && Number(row.n) > 0) setS({ n: Number(row.n), moy: Number(row.moyenne) || 0 })
    }, () => {})
  }, [])
  if (!s) return null
  const pct = Math.max(0, Math.min(100, (s.moy / 5) * 100))
  const moy = s.moy.toFixed(1).replace('.', ',')
  return (
    <div aria-label={`${s.n} avis, note moyenne ${moy} sur 5`}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 6, fontFamily: "'Jost',sans-serif", fontSize: 14, color: 'rgba(15,42,8,.70)' }}>
      <span aria-hidden="true" style={{ position: 'relative', display: 'inline-block', fontSize: 19, letterSpacing: 2, lineHeight: 1 }}>
        <span style={{ color: 'rgba(15,42,8,.16)' }}>★★★★★</span>
        <span style={{ position: 'absolute', inset: 0, width: `${pct}%`, overflow: 'hidden', whiteSpace: 'nowrap', color: '#e8b04a' }}>★★★★★</span>
      </span>
      <span>{moy} · {s.n} avis</span>
    </div>
  )
}
