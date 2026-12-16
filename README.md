# Gabriel — violinista para casamentos

Página no estilo "link na bio", com a mesma estrutura do modelo de referência: foto de abertura, nome, frase, ícones de contato e quatro cards que abrem páginas internas deslizando para o lado.

**Páginas:** **Formatos** (níveis de atuação, serviços com vídeos, perguntas frequentes, propostas por tipo de evento, depoimentos) · **Solicitar Proposta** (lista de tipos de evento → página da proposta com vídeo, números, serviços, perguntas, depoimentos e formulário) · **Agendar Reunião** (datas e horários → formulário) · **Sobre** (apresentação, vídeo, números, textos com colagem de fotos, depoimentos).
Endereços próprios: `#formatos`, `#proposta`, `#proposta/<evento>`, `#agenda`, `#sobre`. Os formulários montam uma mensagem pronta no WhatsApp do Gabriel (não há servidor).

## Editar o conteúdo (sem programar)

Tudo fica em **`site/conteudo/conteudo.json`**. Basta editar e publicar; não precisa recompilar. O passo a passo está em `site/conteudo/LEIA-ME.txt`. Resumo:

| O quê | Onde no JSON |
|---|---|
| Nome, frase, foto e logo da abertura | `abertura` |
| WhatsApp, e-mail e redes | `contatos` |
| Cards e capas das páginas | `paginas` |
| Serviços (com vídeos) | `servicos` |
| Introdução e níveis de atuação | `formatos`, `niveis` |
| Perguntas frequentes | `faq` (gerais) e `eventos[].faq` (por tipo de evento) |
| Tipos de evento e propostas | `eventos` |
| Números | `numeros` |
| Depoimentos | `depoimentos` |
| Agenda de reuniões | `agenda` |
| Opções dos formulários | `formulario` |
| Página Sobre | `sobre` |

Textos com "inserir" e itens marcados com `"_provisorio": true` aparecem com sublinhado pontilhado até serem trocados. `?final` no fim do endereço esconde esses textos para avaliar o visual.

**WhatsApp sem número:** o botão ainda funciona (abre o WhatsApp com a mensagem pronta e a pessoa escolhe o contato). Preencha antes de divulgar o site.

## Visual

- Fundo marrom quase preto `#140803`, destaque laranja `#ff4d24` (`--accent` no topo de `site/css/main.css`).
- Fontes próprias (sem Google Fonts): **Gloock** nos títulos e **Albert Sans** nos textos, em `site/assets/fonts/`.
- Transições: telas deslizam na horizontal; capas das páginas entram com zoom suave e o título sobe; blocos aparecem conforme a rolagem; o botão voltar mostra o progresso da leitura num anel dourado. Tudo desligado com "reduzir movimento".

## Desempenho

- JavaScript de ~48 KB (≈14 KB comprimido), sem bibliotecas.
- Foto de abertura em WebP/JPEG responsivo (800/1200/1628 px) com pré-carregamento; demais imagens com `loading="lazy"`.
- Vídeos carregam só a capa; o player (YouTube `nocookie`, Vimeo ou MP4) abre no clique.

## Desenvolvimento

```bash
npm install
npm run build        # gera site/js/app.js a partir de src/
npm run serve        # abre a pasta site/ em um servidor local
```

```
site/                     ← o que vai para o ar (Vercel: outputDirectory = site, ver vercel.json)
  index.html              ← estrutura da tela inicial
  css/main.css            ← visual (cores e fontes no topo)
  js/app.js               ← gerado
  conteudo/conteudo.json  ← CONTEÚDO
  conteudo/fotos/, conteudo/videos/
  assets/images/          ← foto de abertura e retrato (versões responsivas)
  assets/fonts/
src/
  main.js                 ← entrada e navegação entre telas
  content.js              ← carrega o JSON, textos, links de WhatsApp e e-mail
  pages.js                ← ícones, cards e as quatro páginas
  ui.js                   ← blocos visuais (capa, faixas, serviços, perguntas, depoimentos, números, colagem)
  forms.js                ← formulários, agenda e envio para o WhatsApp
  media.js                ← carrosséis de vídeo, ampliação e players
  icons.js                ← ícones das redes (Simple Icons)
arquivo/experiencia-3d/   ← experiência 3D anterior (fora do build)
```
