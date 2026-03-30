---
title: Text To Image Studio
emoji: 🎨
colorFrom: purple
colorTo: pink
sdk: docker
pinned: false
app_port: 7860
---

# 🎨 Text to Image Studio

Une application **Text-to-Image** full-stack construite avec **FastAPI + React**, propulsée par les modèles **Stable Diffusion** via l'API Hugging Face Inference.

## Stack technique

- **Backend** : Python / FastAPI
- **Frontend** : React 18 + Vite
- **IA** : Stable Diffusion 2.1, SDXL, Dreamlike Photoreal (via HF Inference API)
- **Déploiement** : Docker / Hugging Face Spaces

## Fonctionnalités

- 🖼️ Génération d'images depuis un prompt texte
- 🎛️ Paramètres avancés (negative prompt, steps, guidance scale, modèle)
- 📥 Téléchargement direct des images générées
- 🕘 Historique des 4 dernières générations
- ⚡ Interface réactive avec états de chargement

## Configuration locale

```bash
# Variables d'environnement
cp .env.example .env
# Ajouter votre HF_TOKEN dans .env

# Lancer avec Docker
docker build -t text-to-image-studio .
docker run -p 7860:7860 --env-file .env text-to-image-studio
```

## Déploiement HF Spaces

1. Créer un nouveau Space (SDK: Docker)
2. Ajouter `HF_TOKEN` dans les Settings > Secrets du Space
3. Push le code → déploiement automatique

---

## 👤 Author
**[Katiadje](https://github.com/Katiadje)** — Generative AI Engineer · M2 Développement & Data