import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../core/supabaseClient'
import { AvisEtoiles } from '../components/SoutienMensuel'
import { VideoPresentation } from '../components/VideoPresentation'

const FLOWER_NAMES = [
  'Aubépine','Cèdre','Pivoine','Iris','Verveine','Jasmin','Glycine',
  'Lilas','Noisetier','Pervenche','Sauge','Lavande','Magnolia','Acacia',
  'Clématite','Bruyère','Capucine','Gentiane','Muguet','Orchidée','Tilleul',
  'Violette','Camélia','Renoncule','Mimosa','Angélique','Bouleau','Eglantine',
  'Chèvrefeuille','Coquelicot',
]

const css = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400;1,600&family=Jost:wght@200;300;400;500;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;width:100%}

@keyframes authFadeIn { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
@keyframes authSlideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
@keyframes authImgOut { from{opacity:1} to{opacity:0;transform:scale(1.04)} }
@keyframes authFormIn { from{opacity:0;transform:scale(.97)} to{opacity:1;transform:scale(1)} }

.auth-wrap {
  position:fixed; inset:0; font-family:'Jost',sans-serif; overflow-y:auto;
}
.auth-bg {
  position:fixed; inset:0;
  background:#c8dfa0;
}
.auth-bg img {
  width:100%; height:100%; object-fit:cover; object-position:center 45%; opacity:1;
}

/* ── Layout une colonne centrée ── */
.auth-layout {
  position:relative; z-index:1;
  min-height:100%;
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:22px; padding:32px 20px;
}
.auth-col {
  width:min(420px,100%);
  display:flex; flex-direction:column; align-items:center; text-align:center;
  gap:22px;
  animation:authFadeIn .7s cubic-bezier(.22,1,.36,1) both;
}
.auth-col .auth-btns { width:100%; }
/* Carte formulaire, à la place du titre */
.auth-card {
  position:relative; width:min(440px,100%);
  padding:58px 32px 32px; border-radius:24px;
  background:rgba(252,248,242,.96);
  border:1.5px solid rgba(180,210,140,.35);
  box-shadow:0 8px 40px rgba(60,100,20,.14);
  text-align:left;
  animation:authFormIn .4s cubic-bezier(.22,1,.36,1) both;
}

/* ── Textes colonne gauche ── */
.auth-logo-block {
  display:flex; flex-direction:column; align-items:center;
  gap:5px; margin-bottom:16px; text-align:center;
}
.auth-logo-circle {
  width:90px; height:90px; border-radius:50%;
  border:1.5px solid rgba(26,58,18,.28);
  background:rgba(255,255,255,.88);
  display:flex; align-items:center; justify-content:center;
  box-shadow:0 4px 16px rgba(60,100,20,.14);
}
.auth-logo-name { font-family:'Cormorant Garamond',serif; font-size:22px; font-weight:600; color:#0f2a08; }
.auth-logo-sub  { font-family:'Cormorant Garamond',serif; font-size:19px; font-style:italic; color:#2e7010; }

.auth-title {
  font-family:'Cormorant Garamond',serif;
  font-size:clamp(38px,4vw,54px); font-weight:600;
  line-height:1.18; color:#0f2a08; margin-bottom:10px; text-align:center;
}
.auth-title em { font-style:italic; color:#2e7010; }
.auth-sep { width:38px; height:2px; background:linear-gradient(to right,transparent,#4a8820,transparent); margin:0 auto 14px; }
.auth-subtitle {
  font-family:'Cormorant Garamond',serif;
  font-size:clamp(15px,1.6vw,19px); font-weight:400;
  line-height:1.65; color:rgba(15,42,8,.88); text-align:center; margin-bottom:0;
}



/* Boutons */
.auth-btn-primary {
  width:100%; padding:13px 24px; border-radius:50px;
  border:1.5px solid rgba(42,104,8,.55);
  background:rgba(42,104,8,.55);
  backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px);
  color:#fff; font-size:15px; font-weight:600; letter-spacing:.02em;
  font-family:'Jost',sans-serif; cursor:pointer;
  box-shadow:0 4px 16px rgba(42,104,8,.20);
  transition:all .2s; margin-bottom:8px;
}
.auth-btn-primary:hover { background:rgba(42,104,8,.72); border-color:rgba(42,104,8,.72); }
.auth-btn-rituels {
  display:flex; align-items:center; justify-content:center; gap:10px;
  width:100%; padding:15px 24px; border-radius:50px; border:none; margin-bottom:12px;
  background:linear-gradient(135deg,#d89ab4 0%,#c07aa0 55%,#a8648c 100%);
  color:#fff; font-size:16px; font-weight:600; letter-spacing:.03em;
  font-family:'Jost',sans-serif; cursor:pointer; position:relative; overflow:hidden;
  box-shadow:0 8px 24px rgba(168,100,140,.35), inset 0 1px 0 rgba(255,255,255,.35);
  transition:transform .2s, box-shadow .2s;
}
.auth-btn-rituels::after {
  content:''; position:absolute; top:0; left:-60%; width:40%; height:100%;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);
  animation:authReflet 4.5s ease-in-out infinite;
}
@keyframes authReflet { 0%,60% { left:-60% } 100% { left:130% } }
.auth-btn-rituels:hover { transform:translateY(-1px); box-shadow:0 12px 30px rgba(168,100,140,.45), inset 0 1px 0 rgba(255,255,255,.35); }
.auth-btn-ghost {
  width:100%; padding:12px 24px; border-radius:50px;
  border:1.5px solid rgba(255,255,255,.55);
  background:rgba(255,255,255,.28);
  backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px);
  color:rgba(15,42,8,.90); font-size:14px; font-weight:400;
  font-family:'Jost',sans-serif; cursor:pointer;
  outline:none;
  transition:all .2s; margin-bottom:14px;
}
.auth-btn-ghost:hover { background:rgba(255,255,255,.48); border-color:rgba(42,104,8,.55); }
.auth-btn-ghost:focus { outline:2px solid rgba(42,104,8,.50); outline-offset:2px; }
.auth-tagline { text-align:center; font-size:18px; color:rgba(15,42,8,.70); letter-spacing:.03em; font-family:'Cormorant Garamond',serif; font-style:italic; }

/* ── Formulaires dans le cadre ── */
.auth-back-btn {
  position:absolute; top:14px; left:14px;
  width:32px; height:32px; border-radius:50%; border:none; padding:0;
  background:rgba(0,0,0,.07); color:rgba(30,20,8,.50);
  font-size:16px; cursor:pointer; display:flex; align-items:center; justify-content:center;
  transition:background .2s;
}
.auth-back-btn:hover { background:rgba(0,0,0,.14); }
.auth-form-title { font-family:'Cormorant Garamond',serif; font-size:26px; font-weight:400; color:#1a1208; margin-bottom:6px; }
.auth-form-sub   { font-size:13.5px; color:rgba(30,20,8,.50); margin-bottom:24px; line-height:1.6; }
.auth-field { margin-bottom:16px; }
.auth-label { font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:rgba(30,20,8,.42); margin-bottom:6px; display:block; }
.auth-input {
  width:100%; padding:12px 15px;
  background:rgba(255,255,255,.75); border:1.5px solid rgba(200,160,150,.28);
  border-radius:12px; font-size:14.5px; font-family:'Jost',sans-serif;
  color:#1a1208; outline:none; transition:border-color .2s;
}
.auth-input:focus { border-color:rgba(90,154,40,.50); background:rgba(255,255,255,.98); }
.auth-input::placeholder { color:rgba(30,20,8,.28); }
.auth-hint   { font-size:11px; color:rgba(30,20,8,.38); margin-top:4px; }
.auth-error  { font-size:12px; color:rgba(180,60,60,.90); padding:10px 14px; background:rgba(180,60,60,.07); border:1px solid rgba(180,60,60,.18); border-radius:10px; margin-bottom:12px; }
.auth-submit {
  width:100%; padding:14px; border-radius:50px; border:none;
  background:linear-gradient(135deg,#4a8a20,#2e6808);
  color:#fff; font-size:15px; font-weight:600; letter-spacing:.03em;
  font-family:'Jost',sans-serif; cursor:pointer;
  box-shadow:0 5px 18px rgba(42,104,8,.28); transition:filter .2s; margin-top:6px;
}
.auth-submit:hover { filter:brightness(1.08); }
.auth-video-lien { display:flex; align-items:center; justify-content:center; gap:9px; width:100%; margin:2px 0 4px; padding:8px 0; border:none; background:none; cursor:pointer;
  font-size:15px; font-weight:500; color:rgba(15,42,8,.82); letter-spacing:.01em; transition:color .2s; }
.auth-video-lien:hover { color:#0f2a08; }
.auth-video-play { width:28px; height:28px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; font-size:10px; padding-left:2px; box-sizing:border-box;
  background:rgba(255,255,255,.85); color:#a8648c; box-shadow:0 3px 10px rgba(120,80,60,.18); }
/* Le thème de l'appli impose sa police à tous les boutons et champs (!important) : on garde Jost ici */
.auth-wrap button, .auth-wrap input, .auth-wrap textarea { font-family:'Jost',sans-serif !important; }
.auth-submit:disabled { opacity:.4; cursor:not-allowed; filter:none; }
.auth-forgot { font-size:12px; color:rgba(30,20,8,.38); text-align:right; margin-top:5px; cursor:pointer; text-decoration:underline; }
.auth-switch { margin-top:18px; font-size:13px; color:rgba(30,20,8,.45); text-align:center; }
.auth-switch span { color:#4a8a20; cursor:pointer; font-weight:500; text-decoration:underline; }
.auth-footer { margin-top:14px; font-size:11px; color:rgba(30,20,8,.30); text-align:center; line-height:1.7; }

.auth-success { text-align:center; padding:20px 0; }
.auth-success-icon { font-size:48px; margin-bottom:16px; }
.auth-success-title { font-family:'Cormorant Garamond',serif; font-size:24px; color:#7a5a08; margin-bottom:10px; }
.auth-success-text { font-size:14px; font-weight:300; color:rgba(30,20,8,.60); line-height:1.75; }

/* ── Barre légale sous le cadre ── */
.auth-legal-bar {
  font-size:11px; color:rgba(30,20,8,.35);
  text-align:center; letter-spacing:.01em;
  font-family:'Jost',sans-serif; line-height:1;
}
.auth-legal-link {
  cursor:pointer; transition:color .15s;
  text-decoration:underline; text-underline-offset:2px;
}
.auth-legal-link:hover { color:rgba(30,20,8,.65); }

/* ── Modal légal ── */
.legal-modal-overlay {
  position:fixed; inset:0; z-index:1500;
  background:rgba(10,20,5,.52); backdrop-filter:blur(8px);
  display:flex; align-items:center; justify-content:center; padding:20px;
  animation:authFadeIn .22s ease both;
}
.legal-modal {
  background:#faf8f4; border-radius:20px;
  width:min(640px,100%); max-height:86vh;
  display:flex; flex-direction:column;
  box-shadow:0 20px 60px rgba(30,60,10,.20);
  border:1px solid rgba(180,210,140,.30);
  animation:authFormIn .3s cubic-bezier(.22,1,.36,1) both;
  position:relative; overflow:hidden;
}
.legal-modal-header {
  padding:22px 26px 16px; flex-shrink:0;
  border-bottom:1px solid rgba(200,190,175,.28);
  display:flex; align-items:center; justify-content:space-between;
}
.legal-modal-title {
  font-family:'Cormorant Garamond',serif;
  font-size:21px; font-weight:600; color:#1a1208;
}
.legal-modal-close {
  background:none; border:none; font-size:18px; cursor:pointer;
  color:rgba(30,20,8,.35); padding:4px; line-height:1;
  transition:color .15s; flex-shrink:0;
}
.legal-modal-close:hover { color:rgba(30,20,8,.70); }
.legal-modal-body {
  overflow-y:auto; padding:20px 26px 28px;
  font-size:12.5px; color:rgba(30,20,8,.72);
  line-height:1.85; font-family:'Jost',sans-serif;
  scrollbar-width:thin; scrollbar-color:rgba(90,154,40,.20) transparent;
}
.legal-modal-body h3 {
  font-family:'Cormorant Garamond',serif;
  font-size:15px; font-weight:600; color:#1a1208;
  margin:18px 0 5px; letter-spacing:.01em;
}
.legal-modal-body h3:first-child { margin-top:0; }
.legal-modal-body p { margin-bottom:9px; }
.legal-modal-body ul { margin:4px 0 10px 18px; }
.legal-modal-body li { margin-bottom:4px; }
.legal-modal-body strong { color:#1a1208; font-weight:600; }
.legal-ph {
  background:rgba(220,160,50,.14); color:#7a5010;
  border-radius:3px; padding:1px 4px;
  font-style:italic; font-size:11.5px;
}

/* Mobile */
@media(max-width:767px) {
  .auth-logo-circle { width:72px; height:72px; }
  .auth-logo-circle img { width:52px; height:52px; }
  .auth-logo-name { font-size:19px; }
  .auth-title { font-size:clamp(38px,10vw,54px); }
  .auth-card { padding:56px 22px 26px; }
}
`

const Ph = ({ children }) => <span className="legal-ph">{children}</span>

const LEGAL_DOCS = {
  mentions: {
    title: 'Mentions légales',
    content: (
      <div>
        <h3>Éditeur de l'application</h3>
        <p>
          Gwenael JEAUNEAU — Mon Jardin Intérieur<br/>
          Forme juridique : Auto-entrepreneur<br/>
          SIRET : 41403849700064<br/>
          Siège social : 95 boulevard de l'Atlantique, 79000 Niort<br/>
          Email : bonjour@monjardininterieur.com<br/>
          Directeur de la publication : Gwenael JEAUNEAU
        </p>
        <h3>Hébergement</h3>
        <p>
          <strong>Base de données :</strong> Supabase Inc. — 970 Trestle Glen Rd, Oakland, CA 94610, États-Unis<br/>
          <strong>Application web :</strong> Vercel Inc. — 340 Pine Street Suite 900, San Francisco, CA 94104, États-Unis
        </p>
        <h3>Propriété intellectuelle</h3>
        <p>L'ensemble des contenus de l'application Mon Jardin Intérieur (textes, visuels, interfaces, logotypes, code) est protégé par le droit d'auteur et appartient à Gwenael JEAUNEAU — Mon Jardin Intérieur ou à ses ayants droit. Toute reproduction, même partielle, est interdite sans autorisation écrite préalable.</p>
        <h3>Avertissement</h3>
        <p>Mon Jardin Intérieur est un outil de bien-être personnel et d'accompagnement émotionnel. Il ne constitue en aucun cas un acte médical, psychologique ou thérapeutique, et ne saurait se substituer à un suivi professionnel de santé.</p>
        <p style={{color:'rgba(30,20,8,.45)',fontSize:'11px',marginTop:14}}>Dernière mise à jour : 16/05/2026</p>
      </div>
    ),
  },
  cgv: {
    title: 'Conditions Générales de Vente',
    content: (
      <div>
        <h3>1. Objet</h3>
        <p>Les présentes Conditions Générales de Vente (CGV) régissent la souscription aux abonnements Premium de l'application Mon Jardin Intérieur, éditée par Gwenael JEAUNEAU — Mon Jardin Intérieur, ci-après « l'Éditeur ».</p>
        <h3>2. Prix et modalités de paiement</h3>
        <p>L'abonnement Premium est proposé en trois formules :</p>
        <ul>
          <li><strong>Mensuel :</strong> 7,99 € TTC / mois — résiliable à tout moment</li>
          <li><strong>Annuel :</strong> 59,00 € TTC / an (soit 4,92 € / mois, −38 %) — engagement 12 mois</li>
          <li><strong>Tarif soutien :</strong> prix libre, minimum 59 € pour 12 mois</li>
        </ul>
        <p>Le paiement est effectué par carte bancaire via <strong>Stripe</strong>, plateforme sécurisée. Les données de paiement ne sont pas stockées par l'Éditeur.</p>
        <h3>3. Droit de rétractation</h3>
        <p>Conformément à l'article L.221-28 du Code de la consommation, <strong>le droit de rétractation de 14 jours ne s'applique pas</strong> aux contenus numériques dont l'exécution a commencé avec votre accord exprès avant l'expiration du délai légal.</p>
        <p>Pour tout autre achat, vous disposez de 14 jours à compter de la date de souscription pour exercer votre droit de rétractation, par email à bonjour@monjardininterieur.com.</p>
        <h3>4. Durée et résiliation</h3>
        <p>L'abonnement est souscrit pour une durée d'un an, renouvelable tacitement. Vous pouvez résilier à tout moment depuis votre espace personnel. La résiliation prend effet à l'échéance de la période en cours, sans remboursement au prorata.</p>
        <h3>5. Responsabilité</h3>
        <p>L'Éditeur s'engage à maintenir l'application disponible 24h/24, sauf interruptions de maintenance ou cas de force majeure. En cas d'indisponibilité prolongée imputable à l'Éditeur, un avoir ou un remboursement au prorata pourra être accordé sur demande.</p>
        <p>L'Éditeur ne saurait être tenu responsable des dommages indirects, pertes de données ou préjudices résultant de l'utilisation de l'application.</p>
        <h3>6. Litiges et droit applicable</h3>
        <p>En cas de litige, une solution amiable sera recherchée en priorité. À défaut, les tribunaux compétents de Niort seront saisis. Le droit français est applicable.</p>
        <p>Conformément à l'article L.612-1 du Code de la consommation, tout consommateur peut recourir gratuitement à un médiateur de la consommation : <Ph>[Nom et coordonnées du médiateur]</Ph>.</p>
        <p style={{color:'rgba(30,20,8,.45)',fontSize:'11px',marginTop:14}}>Dernière mise à jour : 16/05/2026</p>
      </div>
    ),
  },
  confidentialite: {
    title: 'Politique de confidentialité',
    content: (
      <div>
        <h3>Responsable du traitement</h3>
        <p>Gwenael JEAUNEAU — Mon Jardin Intérieur — bonjour@monjardininterieur.com<br/>
        95 boulevard de l'Atlantique, 79000 Niort</p>
        <h3>Données collectées</h3>
        <ul>
          <li><strong>Données d'inscription :</strong> email, prénom/pseudo, date de naissance</li>
          <li><strong>Données de profil :</strong> fleur choisie, niveau, contenus créés (bilans émotionnels, rituels)</li>
          <li><strong>Données de navigation :</strong> logs de connexion, interactions dans l'application</li>
          <li><strong>Données de paiement :</strong> traitées par <strong>Stripe</strong> — non stockées chez l'Éditeur</li>
        </ul>
        <h3>Finalités et bases légales</h3>
        <ul>
          <li>Fourniture et gestion du service → <strong>Exécution du contrat</strong></li>
          <li>Amélioration de l'application → <strong>Intérêt légitime</strong></li>
          <li>Communications marketing → <strong>Consentement</strong></li>
          <li>Obligations comptables et légales → <strong>Obligation légale</strong></li>
        </ul>
        <h3>Durée de conservation</h3>
        <p>Les données sont conservées pendant toute la durée du compte, puis 3 ans après sa suppression ou la résiliation définitive, sauf obligation légale contraire (ex : données comptables conservées 10 ans).</p>
        <h3>Destinataires des données</h3>
        <p>Vos données sont traitées par les sous-traitants suivants :</p>
        <ul>
          <li><strong>Supabase</strong> — hébergement base de données (USA, clauses contractuelles types UE)</li>
          <li><strong>Vercel</strong> — hébergement application (USA, clauses contractuelles types UE)</li>
          <li><strong>Systeme.io</strong> — gestion des emails et automatisations marketing</li>
          <li><strong>Stripe</strong> — traitement sécurisé des paiements</li>
        </ul>
        <h3>Vos droits (RGPD)</h3>
        <p>Vous disposez des droits suivants : accès, rectification, suppression, portabilité, opposition, limitation du traitement. Pour les exercer : rgpd@monjardininterieur.com.</p>
        <p>Vous pouvez également introduire une réclamation auprès de la <strong>CNIL</strong> : <a href="https://www.cnil.fr" target="_blank" rel="noreferrer" style={{color:'#4a8a20'}}>www.cnil.fr</a></p>
        <p style={{color:'rgba(30,20,8,.45)',fontSize:'11px',marginTop:14}}>Dernière mise à jour : 16/05/2026</p>
      </div>
    ),
  },
  cgu: {
    title: "Conditions Générales d'Utilisation",
    content: (
      <div>
        <h3>1. Accès au service</h3>
        <p>L'accès à Mon Jardin Intérieur est réservé aux personnes âgées de <strong>10 ans et plus</strong>. Les mineurs de moins de 16 ans doivent disposer de l'autorisation d'un représentant légal. L'inscription au plan de base est gratuite.</p>
        <h3>2. Compte utilisateur</h3>
        <p>Vous êtes responsable de la confidentialité de vos identifiants. Tout accès depuis votre compte vous est imputable. En cas de compromission, contactez-nous immédiatement à bonjour@monjardininterieur.com.</p>
        <h3>3. Contenu utilisateur</h3>
        <p>Vos bilans émotionnels et contenus personnels restent <strong>privés par défaut</strong>. Vous conservez l'entière propriété de vos données. En participant au Jardin Collectif, vous acceptez que vos contributions anonymisées soient visibles par la communauté selon les paramètres choisis.</p>
        <h3>4. Règles de la communauté</h3>
        <p>Sont strictement interdits dans l'espace communautaire :</p>
        <ul>
          <li>Propos haineux, discriminatoires ou à caractère offensant</li>
          <li>Contenus à caractère médical ou thérapeutique non qualifié</li>
          <li>Spam, démarchage commercial non autorisé</li>
          <li>Usurpation d'identité</li>
          <li>Partage de contenus protégés par le droit d'auteur sans autorisation</li>
        </ul>
        <p>L'Éditeur se réserve le droit de suspendre ou supprimer tout compte en infraction, sans préavis.</p>
        <h3>5. Propriété intellectuelle</h3>
        <p>Les contenus de l'application (rituels, outils, design, algorithmes) sont la propriété de Gwenael JEAUNEAU — Mon Jardin Intérieur. Toute reproduction, redistribution ou exploitation commerciale est interdite sans autorisation écrite préalable.</p>
        <h3>6. Modification des CGU</h3>
        <p>L'Éditeur peut modifier les présentes CGU. Vous serez informé(e) par email 30 jours avant l'entrée en vigueur des nouvelles conditions. La poursuite de l'utilisation du service vaut acceptation.</p>
        <p style={{color:'rgba(30,20,8,.45)',fontSize:'11px',marginTop:14}}>Dernière mise à jour : 16/05/2026</p>
      </div>
    ),
  },
  cookies: {
    title: 'Politique de cookies',
    content: (
      <div>
        <h3>Qu'est-ce qu'un cookie ?</h3>
        <p>Un cookie est un petit fichier texte déposé sur votre appareil lors de la visite d'un site ou de l'utilisation d'une application. Il permet de conserver certaines informations entre vos sessions.</p>
        <h3>Cookies essentiels — toujours actifs</h3>
        <p>Ces cookies sont indispensables au fonctionnement de l'application. Ils ne peuvent pas être désactivés.</p>
        <ul>
          <li><strong>Session d'authentification Supabase</strong> — maintient votre connexion active</li>
          <li><strong>Préférences de l'application</strong> — thème, paramètres d'affichage</li>
          <li><strong>Sécurité</strong> — protection contre les requêtes frauduleuses (CSRF)</li>
        </ul>
        <h3>Cookies analytiques</h3>
        <p>Aucun outil de mesure d'audience n'est actuellement utilisé. Aucun cookie analytique n'est déposé sur votre appareil.</p>
        <h3>Cookies tiers</h3>
        <ul>
          <li><strong>Stripe</strong> — déposés uniquement lors du processus de paiement</li>
        </ul>
        <h3>Durée de conservation</h3>
        <p>Les cookies de session expirent à la fermeture du navigateur. Les cookies persistants ont une durée maximale de <strong>13 mois</strong>, conformément aux recommandations de la CNIL.</p>
        <h3>Gérer vos préférences</h3>
        <p>Vous pouvez à tout moment modifier vos préférences cookies via les paramètres de votre navigateur (Chrome, Firefox, Safari…). La désactivation des cookies essentiels peut altérer significativement le fonctionnement de l'application.</p>
        <p>Pour toute question : bonjour@monjardininterieur.com</p>
        <p style={{color:'rgba(30,20,8,.45)',fontSize:'11px',marginTop:14}}>Dernière mise à jour : 16/05/2026</p>
      </div>
    ),
  },
}

function translateAuthError(msg) {
  if (!msg) return msg
  const m = msg.toLowerCase()
  if (m.includes('password should be at least') || m.includes('password must be at least'))
    return 'Le mot de passe doit contenir au moins 8 caractères.'
  if (m.includes('password should contain') || m.includes('password must contain'))
    return 'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre.'
  if (m.includes('password is too weak') || m.includes('weak password'))
    return 'Le mot de passe est trop faible. Ajoutez des majuscules, chiffres ou caractères spéciaux.'
  if (m.includes('email already registered') || m.includes('user already registered') || m.includes('already been registered'))
    return 'Cette adresse email est déjà utilisée.'
  if (m.includes('invalid email'))
    return 'Adresse email invalide.'
  if (m.includes('invalid login credentials') || m.includes('invalid credentials'))
    return 'Email ou mot de passe incorrect.'
  if (m.includes('email not confirmed'))
    return 'Veuillez confirmer votre adresse email avant de vous connecter.'
  if (m.includes('too many requests'))
    return 'Trop de tentatives. Veuillez patienter quelques minutes.'
  return msg
}

export function AuthPage({ initialView = 'login', resetError, onPasswordUpdated }) {
  const { signIn } = useAuth()

  // 'image' | 'login' | 'register' | 'reset' | 'newpassword'
  const [rightPanel, setRightPanel] = useState(
    initialView !== 'login' ? initialView : 'image'
  )
  const [voirVideo,    setVoirVideo]    = useState(false)
  const [email,        setEmail]        = useState('')
  const [password,     setPassword]     = useState('')
  const [displayName,  setDisplayName]  = useState('')
  const [newPassword,  setNewPassword]  = useState('')
  const [isLoading,    setIsLoading]    = useState(false)
  const [error,        setError]        = useState(resetError ?? null)
  const [resetSent,    setResetSent]    = useState(false)
  const [success,      setSuccess]      = useState(false)
  const [showLegal,    setShowLegal]    = useState(null)

  const hasLoggedInBefore = !!localStorage.getItem('mji_has_logged_in')

  useEffect(() => {
    if (localStorage.getItem('mji_go_register') === '1') {
      localStorage.removeItem('mji_go_register')
      setRightPanel('register')
    }
  }, [])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRightPanel('newpassword')
    })
    return () => subscription.unsubscribe()
  }, [])

  const goTo = (panel) => { setRightPanel(panel); setError(null); setResetSent(false) }

  async function handleSignIn(e) {
    e.preventDefault()
    setError(null); setIsLoading(true)
    try {
      await signIn(email, password)
      localStorage.setItem('mji_has_logged_in', '1')
    } catch (err) { setError(translateAuthError(err.message)) }
    finally { setIsLoading(false) }
  }

  // ── Envoi Systeme.io PARTICULIER ──
  // Envoyé après le upsert users réussi avec session active.
  // À ce stade le compte est confirmé, le parcours particulier est irréversible.
  async function handleSignUp(e) {
    e.preventDefault()
    if (!displayName.trim()) { setError('Veuillez choisir un prénom ou pseudo.'); return }
    setError(null); setIsLoading(true)
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email, password,
        options: { data: { display_name: displayName.trim() } }
      })
      if (signUpError) throw new Error(translateAuthError(signUpError.message))
      if (data?.user && data.session) {
        // Accès direct : plus de choix de fleur imposé après l'inscription — une
        // fleur est assignée au hasard, modifiable plus tard dans les paramètres.
        const randomFlower = FLOWER_NAMES[Math.floor(Math.random() * FLOWER_NAMES.length)]
        await supabase.from('users').upsert({
          id: data.user.id, email: data.user.email,
          display_name: displayName.trim(), flower_name: randomFlower,
        }, { onConflict: 'id' })

        // Envoi Systeme.io : email + prénom + tag particulier (SYSTEMEIO_TAG_ID)
        try {
          const payload = {
            record: {
              email:  data.user.email,
              prenom: displayName.trim(),
              role:   'particulier',
            },
          }
          console.log('[Systeme.io particulier] session access_token présent:', !!data.session.access_token)
          console.log('[Systeme.io particulier] payload:', JSON.stringify(payload))

          const { data: fnData, error: fnError } = await supabase.functions.invoke('register-to-systemeio', {
            headers: { Authorization: `Bearer ${data.session.access_token}` },
            body: payload,
          })
          console.log('[Systeme.io particulier] réponse fn:', JSON.stringify(fnData), '| erreur:', fnError)
        } catch(sioErr) {
          console.error('[Systeme.io particulier] exception:', sioErr)
        }
      } else { setSuccess(true) }
    } catch (err) { setError(err.message) }
    finally { setIsLoading(false) }
  }

  async function handleResetPassword(e) {
    e.preventDefault()
    if (!email.trim()) { setError('Veuillez saisir votre email.'); return }
    setError(null); setIsLoading(true)
    try {
      const { error: re } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/?reset=true' })
      if (re) throw new Error(re.message)
      setResetSent(true)
    } catch (err) { setError(err.message) }
    finally { setIsLoading(false) }
  }

  async function handleSetNewPassword(e) {
    e.preventDefault()
    if (newPassword.length < 8) { setError('8 caractères minimum.'); return }
    if (!/[A-Z]/.test(newPassword)) { setError('Au moins une majuscule.'); return }
    if (!/[a-z]/.test(newPassword)) { setError('Au moins une minuscule.'); return }
    setError(null); setIsLoading(true)
    try {
      const { error: ue } = await supabase.auth.updateUser({ password: newPassword })
      if (ue) throw new Error(translateAuthError(ue.message))
      if (onPasswordUpdated) onPasswordUpdated()
      else { goTo('login'); setNewPassword('') }
    } catch (err) { setError(err.message) }
    finally { setIsLoading(false) }
  }

  return (
    <>
    <div className="auth-wrap">
      <style>{css}</style>
      <div className="auth-bg">
        <img src="/fond1.png" alt=""/>
      </div>
      <div style={{ position:'fixed', inset:0, background:'rgba(240,236,220,.35)', zIndex:0 }}/>

      <div className="auth-layout">
        {/* ── Accueil : logo, titre, 2 boutons ── */}
        {rightPanel === 'image' ? (
          <div className="auth-col">
            <div className="auth-logo-block" style={{ marginBottom:0 }}>
              <div className="auth-logo-circle">
                <img src="/icons/icon-512.png" alt="" style={{ width:'75%', height:'75%', borderRadius:'50%' }}/>
              </div>
              <div className="auth-logo-name">Mon <em style={{ fontStyle:'normal', color:'#2e7010' }}>Jardin</em> Intérieur</div>
            </div>

            <h1 className="auth-title" style={{ marginBottom:0 }}>
              Aujourd&rsquo;hui&hellip;<br/>comment va votre<br/><em>jardin intérieur</em> ?
            </h1>

            <div className="auth-btns">
              <button className="auth-btn-rituels" onClick={() => goTo('login')}>
                <span aria-hidden="true">✿</span> Accéder aux rituels
              </button>
              <button className="auth-btn-primary" onClick={() => goTo('register')}>
                M'inscrire la première fois
              </button>
              <button className="auth-video-lien" onClick={() => setVoirVideo(true)}>
                <span className="auth-video-play" aria-hidden="true">▶</span> Découvrir l’appli en 1 minute
              </button>
              <AvisEtoiles />
              {voirVideo && <VideoPresentation onClose={() => setVoirVideo(false)} />}
            </div>
          </div>
        ) : (
          <div className="auth-card">

            {/* ── FORMULAIRE CONNEXION ── */}
            {rightPanel === 'login' && (
              <div>
                <button className="auth-back-btn" onClick={() => goTo('image')}>←</button>
                <div className="auth-form-title">{hasLoggedInBefore ? 'Bon retour 🌿' : 'Bienvenue 🌱'}</div>
                <div className="auth-form-sub">Votre espace de bien-être vous attend</div>
                <form onSubmit={handleSignIn}>
                  <div className="auth-field">
                    <label className="auth-label">Email</label>
                    <input className="auth-input" type="email" placeholder="votre@email.com" value={email} onChange={e=>setEmail(e.target.value)} required autoFocus/>
                  </div>
                  <div className="auth-field">
                    <label className="auth-label">Mot de passe</label>
                    <input className="auth-input" type="password" placeholder="••••••••" value={password} onChange={e=>setPassword(e.target.value)} required/>
                    <div className="auth-forgot" onClick={() => goTo('reset')}>Mot de passe oublié ?</div>
                  </div>
                  {error && <div className="auth-error">{error}</div>}
                  <button className="auth-submit" type="submit" disabled={isLoading}>{isLoading ? '…' : 'Entrer dans mon Espace'}</button>
                </form>
                <div className="auth-switch">Première visite ? <span onClick={() => goTo('register')}>M'inscrire la première fois</span></div>
                <div className="auth-footer">Votre espace est privé par défaut.</div>
              </div>
            )}

            {/* ── FORMULAIRE INSCRIPTION ── */}
            {rightPanel === 'register' && !success && (
              <div>
                <button className="auth-back-btn" onClick={() => goTo('image')}>←</button>
                <div className="auth-form-title" style={{ marginBottom:26, lineHeight:1.25 }}>Créez votre espace <span style={{ whiteSpace:'nowrap' }}>de bien-être</span></div>
                <form onSubmit={handleSignUp}>
                  <div className="auth-field">
                    <label className="auth-label">Prénom ou pseudo</label>
                    <input className="auth-input" type="text" placeholder="Comment souhaitez-vous être appelé·e ?" value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength={40} autoFocus/>
                    <div className="auth-hint">Modifiable plus tard</div>
                  </div>
                  <div className="auth-field">
                    <label className="auth-label">Email</label>
                    <input className="auth-input" type="email" placeholder="votre@email.com" value={email} onChange={e=>setEmail(e.target.value)} required/>
                  </div>
                  <div className="auth-field">
                    <label className="auth-label">Mot de passe</label>
                    <input className="auth-input" type="password" placeholder="8 caractères min." value={password} onChange={e=>setPassword(e.target.value)} required minLength={8}/>
                  </div>
                  {error && <div className="auth-error">{error}</div>}
                  <button className="auth-submit" type="submit" disabled={isLoading}>{isLoading ? '…' : 'Créer mon Espace'}</button>
                </form>
                <div className="auth-switch">Déjà un compte ? <span onClick={() => goTo('login')}>Me connecter</span></div>
              </div>
            )}

            {/* Confirmation email */}
            {rightPanel === 'register' && success && (
              <div>
                <div className="auth-success">
                  <div className="auth-success-icon">✉️</div>
                  <div className="auth-success-title">Vérifiez votre email</div>
                  <div className="auth-success-text">Un lien de confirmation a été envoyé à<br/><strong style={{color:'#1a1208'}}>{email}</strong></div>
                </div>
              </div>
            )}

            {/* ── RESET MOT DE PASSE ── */}
            {rightPanel === 'reset' && (
              <div>
                <button className="auth-back-btn" onClick={() => goTo('login')}>←</button>
                <div className="auth-form-title">Réinitialiser 🔑</div>
                <div className="auth-form-sub">Recevez un lien par email</div>
                {resetSent ? (
                  <div className="auth-success">
                    <div className="auth-success-icon">📬</div>
                    <div className="auth-success-title">Email envoyé !</div>
                    <div className="auth-success-text">Vérifiez vos spams si besoin.</div>
                    <div className="auth-forgot" style={{textAlign:'center',marginTop:16}} onClick={() => goTo('login')}>← Retour à la connexion</div>
                  </div>
                ) : (
                  <form onSubmit={handleResetPassword}>
                    <div className="auth-field">
                      <label className="auth-label">Email</label>
                      <input className="auth-input" type="email" placeholder="votre@email.com" value={email} onChange={e=>setEmail(e.target.value)} required autoFocus/>
                    </div>
                    {error && <div className="auth-error">{error}</div>}
                    <button className="auth-submit" type="submit" disabled={isLoading}>{isLoading ? '…' : 'Envoyer le lien'}</button>
                  </form>
                )}
              </div>
            )}

            {/* ── NOUVEAU MOT DE PASSE ── */}
            {rightPanel === 'newpassword' && (
              <div>
                <div className="auth-form-title">Nouveau mot de passe 🔑</div>
                <div className="auth-form-sub">Choisissez un mot de passe sécurisé</div>
                <form onSubmit={handleSetNewPassword}>
                  <div className="auth-field">
                    <label className="auth-label">Nouveau mot de passe</label>
                    <input className="auth-input" type="password" placeholder="8 caractères minimum" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required autoFocus minLength={8}/>
                    <div className="auth-hint">
                      8 caractères min · 1 majuscule · 1 minuscule
                      {newPassword.length > 0 && (
                        <span style={{marginLeft:6, color:/[A-Z]/.test(newPassword)&&/[a-z]/.test(newPassword)&&newPassword.length>=8?'#4a8a20':'#c04a4a'}}>
                          {/[A-Z]/.test(newPassword)&&/[a-z]/.test(newPassword)&&newPassword.length>=8?' ✓ Valide':''}
                        </span>
                      )}
                    </div>
                  </div>
                  {error && <div className="auth-error">{error}</div>}
                  <button className="auth-submit" type="submit" disabled={isLoading||!(newPassword.length>=8&&/[A-Z]/.test(newPassword)&&/[a-z]/.test(newPassword))}>
                    {isLoading ? '…' : '✓ Mettre à jour'}
                  </button>
                </form>
              </div>
            )}

          </div>
        )}

      <div className="auth-legal-bar">
        {[
          ['mentions',       'Mentions légales'],
          ['cgv',            'CGV'],
          ['confidentialite','Confidentialité'],
          ['cgu',            'CGU'],
          ['cookies',        'Cookies'],
        ].map(([key, label], i, arr) => (
          <span key={key}>
            <span className="auth-legal-link" onClick={() => setShowLegal(key)}>{label}</span>
            {i < arr.length - 1 && <span style={{opacity:.45,margin:'0 4px'}}>·</span>}
          </span>
        ))}
      </div>
      </div>

    </div>

    {/* ── Modal légal ── */}
    {showLegal && (
      <div className="legal-modal-overlay" onClick={e => e.target === e.currentTarget && setShowLegal(null)}>
        <div className="legal-modal">
          <div className="legal-modal-header">
            <div className="legal-modal-title">{LEGAL_DOCS[showLegal].title}</div>
            <button className="legal-modal-close" onClick={() => setShowLegal(null)} aria-label="Fermer">✕</button>
          </div>
          <div className="legal-modal-body">
            {LEGAL_DOCS[showLegal].content}
          </div>
        </div>
      </div>
    )}

    </>
  )
}
