import { useEffect, useState } from 'react'

// Renvoie la date locale du jour (AAAA-MM-JJ) et se met à jour quand le jour change :
// au retour sur l'appli (onglet ou appli mobile restés ouverts pendant la nuit) et à minuit.
const jourLocal = () => new Date().toLocaleDateString('fr-CA')

export function useJourCourant() {
  const [jour, setJour] = useState(jourLocal)
  useEffect(() => {
    const verifier = () => setJour(j => (j === jourLocal() ? j : jourLocal()))
    const minuit = new Date(); minuit.setHours(24, 0, 5, 0)
    const t = setTimeout(verifier, minuit - Date.now())
    document.addEventListener('visibilitychange', verifier)
    window.addEventListener('focus', verifier)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', verifier); window.removeEventListener('focus', verifier) }
  }, [jour])
  return jour
}
