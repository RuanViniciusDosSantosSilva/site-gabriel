# Gabriel — apresentação cinematográfica

Site curto, em três momentos, todos no mesmo palco 3D controlado pelo scroll:

1. **Abertura e violino** — a fotografia original de Gabriel; a câmera se aproxima do violino; o violino da foto é substituído por um modelo 3D alinhado (camera matching) através de uma varredura de luz.
2. **Trajetória** — o violino se desmonta; cada peça que se solta revela uma fotografia de Gabriel e um fragmento de texto, no espaço 3D.
3. **Contato** — o violino se remonta ao lado da mensagem final, do nome e do botão de WhatsApp.

Three.js + GSAP/ScrollTrigger, modelo GLB com 23 peças independentes, materiais PBR.
Tudo é função da posição do scroll: indo ou voltando, cada quadro é sempre o mesmo (sem animações "soltas" que dessincronizam).

## Abrir / publicar

```bash
cd site
python3 -m http.server 8000      # ou: npx serve .
```

Precisa de HTTP (WebGL não carrega texturas via `file://`). Para publicar, envie a pasta `site/` para qualquer hospedagem estática.

## Editar conteúdo — sem programar

Tudo está em **`site/conteudo/momentos.json`** (não precisa recompilar):

```json
{
  "abertura": { "nome": "Gabriel", "subtitulo": "Violinista · Professor de violino", "frase": "…" },
  "momentos": [
    { "id": "momento-01", "peca": "cordas", "foto": "conteudo/fotos/momento-01.jpg", "alt": "…", "titulo": "…", "texto": "…" },
    …
  ],
  "encerramento": {
    "mensagem": "…",
    "nome": "Gabriel",
    "whatsapp": { "numero": "5515999999999", "textoBotao": "Conversar no WhatsApp", "mensagemInicial": "Olá, Gabriel! Vim pelo seu site." },
    "instagram": { "usuario": "perfil", "mostrar": true }
  }
}
```

- **Fotos**: coloque os arquivos em `site/conteudo/fotos/` e aponte em `"foto"`. Vazio = moldura provisória (claramente identificada, com o id do momento). Tamanhos sugeridos em `conteudo/fotos/LEIA-ME.txt`.
- **Ordem e quantidade**: a ordem da lista é a ordem da narrativa. Remova, reordene ou adicione momentos à vontade; a duração do scroll se ajusta sozinha.
- **`peca`** escolhe a coreografia: `cordas`, `cavalete`, `braco`, `tampo`, `fundo`. Peças de coreografias não usadas ficam montadas no violino. O tampo só se abre com as cordas e o cavalete fora do caminho; se eles não vierem antes, saem junto com o tampo.
- **`id`** é a identificação interna (aparece na moldura provisória e no atributo `data-moment-id` do texto).
- **WhatsApp**: preencha `numero` com DDI + DDD + número, só dígitos. Enquanto estiver vazio, os botões levam ao encerramento e mostram um aviso ao passar o mouse.
- **Instagram**: `usuario` sem @; `"mostrar": false` esconde o link.
- Textos com “inserir” aparecem com sublinhado pontilhado (marca de provisório); o sublinhado some quando o texto definitivo é colocado. `?final` na URL esconde todos para avaliar o visual.

## Como a narrativa funciona

`src/config/story.js` define uma coreografia ("preset") por peça. Todas as revelações seguem as mesmas fases dentro de cada momento, o que garante a sincronização peça → foto → texto:

| fase | o que acontece |
|---|---|
| 0.00–0.42 | a câmera (pose do violino) vai para a composição do momento |
| 0.06–0.54 | as peças se desprendem e vão para os seus alvos |
| 0.32–0.70 | a fotografia é revelada no rastro da peça |
| 0.50–0.72 | o texto entra (linhas sobem de uma máscara) |
| 0.80–1.00 | a foto recua em profundidade e desbota, o texto sai, as peças seguem para o repouso |

Cada revelação tem uma máscara própria, todas com o mesmo filete dourado na borda:

