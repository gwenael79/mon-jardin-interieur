import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../core/supabaseClient'
import { ADMIN_IDS, AdminNav } from './AdminPage'

// Admin → Avis : avis laissés depuis la fenêtre de soutien mensuel.
// Un avis arrive « en attente » ; seuls les avis validés comptent dans les étoiles
// de la page de connexion.

const css = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300&family=Jost:wght@300;400;500&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
.av-root{font-family:'Jost',sans-serif;background:#2b2f33;min-height:100vh;width:100%;color:#fff;display:flex;flex-direction:column}
.av-top{border-bottom:1px solid rgba(255,255,255,0.10);background:#353a3f;position:sticky;top:0;z-index:10}
.av-body{flex:1;padding:28px 40px;max-width:820px;width:100%}
.av-chip{padding:6px 14px;border-radius:20px;font-size:13px;cursor:pointer;border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.06);color:rgba(255,255,255,0.75);font-family:'Jost',sans-serif}
.av-chip.on{background:rgba(150,212,133,0.15);border-color:rgba(150,212,133,0.40);color:#c8f0b8}
.av-card{background:#3d4248;border-radius:14px;border:1px solid rgba(255,255,255,0.08);padding:16px 18px}
.av-card.attente{border-color:rgba(232,180,60,0.35)}
.av-btn{padding:8px 16px;border-radius:8px;font-size:13px;cursor:pointer;font-family:'Jost',sans-serif;color:#fff;border:1px solid rgba(255,255,255,0.20);background:rgba(255,255,255,0.08)}
.av-btn.ok{background:rgba(100,180,80,0.22);border-color:rgba(150,212,133,0.5)}
.av-btn.non{background:rgba(220,90,80,0.16);border-color:rgba(220,110,100,0.45)}
.av-btn:disabled{opacity:.4;cursor:default}
@media(max-width:700px){.av-body{padding:20px 16px}}
`
const LIBELLE = { attente: 'En attente', valide: 'Validé', refuse: 'Refusé' }
const COULEUR = { attente: '#f0d878', valide: '#c8f0b8', refuse: '#f0a8a0' }

export function AdminAvisPage() {
  const { user, signOut } = useAuth()
  const isAdmin = ADMIN_IDS.includes(user?.id)
  const [avis, setAvis] = useState(null)
  const [noms, setNoms] = useState({})
  const [filtre, setFiltre] = useState('attente')
  const [erreur, setErreur] = useState(null)
  const [enCours, setEnCours] = useState(null)

  async function charger() {
    const { data, error } = await supabase.from('app_avis').select('*').order('created_at', { ascending: false })
    if (error) { setErreur(error.message); setAvis([]); return }
    setAvis(data || [])
    const ids = [...new Set((data || []).map(a => a.user_id).filter(Boolean))]
    if (ids.length) {
      const { data: us } = await supabase.from('users').select('id, display_name, email').in('id', ids)
      setNoms(Object.fromEntries((us || []).map(u => [u.id, u.display_name || u.email || ''])))
    }
  }
  useEffect(() => { if (isAdmin) charger() }, [isAdmin]) // eslint-disable-line react-hooks/exhaustive-deps

  async function changer(id, statut) {
    setEnCours(id)
    const { error } = await supabase.from('app_avis').update({ statut }).eq('id', id)
    if (error) setErreur(error.message)
    else setAvis(l => l.map(a => a.id === id ? { ...a, statut } : a))
    setEnCours(null)
  }
  async function supprimer(id) {
    if (!window.confirm('Supprimer définitivement cet avis ?')) return
    setEnCours(id)
    const { error } = await supabase.from('app_avis').delete().eq('id', id)
    if (error) setErreur(error.message)
    else setAvis(l => l.filter(a => a.id !== id))
    setEnCours(null)
  }

  if (!isAdmin) return null
  const liste = (avis || []).filter(a => filtre === 'tous' || a.statut === filtre)
  const nb = s => (avis || []).filter(a => a.statut === s).length
  const valides = (avis || []).filter(a => a.statut === 'valide')
  const moyenne = valides.length ? (valides.reduce((t, a) => t + a.note, 0) / valides.length).toFixed(1).replace('.', ',') : '–'

  return (
    <div className="av-root">
      <style>{css}</style>
      <div className="av-top">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: "'Cormorant Garamond',serif", fontSize: 18 }}>
            Mon <em style={{ color: '#96d485' }}>Jardin</em>
            <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, color: 'rgba(255,255,255,0.4)', letterSpacing: '.2em' }}>AVIS</span>
          </div>
          <button className="av-btn" onClick={() => { signOut(); window.location.href = '/' }}>Déconnexion</button>
        </div>
        <div style={{ padding: '4px 40px 10px', overflow: 'hidden' }}>
          <AdminNav current="#avis" />
        </div>
      </div>

      <div className="av-body">
        <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 26, fontWeight: 300, marginBottom: 4 }}>⭐ Avis des utilisateurs</div>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 18 }}>
          Affichés sur la page de connexion : {valides.length} avis validé{valides.length > 1 ? 's' : ''} · moyenne {moyenne} / 5
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
          {[['attente', `En attente (${nb('attente')})`], ['valide', `Validés (${nb('valide')})`], ['refuse', `Refusés (${nb('refuse')})`], ['tous', 'Tous']].map(([v, l]) => (
            <button key={v} className={`av-chip${filtre === v ? ' on' : ''}`} onClick={() => setFiltre(v)}>{l}</button>
          ))}
        </div>

        {erreur && <div style={{ color: '#f0a8a0', fontSize: 13, marginBottom: 12 }}>Erreur : {erreur}</div>}
        {avis === null && <div style={{ color: 'rgba(255,255,255,0.5)' }}>Chargement…</div>}
        {avis && !liste.length && (
          <div style={{ padding: 28, textAlign: 'center', fontStyle: 'italic', color: 'rgba(255,255,255,0.45)', background: '#3d4248', borderRadius: 12, border: '1px dashed rgba(255,255,255,0.12)' }}>
            Aucun avis ici pour l'instant.
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {liste.map(a => (
            <div key={a.id} className={`av-card ${a.statut}`}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: '#e8b04a', fontSize: 18, letterSpacing: 2 }}>{'★'.repeat(a.note)}<span style={{ color: 'rgba(255,255,255,0.18)' }}>{'★'.repeat(5 - a.note)}</span></span>
                  <span style={{ fontSize: 12, padding: '2px 9px', borderRadius: 10, border: `1px solid ${COULEUR[a.statut]}55`, color: COULEUR[a.statut] }}>{LIBELLE[a.statut]}</span>
                </div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
                  {noms[a.user_id] || 'Utilisateur'} · {a.ambiance === 'zen' ? 'zen' : 'féerique'} · {new Date(a.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </div>
              </div>
              <p style={{ margin: '10px 0 12px', fontSize: 15, lineHeight: 1.55, color: a.commentaire ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.4)', fontStyle: a.commentaire ? 'normal' : 'italic', whiteSpace: 'pre-wrap' }}>
                {a.commentaire || 'Sans commentaire'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {a.statut !== 'valide' && <button className="av-btn ok" disabled={enCours === a.id} onClick={() => changer(a.id, 'valide')}>✓ Valider</button>}
                {a.statut !== 'refuse' && <button className="av-btn non" disabled={enCours === a.id} onClick={() => changer(a.id, 'refuse')}>✕ Refuser</button>}
                {a.statut !== 'attente' && <button className="av-btn" disabled={enCours === a.id} onClick={() => changer(a.id, 'attente')}>Remettre en attente</button>}
                <button className="av-btn" disabled={enCours === a.id} onClick={() => supprimer(a.id)} style={{ marginLeft: 'auto' }}>Supprimer</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
