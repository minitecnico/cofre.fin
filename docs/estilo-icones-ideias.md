# Estilo de ícones — cards de sugestões (estilo "Ideias")

Guia para gerar ícones no mesmo estilo visual dos cards de sugestões do app Muse:
ícones ilustrados individuais, um por ideia/tema, com cara de ícone de aplicativo.

## Resumo do estilo

- **Flat design com leve profundidade**: formas simples, cores chapadas, sombra suave
  e gradiente discreto. Nada de fotorrealismo.
- **Pictograma**: um único objeto central, fácil de reconhecer em tamanho pequeno,
  representando o tema (ex.: moto para veículos, gráfico para finanças,
  calendário para prazos, carrinho para compras).
- **Formato de app icon**: composição centrada, com respiro ao redor do objeto,
  pensada para caber num quadrado arredondado (squircle) colorido.
- **Paleta vibrante e amigável**: cores saturadas, fundo em cor sólida ou
  gradiente suave, contraste alto entre objeto e fundo.
- **Traços limpos**: contornos suaves ou inexistentes, sem textura pesada,
  sem detalhes miúdos que somem em tamanho pequeno.

## Regras práticas

1. Um conceito por ícone — se precisar de dois objetos, um é o principal e o
   outro é detalhe pequeno.
2. Sem texto, sem letras, sem logotipos de marcas reais.
3. Legível a 48×48 px: se não der para identificar nesse tamanho, simplifique.
4. Fundo simples: cor sólida ou gradiente de duas cores próximas.
5. Margem interna de ~15–20% em cada lado (safe area do squircle).
6. Consistência de série: mesma espessura de traço, mesma luz (de cima),
   mesmo nível de detalhe em todos os ícones do conjunto.

## Prompt base (geradores de imagem)

```text
Flat app icon illustration of [OBJETO/TEMA], pictogram style, minimal flat design
with soft shadows and subtle gradient, vibrant solid colors, centered composition
with generous padding, rounded square app-icon format, clean vector look,
no text, no letters, no logos, friendly and modern
```

### Exemplo preenchido

```text
Flat app icon illustration of a motorcycle with a calendar badge, pictogram style,
minimal flat design with soft shadows and subtle gradient, vibrant solid colors,
centered composition with generous padding, rounded square app-icon format,
clean vector look, no text, no letters, no logos, friendly and modern
```

## Prompt negativo (se o gerador aceitar)

```text
photorealistic, 3D render, detailed texture, text, typography, watermark,
brand logo, cluttered background, multiple focal objects, dark and moody
```

## Variações úteis

- **Mais "fofo"/cartoon**: adicione `cute cartoon style, rounded shapes, kawaii`.
- **Mais corporativo**: adicione `corporate Memphis style, muted palette` —
  note que isso muda o clima; o estilo original é vibrante.
- **Monocromático**: `single color line icon, duotone, minimal line art` —
  vira outro estilo (ícone de interface), não o dos cards.

## Especificações de arquivo sugeridas

| Item | Valor |
|---|---|
| Formato | PNG (fundo sólido) ou SVG vetorial |
| Tamanho mestre | 1024×1024 px |
| Exportações | 512, 256, 128, 64, 48 px |
| Canto | Squircle com raio ≈ 22% do lado |
| Safe area | Objeto dentro dos 70% centrais |

## Checklist antes de aprovar um ícone

- [ ] Dá para identificar o tema em 1 segundo, em tamanho pequeno?
- [ ] Tem um único objeto principal?
- [ ] Sem texto e sem marca real?
- [ ] Fundo simples, contraste alto?
- [ ] Combina com os outros ícones da série (traço, luz, paleta)?
