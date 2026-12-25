# Big Red Report

[English](README.md) · [Español](README.es.md) · [Français](README.fr.md) · **Italiano** · [Português](README.pt.md) · [Deutsch](README.de.md)

![Big Red Report](img/portada.jpg)

![Visite](https://hits.sh/github.com/BigRedReport/bigredreport.svg?label=visite&color=e23b3b)

Un port creato dai fan di **Big Red Racing** (Big Red Software, 1995) per i computer moderni: il gioco di corse più folle del 1995, dalle jeep ai motoscafi, dagli elicotteri ai buggy marziani, con grafica moderna, controller attuali, schermo condiviso, multiplayer online e gli avversari originali controllati dall’IA.

🌐 **Sito web:** https://bigredreport.github.io/bigredreport/

- ▶️ **Gioca nel browser:** https://bigredreport.github.io/bigredreport/juego/BigRedRacing.html
- 🪟 **Windows:** [BigRedReport-Windows.zip](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Windows.zip) · 🐧 **Linux:** [BigRedReport-Linux.tar.gz](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Linux.tar.gz) · 🍎 **Mac:** [BigRedReport-Mac.zip](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Mac.zip) · 🍓 **Linux ARM64** (Raspberry Pi…): [BigRedReport-Linux-ARM64.tar.gz](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Linux-ARM64.tar.gz)
- ⬇️ **Tutti i download:** [ultima versione](https://github.com/BigRedReport/bigredreport/releases/latest)
- 🗺️ **Tabella di marcia:** [ROADMAP.md](ROADMAP.md)
- 🐞 **Segnalazione bug:** *Issues* (modello “Report a bug”) o il modulo del sito
- 💬 **Commenti:** [sul sito](https://bigredreport.github.io/bigredreport/#comentarios)
- ❤️ **Sostieni il progetto:** [Ko-fi](https://ko-fi.com/bigredreport) o il pulsante *Sponsor* qui sopra

## ▶️ Trailer

[![Guarda il trailer su YouTube](https://img.youtube.com/vi/ObykvqRhwmQ/maxresdefault.jpg)](https://www.youtube.com/watch?v=ObykvqRhwmQ)

## Novità

- **Trailer ufficiale** (5 dic 2026): i circuiti e i veicoli del 1995 di giorno, di notte, con pioggia, nebbia e neve, i nuovi menu e tutte le nuove modalità. [Guardalo su YouTube](https://www.youtube.com/watch?v=ObykvqRhwmQ).
- **1.2.12:** la Mínimo 50 è grande come la Mini del gioco e il pilota dell'Avispa siede correttamente.
- **1.2.11:** Kanjo Loop rinnovato (Osaka con percorso completo, medio e corto; Tokyo C1 con dislivelli reali, trincea e percorso interno), nuove auto Cívico, Cívico 9 e Vilsia 13, boschi, cactus e rocce in Baja e un telecronista nel Destruction Derby.
- **1.2.9:** editor di mappe in 3D con pennelli per il terreno, oggetti, forme e mappe di Motocross, Kanjo e Destruction Derby.

Tutte le novità: [CHANGELOG.md](CHANGELOG.md)

## Caratteristiche

- **Il gioco originale del 1995, ricostruito:** tutti i 25 circuiti e i 20 veicoli originali, con gli avversari registrati del gioco; oppure premi F2 per avviare il RACING.EXE originale in un emulatore DOS integrato.
- **Grafica:** alta risoluzione, illuminazione moderna con sole e ombre (o quella originale del 1995), texture HD, acqua con onde e riflessi, fumo, polvere e danni visibili, schermi ultrawide e qualsiasi frequenza.
- **Ora e meteo:** alba, mezzogiorno, tramonto o notte con i fari; pioggia, nebbia o neve su ogni circuito.
- **12 modalità di gioco:** gara rapida, campionato, cronometro con fantasma e classifiche online, modalità libera con rampe e acrobazie, sfida settimanale, e le nuove **Grand Prix**, **Formula 1**, **Karting**, **Drift**, **Kanjo Loop** (Osaka e Tokyo C1 di notte, con traffico), **Motocross e Baja** e **Destruction Derby**.
- **Modalità folli:** eliminazione, bomba, infezione zombie e guardie e ladri.
- **Circa 30 nuovi veicoli:** auto da Kanjo e drift (Cívico 6, Cívico, Cívico 9, Vilsia 13, Supremo, Horizonte, Rotativo), del Grand Prix (Ultra Rojo, Rayo Azul, Mandarina, Ryukyu), formula, go-kart, moto da cross, moto d'acqua, lo scooter Avispa, la Mínimo 50 e altro.
- **Garage:** cerchi, neon, vetri oscurati, colore di fari e turbo, altezza, campanatura, vernice opaca, metallizzata o perlata, bicolore, strisce e numero di gara.
- **Multigiocatore:** schermo condiviso da 2 a 8, online senza server fino a 12 (anche in Grand Prix, Formula 1, Karting, Drift, Kanjo Loop e Motocross), rete locale (LAN), amici e chat testuale e vocale.
- **Editor di mappe in 3D:** terreno, strada, oggetti e forme, per circuiti normali, Grand Prix, Drift, Karting, Motocross, Kanjo e arene di Destruction Derby; pubblica le tue mappe e gioca quelle della comunità.
- **La tua squadra:** testa e corpo del pilota, nome della squadra, più di 40 loghi o il tuo, colori RGB e più di 35 clacson.
- **Altro:** 88 obiettivi, replay, telecamere TV, modalità foto, 6 lingue, modalità per daltonici, aiuti alla guida, qualsiasi controller e mod.
- **Piattaforme:** Windows, Mac e Linux (app che si aggiorna da sola), browser, Android e Steam Deck.

## Come giocare

1. Ti serve la tua **copia originale** di Big Red Racing (la cartella `BIGRED`; con l'immagine del CD si sente anche la musica del gioco).
2. Scarica l'app per Windows, Mac o Linux (estraila e apri `BigRedReport`), installa l'APK su Android oppure gioca nel browser (Chrome o Edge).
3. Premi **PRESS START** e scegli la cartella del gioco originale. F2 per il gioco originale del 1995.

## Codice

La cartella [`juego/`](juego/) contiene il gioco: JavaScript + WebGL2, senza dipendenze. Il server dedicato opzionale si trova in `juego/server/` (Node.js).

---

Questo port legge i file della tua copia e **non include né distribuisce i dati del gioco**. Progetto gratuito di fan, senza legami con Big Red Software, Domark o gli attuali titolari dei diritti. Le donazioni servono per il sito, i server e gli strumenti; il gioco sarà sempre gratuito.
