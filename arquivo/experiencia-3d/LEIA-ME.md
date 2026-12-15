# Arquivo — experiência 3D do violino (versões 1 e 2)

Código da experiência anterior (foto → violino 3D com camera matching, desmontagem coreografada),
retirado do site na reformulação para portfólio de casamentos. Não faz parte do build.

- `experience/`, `violin/`, `config/` — código Three.js (câmera fotográfica, violino procedural, narrativa)
- `models/violin.glb` — violino com 23 peças nomeadas
- `export_glb.py`, `fit_pose.py` — ferramentas de exportação e ajuste de pose
- `main-v2.js`, `content-v2.js`, `momentos-v2.json` — ponto de entrada e conteúdo da versão 2

Para reaproveitar: reinstale `three` e `gltfpack` (`npm i three gltfpack`), volte as pastas para `src/` e
aponte `tools/build.mjs` para o `main-v2.js`. O histórico completo também está no git.
