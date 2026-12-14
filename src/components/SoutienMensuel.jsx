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
export const SOUTIEN_URL = 'https://buy.stripe.com/7sY7sK36Y78a0ru0J54Rq00'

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
  const encre = '#2f2630'
  const titre = { fontWeight: 400, fontSize: 34, lineHeight: 1.08, color: encre, margin: '0 0 14px', letterSpacing: '-.01em' }
  const texte = { fontSize: 15, lineHeight: 1.65, color: 'rgba(47,38,48,0.72)', margin: 0 }
  const boutonPlein = { position: 'relative', overflow: 'hidden', width: '100%', padding: '17px 22px', borderRadius: 18, border: 'none', background: palette.banniere, color: '#fff', fontSize: 16.5, fontWeight: 500, letterSpacing: '.01em', cursor: 'pointer', outline: 'none', boxShadow: `0 14px 30px ${palette.banniereOmbre}, inset 0 1px 0 rgba(255,255,255,.25)` }
  const boutonClair = { width: '100%', padding: '15px 22px', borderRadius: 18, border: `1px solid ${palette.audioBord}`, background: 'rgba(255,255,255,.6)', color: palette.audioTitre, fontSize: 15, fontWeight: 400, cursor: 'pointer', outline: 'none' }
  const libelles = ['', 'Pas convaincu', 'Peut mieux faire', 'Pas mal', 'Très bien', 'Je l’adore !']
  const image = `/soutien/${zen ? 'zen' : 'feerique'}.webp`

  // Grande illustration de l'univers, fondue dans le papier crème, avec une poussière de lumière
  const Visuel = ({ hauteur = 236, children }) => (
    <div style={{ position: 'relative', height: hauteur, overflow: 'hidden' }}>
      <img src={image} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 32%', animation: 'smZoom 14s ease-in-out infinite alternate' }}/>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,250,246,0) 45%, rgba(255,250,246,.7) 80%, #fffaf6 100%)' }}/>
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} aria-hidden="true" style={{ position: 'absolute', left: `${4 + (i * 37) % 92}%`, bottom: `${10 + (i * 23) % 50}%`, width: 3 + (i % 3), height: 3 + (i % 3), borderRadius: '50%', background: 'rgba(255,240,200,.95)', boxShadow: '0 0 8px 2px rgba(255,225,150,.7)', animation: `smPoussiere ${5 + (i % 5)}s ${i * 0.45}s ease-in-out infinite` }}/>
      ))}
      <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 6 }}>
        <span style={{ padding: '6px 12px', borderRadius: 999, background: 'rgba(255,255,255,.72)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', fontSize: 11.5, letterSpacing: '.14em', textTransform: 'uppercase', color: encre }}>
          Soutien · {mois}
        </span>
        {!SOUTIEN_URL && <span style={{ padding: '6px 10px', borderRadius: 999, background: 'rgba(176,80,74,.85)', fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: '#fff' }}>Test</span>}
      </div>
      {children}
    </div>
  )
  const portrait = (taille) => <img src="/equipe/voix-gwenael.jpg" alt="" style={{ width: taille, height: taille, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '2px solid #fff', boxShadow: '0 4px 14px rgba(47,38,48,0.16)' }}/>

  return (
    <div className="sm-pop" onClick={e => e.target === e.currentTarget && fermer()}
      style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(36,26,34,0.5)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, animation: 'smFond .45s ease' }}>
      <style>{`
        .sm-pop, .sm-pop button, .sm-pop textarea, .sm-pop p, .sm-pop span, .sm-pop div { font-family: 'Jost', sans-serif !important; }
        .sm-pop .sm-serif, .sm-pop .sm-serif * { font-family: 'Cormorant Garamond', Georgia, serif !important; }
        .sm-pop button:hover { border-color: inherit; }
        .sm-pop .sm-plein:hover { transform: translateY(-1px); }
        .sm-pop .sm-clair:hover { background: #fff !important; }
        .sm-pop .sm-plein, .sm-pop .sm-clair { transition: transform .2s, background .2s; }
        @keyframes smFond{from{opacity:0}to{opacity:1}}
        @keyframes smCarte{from{opacity:0;transform:translateY(24px) scale(.97)}to{opacity:1;transform:none}}
        @keyframes smZoom{from{transform:scale(1)}to{transform:scale(1.08)}}
        @keyframes smPoussiere{0%,100%{opacity:0;transform:translateY(0)}40%{opacity:1}100%{transform:translateY(-40px)}}
        @keyframes smReflet{0%{left:-60%}60%,100%{left:130%}}
        @keyframes smMonte{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes smEclat{0%{opacity:0;transform:rotate(var(--a)) translateY(0) scale(.4)}25%{opacity:1}100%{opacity:0;transform:rotate(var(--a)) translateY(-110px) scale(1)}}
      `}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="sm-titre"
        style={{ position: 'relative', width: '100%', maxWidth: 420, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', background: '#fffaf6', borderRadius: 30, boxShadow: '0 40px 100px rgba(30,20,28,0.40)', animation: 'smCarte .6s cubic-bezier(.2,.8,.2,1)' }}>
        <button onClick={fermer} aria-label="Fermer"
          style={{ position: 'absolute', top: 14, right: 14, zIndex: 3, width: 34, height: 34, minWidth: 0, padding: 0, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', color: encre, fontSize: 15, lineHeight: '34px', cursor: 'pointer' }}>✕</button>

        {etape === 'demande' && (
          <>
            <Visuel/>
            <div style={{ padding: '0 28px 24px', marginTop: -36, position: 'relative', animation: 'smMonte .7s .15s both' }}>
              <h2 id="sm-titre" className="sm-serif" style={titre}>
                Gardons ce jardin<br/><em style={{ color: palette.titreEm }}>libre et gratuit</em>
              </h2>
              <p style={texte}>
                {ton(
                  'Pas de publicité, pas d’abonnement, aucune donnée vendue. Si Mon Jardin Intérieur t’accompagne entre deux séances, 1 € ce mois‑ci l’aide à continuer de fleurir.',
                  'Pas de publicité, pas d’abonnement, aucune donnée vendue. Si Mon Jardin Intérieur vous accompagne entre deux séances, 1 € ce mois‑ci l’aide à continuer de fleurir.'
                )}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0 22px' }}>
                {portrait(46)}
                <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <div className="sm-serif" style={{ fontStyle: 'italic', fontSize: 21, color: encre }}>Gwenaël</div>
                  <div style={{ fontSize: 12.5, color: 'rgba(47,38,48,0.55)' }}>Hypnothérapeute, créateur de l’appli</div>
                </div>
              </div>

              <button ref={cta} className="sm-plein" onClick={soutenir} style={boutonPlein}>
                <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, width: '40%', background: 'linear-gradient(100deg, transparent, rgba(255,255,255,.35), transparent)', animation: 'smReflet 3.4s 1s ease-in-out infinite' }}/>
                <span style={{ position: 'relative' }}>Offrir 1&nbsp;€ ce mois-ci</span>
              </button>
              <button className="sm-clair" onClick={() => { localStorage.setItem(cle, 'refus'); setEtape('avis') }} style={{ ...boutonClair, marginTop: 10 }}>
                Non merci, je donne plutôt mon avis
              </button>

              <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '4px 14px', marginTop: 16, fontSize: 12, color: 'rgba(47,38,48,0.5)' }}>
                <span>🔒 Paiement Stripe</span><span>Sans engagement</span><span>Une fois par mois au plus</span>
              </div>
            </div>
          </>
        )}

        {etape === 'avis' && (
          <form onSubmit={envoyerAvis}>
            <Visuel hauteur={170}/>
            <div style={{ padding: '0 28px 22px', marginTop: -28, position: 'relative', textAlign: 'center' }}>
              <h2 id="sm-titre" className="sm-serif" style={titre}>{ton('Ton', 'Votre')} <em style={{ color: palette.titreEm }}>avis</em> compte</h2>
              <p style={{ ...texte, marginBottom: 14 }}>{ton('Comment trouves-tu Mon Jardin Intérieur ?', 'Comment trouvez-vous Mon Jardin Intérieur ?')}</p>
              <div role="radiogroup" aria-label="Note sur 5" style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" role="radio" aria-checked={note === n} aria-label={`${n} sur 5`} onClick={() => setNote(n)}
                    style={{ width: 48, height: 48, minWidth: 0, padding: 0, borderRadius: 14, border: 'none', background: n <= note ? 'rgba(232,176,74,.14)' : 'rgba(47,38,48,.04)', cursor: 'pointer', fontSize: 28, lineHeight: '48px', color: n <= note ? '#e3a63c' : 'rgba(47,38,48,0.2)', transform: n <= note ? 'translateY(-2px)' : 'none', transition: 'all .18s' }}>★</button>
                ))}
              </div>
              <p className="sm-serif" style={{ fontStyle: 'italic', fontSize: 18, color: palette.titreEm, minHeight: 24, margin: '10px 0 12px' }}>{libelles[note]}</p>
              <textarea rows={3} maxLength={1000} value={mot} onChange={e => setMot(e.target.value)}
                placeholder={ton('Ce que tu aimes, ce qui te manque, une idée…', 'Ce que vous aimez, ce qui vous manque, une idée…')}
                aria-label="Commentaire (facultatif)"
                style={{ width: '100%', boxSizing: 'border-box', borderRadius: 18, border: `1px solid ${palette.audioBord}`, background: '#fff', padding: '14px 16px', fontSize: 15, color: encre, resize: 'vertical', outline: 'none', marginBottom: 14 }}/>
              <button className="sm-plein" disabled={!note || envoi} style={{ ...boutonPlein, opacity: !note || envoi ? 0.45 : 1, cursor: !note || envoi ? 'default' : 'pointer' }}>
                {envoi ? 'Envoi…' : 'Envoyer mon avis'}
              </button>
              <button type="button" onClick={() => setEtape(null)} style={{ background: 'none', border: 'none', padding: '12px 6px 0', cursor: 'pointer', fontSize: 13.5, color: 'rgba(47,38,48,0.5)' }}>Plus tard</button>
            </div>
          </form>
        )}

        {etape === 'merci-paye' && (
          <div>
            <Visuel>
              <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '45%', pointerEvents: 'none' }}>
                {Array.from({ length: 16 }, (_, i) => (
                  <span key={i} style={{ position: 'absolute', left: -6, top: -6, fontSize: 14, color: i % 2 ? '#f2c66d' : '#fff', textShadow: '0 0 8px rgba(255,220,150,.9)', '--a': `${i * (360 / 16)}deg`, animation: `smEclat 1.8s ${(i % 4) * 0.06}s ease-out both` }}>{['♥', '✦', '●'][i % 3]}</span>
                ))}
              </div>
            </Visuel>
            <div style={{ padding: '0 28px 26px', marginTop: -36, position: 'relative', textAlign: 'center' }}>
              <h2 id="sm-titre" className="sm-serif" style={titre}>Merci <em style={{ color: palette.titreEm }}>du fond du cœur</em></h2>
              <p style={{ ...texte, marginBottom: 18 }}>{ton(
                'Grâce à toi, Mon Jardin Intérieur continue de fleurir, libre et sans publicité. Prends soin de toi.',
                'Grâce à vous, Mon Jardin Intérieur continue de fleurir, libre et sans publicité. Prenez soin de vous.'
              )}</p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 20 }}>
                {portrait(40)}<span className="sm-serif" style={{ fontStyle: 'italic', fontSize: 19, color: encre }}>Gwenaël</span>
              </div>
              <button ref={cta} className="sm-plein" onClick={() => setEtape(null)} style={boutonPlein}>Avec plaisir</button>
            </div>
          </div>
        )}

        {etape === 'merci-avis' && (
          <div>
            <Visuel hauteur={180}/>
            <div style={{ padding: '0 28px 28px', marginTop: -30, position: 'relative', textAlign: 'center' }}>
              <h2 id="sm-titre" className="sm-serif" style={titre}>Merci, <em style={{ color: palette.titreEm }}>ça compte aussi</em></h2>
              <p style={texte}>{ton(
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
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: 'fit-content', margin: '10px auto 0', padding: '8px 18px', borderRadius: 999, background: 'rgba(255,255,255,.92)', border: '1px solid rgba(255,255,255,.95)', boxShadow: '0 6px 20px rgba(60,40,30,.14)', backdropFilter: 'blur(6px)', fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 500, color: 'rgba(30,22,12,.78)' }}>
      <span aria-hidden="true" style={{ position: 'relative', display: 'inline-block', fontSize: 19, letterSpacing: 2, lineHeight: 1 }}>
        <span style={{ color: 'rgba(15,42,8,.16)' }}>★★★★★</span>
        <span style={{ position: 'absolute', inset: 0, width: `${pct}%`, overflow: 'hidden', whiteSpace: 'nowrap', color: '#e8b04a' }}>★★★★★</span>
      </span>
      <span>{moy} · {s.n} avis</span>
    </div>
  )
}
