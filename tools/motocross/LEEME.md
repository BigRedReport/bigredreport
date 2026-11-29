# Motocross: herramientas

- `dirtbike*.py`, `blend*.py`: la moto de cross desde el `.blend`.
- `helmet*.py`, `fbx.py`: el casco de motocross desde el `.fbx`.
- Pistas de Motocross Madness 2 (`.env`): `mxconv_main.rs` es el `main.rs` de un pequeño programa en Rust que usa
  los lectores de formatos de [openmcm2](https://github.com/crspytopgn/openmcm2) (`crates/mm2-formats`, licencia MIT/Apache)
  para sacar de cada `.env` el terreno (`heights.f32`), las texturas del suelo y el recorrido (`tdf.lines`).
  Después `build_mx.py` hace el circuito del juego (alturas, recorrido, suelo visto desde arriba y alrededores)
  y `pack_mx.py` escribe `juego/js/mx_data.js` y `juego/mx/*.js`.
