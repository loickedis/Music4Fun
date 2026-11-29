# 🎵 Music4Fun

Lecteur de musique mobile (Expo / React Native, TypeScript) — 100 % local : ta musique et tes données ne quittent jamais ton téléphone.

## ✨ Fonctionnalités

- **Bibliothèque locale** : importe tes fichiers audio (mp3, m4a, wav, ogg, flac) un par un, ou **scanne tout le téléphone** d'un coup (les fichiers audio du système sont détectés automatiquement).
- **Métadonnées intégrées** : titre, artiste, album et pochette sont lus directement dans les tags des fichiers (ID3 mp3, Vorbis flac, atomes m4a) — le nom du fichier n'est qu'un secours.
- **Classement Titres / Albums / Artistes** : bascule entre les 3 vues, explore un album ou un artiste, et affiche la fiche d'infos d'un morceau (ℹ️ sur chaque ligne).
- **Pochettes intégrées** : si ton fichier contient déjà une pochette (ID3v2.2/2.3/2.4 `APIC`/`PIC` pour mp3, `covr` pour m4a, bloc `PICTURE` pour flac), elle est extraite et affichée automatiquement — sinon une pochette générative unique est créée.
- **Lecteur complet** : lecture, file d'attente, aléatoire, boucle, seekbar tactile, mini-lecteur persistant.
- **4 thèmes de lecture** : Néon, Verre dépoli, Minimal, Rétro Vinyle (disque qui tourne 🎛️).
- **Thème de l'app au choix** : sombre / clair / système + 5 couleurs d'accent.
- **Couleurs dynamiques** : le lecteur s'accorde aux vraies couleurs de la pochette du morceau (couleur dominante analysée localement), ou aux couleurs générées à défaut.
- **Statistiques d'écoute locales** : tops titres / albums / artistes par **jour, semaine, mois et année**, temps d'écoute cumulé (suivi précis à la seconde d'écoute réelle).
- **Wrapped annuel animé** : récap style story de ton année musicale.
- **Heatmap d'écoute** : activité jour par jour sur 13 semaines.
- **Visualiseur audio animé** et **minuteur de sommeil** (5/15/30/60 min).

## 🚀 Démarrer

```bash
npm install
npx expo start
```

Puis scanne le QR code avec l'app **Expo Go** (Android) ou l'app Caméra (iOS).

> Après installation d'une bibliothèque avec du code natif, une build de développement est nécessaire : `npx expo run:android` / `npx expo run:ios`, ou `eas build --profile development`.

## 🧱 Stack

- [Expo SDK](https://docs.expo.dev/) (expo-router, expo-audio, expo-file-system, expo-document-picker, expo-linear-gradient, expo-image)
- React Native + TypeScript strict
- Persistance locale via AsyncStorage (réglages, bibliothèque, historique d'écoute)

## 📁 Structure

```
src/
  app/          # Écrans (expo-router) : bibliothèque, stats, wrapped, réglages, lecteur
  components/   # UI réutilisable (pochettes génératives, visualiseur, heatmap…)
  lib/          # Moteur de stats, formatage, extraction des pochettes intégrées (ID3/MP4/FLAC), stockage
  store/        # Contextes : réglages, bibliothèque, lecteur, statistiques
  theme/        # Palettes clair/sombre, accents, thèmes de lecture
```

## 🔒 Vie privée

Aucune donnée ne sort de l'app : pas de compte, pas de tracking, pas de réseau. Les statistiques sont calculées localement à partir de ton historique d'écoute.
