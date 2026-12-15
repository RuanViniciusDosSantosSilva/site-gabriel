# Gabriel — violinista para casamentos

Portfólio de página única para noivos: conhecer Gabriel, ver fotos e vídeos reais das apresentações, entender as possibilidades e o repertório e pedir um orçamento pelo WhatsApp.

**Estrutura:** Abertura → Portfólio (vídeo em destaque, galeria editorial, vídeos curtos) → Apresentações e repertório → Contato.
O WhatsApp é o caminho principal: botão na abertura, no cabeçalho, no bloco de personalização das músicas, no contato e fixo no rodapé da tela no celular.

## Editar o conteúdo (sem programar)

Tudo fica em **`site/conteudo/conteudo.json`**. Basta editar e publicar; não precisa recompilar. O passo a passo está em `site/conteudo/LEIA-ME.txt`. Resumo:

| O quê | Onde no JSON | Observações |
|---|---|---|
| Nome, função, frase de abertura | `abertura` | `abertura.foto` troca a foto principal |
| WhatsApp | `whatsapp.numero`, `whatsapp.mensagem` | só dígitos com DDI+DDD (espaços e traços são ignorados) |
| Instagram e outras redes | `redes[]` | rede sem `url` não aparece |
| Fotos das apresentações | `portfolio.fotos[]` | arquivos em `site/conteudo/fotos/`; layout editorial se repete a cada 7; `miniatura` (versão leve da grade) e `foco` (ponto do recorte) são opcionais |
| Foto da seção de repertório | `apresentacoes.foto` | some no celular |
| Retrato do contato | `contato.foto` | vazio = `assets/images/gabriel-retrato-*.jpg` |
| Vídeo em destaque e vídeos curtos | `portfolio.videoDestaque`, `portfolio.videos[]` | YouTube/Shorts, Vimeo ou `.mp4` próprio em `site/conteudo/videos/` |
| Cerimônias e eventos, formatos, repertório, personalização | `apresentacoes` | listas vazias somem |
| Textos de contato e rodapé | `contato` | |
| Frases da faixa em movimento | `faixa` | lista vazia remove a faixa |

Enquanto uma foto ou um vídeo não tiver arquivo/link, aparece uma moldura provisória (numerada, com o `id`), sem botão.
Textos-modelo (com "inserir", "Título do…", "Música — artista" etc.) aparecem com sublinhado pontilhado até serem trocados. `?final` no fim do endereço esconde esse sublinhado para avaliar o visual.

**WhatsApp sem número:** o botão ainda funciona (abre o WhatsApp com a mensagem pronta e a pessoa escolhe o contato), e o console do navegador avisa que falta o número. Preencha antes de divulgar o site.

## Desempenho

- Sem 3D: JavaScript de ~170 KB (≈62 KB comprimido): GSAP (+ ScrollTrigger e SplitText), Lenis e o código do site.
- Foto de abertura em WebP/JPEG responsivo (800/1200/1628 px) com pré-carregamento.
- Fotos com `loading="lazy"`; vídeos carregam só a capa — o player do YouTube/Vimeo/MP4 entra no clique (`youtube-nocookie`).
- Animações (em `src/motion.js`), todas desligadas com "reduzir movimento":
  - abertura: a foto abre como cortina, o nome entra letra por letra, a frase palavra por palavra; luzes desfocadas (`src/lights.js`) flutuam sobre a foto e reagem ao mouse; foto e texto acompanham o mouse e o scroll;
  - rolagem suave (Lenis), barra de progresso dourada, cabeçalho que se esconde ao descer e volta ao subir;
  - títulos sobem palavra por palavra; etiquetas "se fecham" (espaçamento das letras);
  - vídeo em destaque abre como uma tela de cinema conforme o scroll; fotos entram por cortinas em direções alternadas e se movem em camadas (velocidades diferentes); vídeos curtos entram em leque;
  - faixa de frases em movimento (`conteudo.json → faixa`) que acelera e inclina com a velocidade do scroll;
  - repertório: itens em sequência e linhas que se desenham; bloco de personalização revelado por cortina;
  - botões do WhatsApp magnéticos, anel pulsante no botão principal do contato e cursor que vira "Ampliar"/"Assistir" sobre fotos e vídeos (só com mouse).

## Desenvolvimento

```bash
npm install
npm run build        # gera site/js/app.js a partir de src/
npm run serve        # abre a pasta site/ em um servidor local
```

```
site/                     ← o que vai para o ar (Vercel: outputDirectory = site, ver vercel.json)
  index.html              ← estrutura da página
  css/main.css            ← identidade visual (tokens no topo: cores, fontes)
  js/app.js               ← gerado
  conteudo/conteudo.json  ← CONTEÚDO
  conteudo/fotos/, conteudo/videos/
  assets/images/          ← foto de abertura (versões responsivas)
src/
  main.js                 ← entrada
  content.js              ← carrega o JSON, textos, WhatsApp, redes
  portfolio.js            ← vídeo em destaque, galeria, vídeos curtos, ampliação de fotos
  shows.js                ← apresentações e repertório
  motion.js               ← animações, rolagem suave, cabeçalho, botão fixo, cursor
  lights.js               ← luzes desfocadas da abertura (canvas)
arquivo/experiencia-3d/   ← experiência 3D anterior (fora do build; ver LEIA-ME de lá)
```

Fotos atuais: abertura = cerimônia ao ar livre; portfólio = 7 fotos de cerimônias (igreja e jardim) e palco; repertório e contato = retratos do ensaio. Versões otimizadas (1800 px e 900 px) geradas a partir dos originais enviados.
