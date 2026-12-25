# Big Red Report

[English](README.md) · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · **Português** · [Deutsch](README.de.md)

![Big Red Report](img/portada.jpg)

![Visitas](https://hits.sh/github.com/BigRedReport/bigredreport.svg?label=visitas&color=e23b3b)

Um port criado por fãs de **Big Red Racing** (Big Red Software, 1995) para computadores modernos: o jogo de corridas mais louco de 1995, de jipes a lanchas, helicópteros e buggies em Marte, agora com gráficos modernos, comandos atuais, ecrã dividido, multijogador online e os adversários originais controlados pela IA.

🌐 **Site:** https://bigredreport.github.io/bigredreport/

- ▶️ **Jogar no navegador:** https://bigredreport.github.io/bigredreport/juego/BigRedRacing.html
- 🪟 **Windows:** [BigRedReport-Windows.zip](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Windows.zip) · 🐧 **Linux:** [BigRedReport-Linux.tar.gz](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Linux.tar.gz) · 🍎 **Mac:** [BigRedReport-Mac.zip](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Mac.zip) · 🍓 **Linux ARM64** (Raspberry Pi…): [BigRedReport-Linux-ARM64.tar.gz](https://github.com/BigRedReport/bigredreport/releases/latest/download/BigRedReport-Linux-ARM64.tar.gz)
- ⬇️ **Todas as transferências:** [versão mais recente](https://github.com/BigRedReport/bigredreport/releases/latest)
- 🗺️ **Roteiro:** [ROADMAP.md](ROADMAP.md)
- 🐞 **Comunicar erros:** *Issues* (modelo “Report a bug”) ou o formulário do site
- 💬 **Comentários:** [no site](https://bigredreport.github.io/bigredreport/#comentarios)
- ❤️ **Apoiar o projeto:** [Ko-fi](https://ko-fi.com/bigredreport) ou o botão *Sponsor* acima

## ▶️ Trailer

[![Ver o trailer no YouTube](https://img.youtube.com/vi/ObykvqRhwmQ/maxresdefault.jpg)](https://www.youtube.com/watch?v=ObykvqRhwmQ)

## Novidades

- **Trailer oficial** (5 dez 2026): os circuitos e veículos de 1995 de dia, de noite, com chuva, nevoeiro e neve, os novos menus e todos os novos modos. [Vê-o no YouTube](https://www.youtube.com/watch?v=ObykvqRhwmQ).
- **1.2.12:** o Mínimo 50 tem o tamanho do Mini do jogo e o piloto da Avispa vai bem sentado.
- **1.2.11:** Kanjo Loop renovado (Osaka com percursos completo, médio e curto; Tokyo C1 com alturas reais, trincheira e percurso interior), carros novos Cívico, Cívico 9 e Vilsia 13, florestas, cactos e rochas na Baja e locutor no Destruction Derby.
- **1.2.9:** editor de mapas em 3D com pincéis de terreno, objetos, formas e mapas de Motocross, Kanjo e Destruction Derby.

Todas as novidades: [CHANGELOG.md](CHANGELOG.md)

## Funcionalidades

- **O jogo original de 1995, reconstruído:** os 25 circuitos e os 20 veículos originais, com os adversários gravados do jogo; ou carrega em F2 para jogar o RACING.EXE original num emulador de DOS integrado.
- **Gráficos:** alta resolução, iluminação moderna com sol e sombras (ou a original de 1995), texturas HD, água com ondas e reflexos, fumo, pó e danos visíveis, ecrãs ultrawide e qualquer frequência.
- **Hora e clima:** amanhecer, meio-dia, pôr do sol ou noite com faróis; chuva, nevoeiro ou neve em todos os circuitos.
- **12 modos de jogo:** corrida rápida, campeonato, contrarrelógio com fantasma e classificações online, modo livre com rampas e acrobacias, desafio semanal, e os novos **Grand Prix**, **Fórmula 1**, **Karting**, **Drift**, **Kanjo Loop** (Osaka e Tokyo C1 à noite, com trânsito), **Motocross e Baja** e **Destruction Derby**.
- **Modos loucos:** eliminação, bomba, infeção zombie e polícias e ladrões.
- **Cerca de 30 veículos novos:** carros de Kanjo e drift (Cívico 6, Cívico, Cívico 9, Vilsia 13, Supremo, Horizonte, Rotativo), do Grand Prix (Ultra Rojo, Rayo Azul, Mandarina, Ryukyu), fórmula, kart, mota de cross, mota de água, a scooter Avispa, o Mínimo 50 e mais.
- **Garagem:** jantes, néons, vidros fumados, cor dos faróis e do turbo, altura, camber, pintura mate, metalizada ou perolada, duas cores, faixas e número.
- **Multijogador:** ecrã dividido de 2 a 8, online sem servidor até 12 (também em Grand Prix, Fórmula 1, Karting, Drift, Kanjo Loop e Motocross), rede local (LAN), amigos e chat de texto e voz.
- **Editor de mapas em 3D:** terreno, estrada, objetos e formas, para circuitos normais, Grand Prix, Drift, Karting, Motocross, Kanjo e arenas de Destruction Derby; publica os teus mapas e joga os da comunidade.
- **A tua equipa:** cabeça e corpo do piloto, nome da equipa, mais de 40 logótipos ou o teu, cores RGB e mais de 35 buzinas.
- **Mais:** 88 conquistas, repetições, câmaras de TV, modo foto, 6 idiomas, modos para daltónicos, ajudas à condução, qualquer comando e mods.
- **Plataformas:** Windows, Mac e Linux (aplicação que se atualiza sozinha), navegador, Android e Steam Deck.

## Como jogar

1. Precisas da tua **cópia original** de Big Red Racing (a pasta `BIGRED`; com a imagem do CD também toca a música do jogo).
2. Transfere a aplicação para Windows, Mac ou Linux (extrai-a e abre `BigRedReport`), instala o APK no Android ou joga no navegador (Chrome ou Edge).
3. Carrega em **PRESS START** e escolhe a pasta do jogo original. F2 para o jogo original de 1995.

## Código

A pasta [`juego/`](juego/) contém o jogo: JavaScript + WebGL2, sem dependências. O servidor dedicado opcional está em `juego/server/` (Node.js).

---

Este port lê os ficheiros da tua cópia e **não inclui nem distribui os dados do jogo**. Projeto gratuito de fãs, sem relação com a Big Red Software, a Domark ou os atuais detentores dos direitos. Os donativos servem para o site, os servidores e as ferramentas; o jogo será sempre gratuito.
