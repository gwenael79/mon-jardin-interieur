// src/core/acces.js
// ─────────────────────────────────────────────────────────────────────────────
//  Accès libre (décision du 2026-12-13) : toute l'appli est gratuite, sans
//  Premium, essai ni verrou. Tous les comptes sont traités comme ayant l'accès
//  complet ; les invitations à payer (boutons, popups, rubrique Abonnement)
//  sont masquées.
//
//  Seule exception : un abonnement Stripe déjà en cours garde son bouton
//  « Gérer mon abonnement » dans le profil, pour pouvoir le résilier.
//
//  Le code Stripe/Premium reste en place, inactif : repasser à false le réactive.
// ─────────────────────────────────────────────────────────────────────────────
export const ACCES_LIBRE = true
