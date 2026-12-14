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
  const titre = { fontFamily: "'Cormorant Garamond',serif", fontWeight: 400, fontSize: 30, lineHeight: 1.15, color: '#3a2d36', margin: '0 0 10px' }
  const texte = { fontFamily: "'Jost',sans-serif", fontSize: 14.5, lineHeight: 1.6, color: 'rgba(58,45,54,0.78)', margin: '0 0 18px' }
  const lienDiscret = { background: 'none', border: 'none', color: 'rgba(58,45,54,0.62)', fontFamily: "'Jost',sans-serif", fontSize: 14, cursor: 'pointer', padding: '10px 6px', textDecoration: 'underline', textUnderlineOffset: 3 }
  const boutonPlein = { width: '100%', padding: '15px 20px', borderRadius: 999, border: 'none', background: palette.banniere, color: '#fff', fontFamily: "'Jost',sans-serif", fontSize: 16, fontWeight: 500, letterSpacing: '.02em', cursor: 'pointer', outline: 'none', boxShadow: `0 10px 26px ${palette.banniereOmbre}` }
  const libelles = ['', 'Pas convaincu', 'Peut mieux faire', 'Pas mal', 'Très bien', ton('Je l’adore !', 'Je l’adore !')]

  return (
    <div onClick={e => e.target === e.currentTarget && fermer()}
      style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(40,28,36,0.42)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, animation: 'smFond .4s ease' }}>
      <style>{`
        @keyframes smFond{from{opacity:0}to{opacity:1}}
        @keyframes smCarte{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}
        @keyframes smCoeur{0%{opacity:0;transform:translate(0,0) scale(.6)}20%{opacity:1}100%{opacity:0;transform:translate(var(--dx),-70px) scale(1.1)}}
        @keyframes smEclat{0%{opacity:0;transform:rotate(var(--a)) translateY(0) scale(.4)}25%{opacity:1}100%{opacity:0;transform:rotate(var(--a)) translateY(-120px) scale(1)}}
      `}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="sm-titre"
        style={{ position: 'relative', width: '100%', maxWidth: 420, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', background: 'linear-gradient(180deg,#fffaf6,#faf5f2)', borderRadius: 26, padding: '34px 28px 22px', textAlign: 'center', boxShadow: '0 30px 80px rgba(40,28,36,0.30)', animation: 'smCarte .5s cubic-bezier(.2,.8,.2,1)' }}>
        <button onClick={fermer} aria-label="Fermer"
          style={{ position: 'absolute', top: 12, right: 12, width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'rgba(58,45,54,0.06)', color: 'rgba(58,45,54,0.6)', fontSize: 20, cursor: 'pointer', lineHeight: 1 }}>×</button>

        {etape === 'demande' && (
          <>
            <div aria-hidden="true" style={{ position: 'relative', width: 104, height: 104, margin: '0 auto 18px' }}>
              <div style={{ position: 'absolute', inset: -10, borderRadius: '50%', background: `radial-gradient(circle, ${palette.halo1.replace(/[\d.]+\)$/, '.45)')}, transparent 70%)` }}/>
              <img src="/equipe/voix-gwenael.jpg" alt="" style={{ position: 'relative', width: 104, height: 104, borderRadius: '50%', objectFit: 'cover', border: '3px solid #fff', boxShadow: '0 8px 22px rgba(58,45,54,0.18)' }}/>
              {['-26px', '4px', '30px'].map((dx, i) => (
                <span key={i} style={{ position: 'absolute', left: '50%', top: 30, color: palette.accent, fontSize: 14 + i * 2, '--dx': dx, animation: `smCoeur 3.2s ${i * 0.9}s ease-out infinite`, opacity: 0 }}>❤</span>
              ))}
            </div>
            <h2 id="sm-titre" style={titre}>{ton('Ton jardin te fait du bien\u00a0?', 'Votre jardin vous fait du bien\u00a0?')}</h2>
            <p style={texte}>
              {ton(
                'Mon Jardin Intérieur est gratuit, sans publicité, et tes données ne sont jamais vendues. S’il t’accompagne entre deux séances, tu peux soutenir son existence.',
                'Mon Jardin Intérieur est gratuit, sans publicité, et vos données ne sont jamais vendues. S’il vous accompagne entre deux séances, vous pouvez soutenir son existence.'
              )}
              <span style={{ display: 'block', marginTop: 8, fontFamily: "'Cormorant Garamond',serif", fontStyle: 'italic', fontSize: 16, color: palette.titreEm }}>Gwenaël</span>
            </p>
            <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 10, padding: '10px 22px', borderRadius: 16, background: palette.audioFond, border: `1px solid ${palette.audioBord}`, marginBottom: 20 }}>
              <b style={{ fontFamily: "'Jost',sans-serif", fontSize: 28, fontWeight: 500, color: palette.audioTitre }}>1&nbsp;€</b>
              <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 14, color: palette.audioTexte }}>pour le mois de {mois}</span>
            </div>
            <button ref={cta} onClick={soutenir} style={boutonPlein}>Je soutiens <span aria-hidden="true">❤️</span></button>
            <button onClick={() => { localStorage.setItem(cle, 'refus'); setEtape('avis') }} style={{ ...lienDiscret, display: 'block', margin: '8px auto 0' }}>
              Non, merci, et j’offre un avis <span aria-hidden="true">💬</span>
            </button>
            <p style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, color: 'rgba(58,45,54,0.5)', margin: '10px 0 0' }}>
              <span aria-hidden="true">🔒</span> Paiement sécurisé par Stripe · sans engagement · une fois par mois au plus
            </p>
            {!SOUTIEN_URL && <p style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, color: '#b0504a', margin: '6px 0 0' }}>Test : le lien de paiement n’est pas encore réglé.</p>}
          </>
        )}

        {etape === 'avis' && (
          <form onSubmit={envoyerAvis}>
            <div aria-hidden="true" style={{ fontSize: 40, marginBottom: 8 }}>💬</div>
            <h2 id="sm-titre" style={titre}>{ton('Ton avis compte', 'Votre avis compte')}</h2>
            <p style={{ ...texte, marginBottom: 12 }}>{ton('Comment trouves-tu Mon Jardin Intérieur ?', 'Comment trouvez-vous Mon Jardin Intérieur ?')}</p>
            <div role="radiogroup" aria-label="Note sur 5" style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" role="radio" aria-checked={note === n} aria-label={`${n} sur 5`} onClick={() => setNote(n)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 38, lineHeight: 1, padding: 2, color: n <= note ? '#e8b04a' : 'rgba(58,45,54,0.18)', transform: n <= note ? 'scale(1.08)' : 'none', transition: 'transform .15s, color .15s' }}>★</button>
              ))}
            </div>
            <p style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(58,45,54,0.6)', minHeight: 20, margin: '6px 0 12px' }}>{libelles[note]}</p>
            <textarea rows={3} maxLength={1000} value={mot} onChange={e => setMot(e.target.value)}
              placeholder={ton('Ce que tu aimes, ce qui te manque, une idée…', 'Ce que vous aimez, ce qui vous manque, une idée…')}
              aria-label="Commentaire (facultatif)"
              style={{ width: '100%', boxSizing: 'border-box', borderRadius: 14, border: `1px solid ${palette.audioBord}`, background: '#fff', padding: '12px 14px', fontFamily: "'Jost',sans-serif", fontSize: 15, color: '#3a2d36', resize: 'vertical', outline: 'none', marginBottom: 14 }}/>
            <button disabled={!note || envoi} style={{ ...boutonPlein, opacity: !note || envoi ? 0.5 : 1, cursor: !note || envoi ? 'default' : 'pointer' }}>
              {envoi ? 'Envoi…' : ton('Envoyer mon avis', 'Envoyer mon avis')}
            </button>
            <button type="button" onClick={() => setEtape(null)} style={{ ...lienDiscret, display: 'block', margin: '6px auto 0' }}>Plus tard</button>
          </form>
        )}

        {etape === 'merci-paye' && (
          <div style={{ position: 'relative' }}>
            <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 56, pointerEvents: 'none' }}>
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i} style={{ position: 'absolute', left: -6, top: -6, fontSize: 13, color: i % 2 ? '#e8b04a' : palette.accent, '--a': `${i * (360 / 14)}deg`, animation: `smEclat 1.6s ${(i % 4) * 0.06}s ease-out both` }}>{['❤', '✦', '●'][i % 3]}</span>
              ))}
            </div>
            <img src="/equipe/voix-gwenael.jpg" alt="" style={{ width: 96, height: 96, borderRadius: '50%', objectFit: 'cover', border: '3px solid #fff', boxShadow: '0 8px 22px rgba(58,45,54,0.18)', marginBottom: 16 }}/>
            <h2 id="sm-titre" style={titre}>Merci du fond du cœur !</h2>
            <p style={texte}>{ton(
              'Grâce à toi, Mon Jardin Intérieur continue de fleurir, sans publicité. Prends soin de toi.',
              'Grâce à vous, Mon Jardin Intérieur continue de fleurir, sans publicité. Prenez soin de vous.'
            )}</p>
            <button ref={cta} onClick={() => setEtape(null)} style={boutonPlein}>Avec plaisir</button>
          </div>
        )}

        {etape === 'merci-avis' && (
          <div>
            <div aria-hidden="true" style={{ fontSize: 42, marginBottom: 8 }}>🌸</div>
            <h2 id="sm-titre" style={titre}>Merci, ça compte aussi !</h2>
            <p style={{ ...texte, marginBottom: 6 }}>{ton(
              'Ton avis aide Mon Jardin Intérieur à grandir. Prends soin de toi.',
              'Votre avis aide Mon Jardin Intérieur à grandir. Prenez soin de vous.'
            )}</p>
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
