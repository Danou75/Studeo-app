# SPEC — Studeo : Shadowing, un seul écran de source pour les deux modes

**Statut : DÉCISIONS VALIDÉES (D1 à D9) — aucun code écrit pour cette modification**
**Version cible : 3.4.0 (à confirmer selon ce qui est déjà déployé)**
**Date : 28/12/2026**
Spec précédente (mode « Visuel rapide ») conservée : `SPEC Modif6.md`.

---

## 1. Analyse du besoin

### 1.1 Demande

1. L'utilisateur passe d'abord par l'écran « Labo Shadowing » et choisit sa source : thème, fichier `.md`, transcript, JSON ou presse-papiers.
2. Une fois la source choisie, il choisit le mode :
   - **Classique** : la session se lance, sans aucun changement ;
   - **Visuel rapide** : l'écran Visuel rapide s'ouvre.
3. L'écran Visuel rapide ne propose plus de saisie de source.
4. Il propose : temps de réponse, répétitions par phrase et **débit de la voix (Lent, Normal, Rapide)**.

### 1.2 Exigences

| ID | Exigence |
|---|---|
| E1 | Une seule saisie de source, sur l'écran principal |
| E2 | Choix du mode après le choix de la source |
| E3 | Mode Classique inchangé (déroulement, durées, génération, enregistrements) |
| E4 | Écran Visuel rapide sans onglets de source |
| E5 | Débit de la voix en 3 choix |

### 1.3 Constats dans le code actuel

| Constat | Conséquence |
|---|---|
| Le sélecteur « Classique / Visuel rapide » est en haut de `ShadowingLabTab` | À remplacer par un choix en bas, après la source |
| `ShadowingVisualSetup` a ses propres onglets et ses propres brouillons (`visual_*`) | À supprimer |
| Un curseur « Vitesse » (0,65 à 1,2) existe déjà sur l'écran Visuel | Il est remplacé par les 3 boutons |
| L'onglet « Fichier .md » ne garde que le texte nettoyé par `parseMdContent`, qui retire les `\|` des tableaux | Conserver aussi le texte brut, sinon les traductions des tableaux sont perdues en Visuel |
| Le mode Visuel lit le texte tel quel ; un thème n'a pas de phrases à lire | Il faut les générer par l'IA (D3) |
| Le collage presse-papiers est dans l'onglet « Thème » | Distinguer un sujet d'une liste collée (D4) |
| La session Visuel est un état local de `ShadowingLabTab` (`visualSession`) | D'après le code, elle est perdue en passant par les Paramètres, contrairement à R8 de la spec précédente. À vérifier puis corriger (D8) |

---

## 2. Périmètre

**Inclus** : choix du mode après la source, écran de réglages Visuel simplifié, débit en 3 choix, génération pour un thème, conservation de la position, aide FR et EN, tests.

**Exclu** : changement du déroulement Classique ou Visuel, micro en mode Visuel, Supabase.

---

## 3. Décisions proposées

| ID | Décision |
|---|---|
| D1 | **Validé** — L'écran principal garde Durée, Niveau, Thèmes et les 4 onglets. En bas, deux boutons : « Classique (N min) » et « Visuel rapide ». Ils sont actifs quand une source est prête |
| D2 | **Validé** — La Durée ne concerne que le Classique (libellé « Durée — mode Classique ») |
| D3 | **Validé** — Thème + Visuel : l'IA génère les phrases (avec le Niveau choisi et le nombre de base de la Durée : 8, 12 ou 16), puis elles s'affichent dans l'aperçu |
| D4 | **Validé** — Texte de l'onglet Thème sur plusieurs lignes, en mode Visuel : lu tel quel comme une liste. Sur une seule ligne : traité comme un thème. L'écran indique le choix fait et permet de l'inverser |
| D5 | **Validé** — L'aperçu des phrases (cocher, « Commencer ici », « Arrêter ici », plafond de 200) reste sur l'écran Visuel |
| D6 | **Validé** — « Sauvegarder cette source » reste sur l'écran principal seulement |
| D7 | **Validé** — Débit : Lent 0,70 · Normal 0,85 (défaut) · Rapide 1,05. Une ancienne valeur enregistrée est ramenée au choix le plus proche |
| D8 | **Validé** — La séance Visuel (phrases, réglages, position) est conservée dans `useLabDraftStore` ; au retour elle est en pause |
| D9 | **Validé** — Navigation : « ← Changer de source » sur l'écran Visuel ; quitter le lecteur ramène à cet écran ; « Nouveau contenu » ramène à l'écran principal |

---

## 4. Architecture

### 4.1 Parcours

