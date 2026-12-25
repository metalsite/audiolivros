#!/usr/bin/env python3
"""Gera os ícones PNG a partir da identidade de icon.svg (sem rede, só PIL).

Geometria e cores copiadas do icon.svg (viewBox 512×512):
  fundo #14100c arredondado, miolo #241a10, livro aberto dourado #e8a33d,
  fones creme #f3e5cf. Desenha em 4× e reduz com LANCZOS (antialiasing).

Saídas:
  icons/icon-192.png          192×192, cantos transparentes (como o SVG)
  icons/icon-512.png          512×512, cantos transparentes
  icons/icon-maskable-512.png 512×512, fundo cheio #14100c e arte a 80%
                              (zona segura maskable), sem transparência

Reexecutável:  python3 tools/make_icons.py
"""
import os

from PIL import Image, ImageDraw

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SS = 4  # supersampling
FUNDO = (0x14, 0x10, 0x0C, 255)
MIOLO = (0x24, 0x1A, 0x10, 255)
DOURADO = (0xE8, 0xA3, 0x3D, 255)
CREME = (0xF3, 0xE5, 0xCF, 255)


def bezier(p0, p1, p2, p3, passos=48):
    pontos = []
    for k in range(passos + 1):
        t = k / passos
        u = 1 - t
        x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
        pontos.append((x, y))
    return pontos


def arco(cx, cy, r, a0, a1, passos=32):
    import math

    return [
        (cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / passos)),
         cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / passos)))
        for k in range(passos + 1)
    ]


def desenhar_arte(escala, desloc):
    """Desenha a arte do icon.svg (512) num canvas 512*SS, escalada e deslocada.

    escala/desloc em unidades do viewBox (desloc = canto superior esquerdo).
    Retorna imagem RGBA 512*SS com transparência fora do fundo arredondado.
    """
    img = Image.new("RGBA", (512 * SS, 512 * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def P(x, y):
        return ((desloc + x * escala) * SS, (desloc + y * escala) * SS)

    def caixa(x0, y0, x1, y1):
        return [P(x0, y0), P(x1, y1)]

    # fundo e miolo arredondados
    d.rounded_rectangle(caixa(0, 0, 512, 512), radius=96 * escala * SS, fill=FUNDO)
    d.rounded_rectangle(caixa(32, 32, 480, 480), radius=80 * escala * SS, fill=MIOLO)

    # livro aberto: contorno dourado (path do SVG, curvas cúbicas)
    livro = []
    livro += bezier((140, 150), (182, 128), (222, 128), (256, 156))
    livro += bezier((256, 156), (290, 128), (330, 128), (372, 150))[1:]
    livro += [(372, 362)]
    livro += bezier((372, 362), (330, 340), (290, 340), (256, 368))[1:]
    livro += bezier((256, 368), (222, 340), (182, 340), (140, 362))[1:]
    livro += [(140, 150)]
    # traço de 26 com pincel redondo amostrado (o joint="curve" do PIL
    # gera espinhos em polilinha grossa); lombada incluída no mesmo traço
    r = 13 * escala * SS
    for caminho in (livro, [(256, 156), (256, 368)]):
        for (x0, y0), (x1, y1) in zip(caminho, caminho[1:]):
            passos = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * escala * SS / 2))
            for k in range(passos + 1):
                cx, cy = P(x0 + (x1 - x0) * k / passos, y0 + (y1 - y0) * k / passos)
                d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=DOURADO)

    # fones (almofadas creme): retângulo com o lado externo arredondado (r=40)
    esquerda = [(150, 198), (136, 198)]
    esquerda += arco(136, 238, 40, -90, -180)      # canto superior esquerdo
    esquerda += [(96, 302)]
    esquerda += arco(136, 302, 40, 180, 90)        # canto inferior esquerdo
    esquerda += [(150, 342)]
    direita = [(512 - x, y) for x, y in reversed(esquerda)]
    for forma in (esquerda, direita):
        d.polygon([P(x, y) for x, y in forma], fill=CREME)
    return img


def salvar(img512ss, nome, tamanho):
    img = img512ss.resize((tamanho, tamanho), Image.LANCZOS)
    caminho = os.path.join(BASE, "icons", nome)
    img.save(caminho, "PNG", optimize=True)
    print(f"icons/{nome}: {img.size[0]}×{img.size[1]}, {os.path.getsize(caminho)} bytes")


def main():
    os.makedirs(os.path.join(BASE, "icons"), exist_ok=True)
    arte = desenhar_arte(escala=1.0, desloc=0)
    salvar(arte, "icon-192.png", 192)
    salvar(arte, "icon-512.png", 512)

    # maskable: fundo cheio #14100c, arte a 80% centrada (zona segura)
    maskable = Image.new("RGBA", (512 * SS, 512 * SS), FUNDO)
    maskable.alpha_composite(desenhar_arte(escala=0.8, desloc=512 * 0.1))
    salvar(maskable.convert("RGB"), "icon-maskable-512.png", 512)


if __name__ == "__main__":
    main()