| peça | composição | máscara da foto |
|---|---|---|
| cordas | as cordas atravessam a foto como as cordas de uma harpa | **cortina**: faixas verticais que se abrem do centro |
| cavalete | o cavalete gira para a câmera e encosta na borda da foto | **diagonal** no sentido do movimento |
| braço | braço, espelho e cravelhas (girando) sobem e emolduram a foto | **vertical**, de baixo para cima |
| tampo | o tampo se abre como uma tampa | **silhueta**: a foto aparece *dentro* do corpo do violino |
| fundo | o fundo recua mostrando o bordo flamado; as faixas flutuam | **íris** circular |

As fotografias são planos no espaço 3D (as peças passam na frente delas, com profundidade real); os textos são HTML ancorados à posição projetada de cada foto. No celular cada momento tem composição própria (violino cortado na lateral, foto no centro, texto na base).

Os alvos das peças são definidos **em espaço de tela** (`to: { d: [x, y, profundidade], m: [...] }` para desktop e mobile) e convertidos automaticamente para o espaço do violino — por isso as composições ficam estáveis mesmo com o violino girando entre um momento e outro.

## Estrutura

```
site/
  index.html                 ← palco único (abertura, momentos, encerramento)
  conteudo/momentos.json     ← CONTEÚDO EDITÁVEL
  conteudo/fotos/            ← fotografias
  css/main.css
  js/app.js                  ← bundle gerado (npm run build)
  assets/models/violin.glb   ← violino 3D (+ violin.glb.json, a mesma coisa em base64 para hospedagens que não servem .glb)
  assets/images/             ← foto de abertura + extensão desfocada
src/
  config/site.js             ← abertura: enquadramentos da foto, pose herói, tempos, qualidade
  config/story.js            ← narrativa: fases, presets por peça, pose final
  config/match.json          ← camera matching (pose do violino em relação à foto)
  experience/Experience.js   ← orquestra scroll → estado → quadro
  experience/Story.js        ← revelações (fotos 3D com máscaras, textos, peças, poses)
  experience/ViolinRig.js    ← modelo, revelação por varredura de luz, estado das peças
  experience/PhotoStage.js   ← foto de abertura como plano 3D
  experience/projection.js   ← zoom ótico com deslocamento de lente (mantém foto e 3D alinhados)
  experience/Lighting.js     ← ambiente de estúdio + luzes
  experience/calibrate.js    ← ferramenta ?calibrar
  ui/content.js              ← liga o JSON à página (textos, WhatsApp, Instagram, âncoras)
  violin/                    ← gerador do violino (geometria, texturas) e fallback
tools/                       ← build, exportação do GLB, ajuste da pose
referencia/                  ← foto original enviada (407×555), fora do site
```

Recompilar depois de mexer em `src/`: `npm install && npm run build`.

## Ainda a providenciar

- **Fotografias de Gabriel** para os cinco momentos (as molduras atuais são provisórias).
- **Número do WhatsApp** e, se quiser, o **Instagram** (no JSON).
- **Foto de abertura em alta resolução**: a enviada tem 407×555 px e foi ampliada 4× (super-resolução EDSR) para aguentar o zoom. Troque `assets/images/gabriel-hero.jpg` pelo original da câmera; se o recorte mudar, recalibre com `?calibrar` ou `tools/fit_pose.py`.
- **Modelo 3D profissional (opcional)**: o violino atual é gerado por código, com geometria real e texturas procedurais. Um modelo feito à mão ou por fotogrametria do instrumento real pode substituí-lo mantendo os nomes de nós (`tampo`, `fundo`, `faixas`, `barra_harmonica`, `alma`, `braco_voluta`, `espelho`, `pestana`, `cravelha_mi|la|re|sol`, `cavalete`, `estandarte`, `microafinador`, `cordao`, `rastilho`, `botao`, `queixeira`, `corda_sol|re|la|mi`) e os marcos `lm_*`. A silhueta da foto do tampo usa o contorno do modelo atual.

## Ferramentas

- `?calibrar` — congela no fim da aproximação, violino semitransparente sobre a foto; setas/W/S/Q/E/A/D/Z/X ajustam, P imprime o JSON para `src/config/match.json`.
- `tools/export_glb.py`, `tools/fit_pose.py` — regerar o GLB e recalcular a pose (instruções nos próprios arquivos).