```
Labo Shadowing (source)
├── Classique ──► session Classique (inchangée)
└── Visuel rapide
      prepareFromLabSource ──► Réglages + aperçu ──► Lecteur
        (thème : IA)            temps de réponse
                                répétitions
                                débit
```

### 4.2 Source transmise

Un seul objet décrit la source choisie : type (thème, liste, fichier, transcript, JSON), texte brut ou données JSON, libellé. Une fonction pure `prepareFromLabSource` le transforme en phrases avec les fonctions existantes :

| Source | Traitement |
|---|---|
| Transcript | `parseVisualTranscript` |
| Fichier `.md` / `.txt` | `parseVisualList` sur le **texte brut** |
| Presse-papiers ou saisie multiligne | `parseVisualList` |
| JSON | `parseVisualJson` (natif, vocabulaire, flashcards, autre) |
| Thème | Génération IA, puis les mêmes éléments |

Les exclusions cochées dans l'aperçu sont remises à zéro quand la source change.

### 4.3 Génération pour un thème

La requête IA et la lecture de la réponse sont sorties de `useShadowingMode.generate` dans une fonction partagée. `generate` l'appelle et garde le même comportement (tests écrits avant le déplacement). Le mode Visuel l'appelle sans ouvrir de session Classique. Une réponse arrivée après un changement de source ou de langue est ignorée.

### 4.4 Fichiers

| Action | Fichier |
|---|---|
| Modifier | `components/ShadowingLabTab.tsx` : retrait du sélecteur du haut, deux boutons de lancement, texte brut du fichier, navigation |
| Modifier | `components/language-lab/ShadowingVisualSetup.tsx` : retrait des onglets et de la sauvegarde, ajout du retour et du débit |
| Modifier | `components/language-lab/ShadowingVisualPlayer.tsx` et `hooks/useVisualShadowing.ts` : position conservée |
| Modifier | `components/language-lab/visualShadowingUtils.ts` : `prepareFromLabSource`, débits |
| Créer | `components/language-lab/shadowingGeneration.ts` |
| Modifier | `components/language-lab/hooks/useShadowingMode.ts` : appel de la fonction partagée |
| Modifier | tests, `constants/help/fr.ts`, `constants/help/en.ts`, `GUIDE_UTILISATEUR.md` |

---

## 5. Cas limites

| ID | Cas | Comportement |
|---|---|---|
| R1 | Aucune phrase exploitable | Message et retour possible à la source |
| R2 | Échec de la génération IA | Message, bouton « Réessayer » |
| R3 | Changement de source après réglages | Nouvel aperçu, exclusions remises à zéro, réglages conservés |
| R4 | Source chargée depuis Mes Leçons | Elle remplit l'écran principal ; le mode se choisit ensuite |
| R5 | Aucune voix pour la langue | Démarrage désactivé, choix de voix |
| R6 | Passage par les Paramètres | Retour au même écran et à la même phrase, en pause |

---

## 6. Checklist des tâches

### A. Préparation
- [x] Valider les décisions D1 à D9
- [x] Enregistrer l'état actuel (commit) puis créer la branche de travail
- [x] Lancer les tests et le build pour l'état de référence
- [x] Vérifier le comportement actuel au retour des Paramètres

### B. Source commune
- [x] Écrire les tests de `prepareFromLabSource`
- [x] Conserver le texte brut des fichiers `.md` / `.txt`
- [x] Gérer les 5 types de source, dont la liste collée

### C. Génération pour un thème
- [x] Tests de caractérisation de `generate`
- [x] Créer `shadowingGeneration.ts` et l'utiliser dans `useShadowingMode`
- [x] Génération pour le mode Visuel, avec attente, erreur et annulation

### D. Interface
- [x] Retirer le sélecteur du haut
- [x] Ajouter les deux boutons de lancement
- [x] Retirer les onglets de source et la sauvegarde de l'écran Visuel
- [x] Ajouter « ← Changer de source » et le résumé de la source
- [x] Remplacer le curseur par « Lent / Normal / Rapide »
- [x] Conserver séance et position

### E. Aide et tests
- [x] Mettre à jour l'aide FR et EN et `GUIDE_UTILISATEUR.md`
- [x] Tests automatisés, types et build au vert
- [x] Essai manuel : chaque source dans les deux modes
- [x] Essai manuel : Classique inchangé

### F. Reste de la spec précédente
- [x] Essai de synchronisation mot à mot (Chrome, Safari, Mac, iPhone)
- [x] Matrice de tests manuels

### G. Livraison
- [x] **GO #1 avant tout déploiement**
- [ ] Commit, push, contrôle Vercel et PWA
- [ ] **GO #2 avant la release Tauri**
- [ ] Release Tauri et test de mise à jour
