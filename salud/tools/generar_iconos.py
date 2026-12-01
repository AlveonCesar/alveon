"""Genera los íconos de Alveon Salud (plato con línea de pulso sobre los colores de Alveon).

Uso (desde la carpeta salud):  python3 tools/generar_iconos.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

BASE = Path(__file__).resolve().parent.parent
SALIDA = BASE / "icons"
L = 1024


def dibujar(margen):
    img = Image.new("RGB", (L, L))
    d = ImageDraw.Draw(img)
    a, b = (10, 31, 99), (10, 71, 184)
    for y in range(L):  # degradado diagonal
        for_x = y / (L - 1)
        c = tuple(round(a[i] + (b[i] - a[i]) * for_x) for i in range(3))
        d.line([(0, y), (L, y)], fill=c)
    m = int(L * margen)
    r = (L - 2 * m) / 2
    cx = cy = L / 2
    # Plato: aro blanco
    ancho = int(r * 0.12)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline="white", width=ancho)
    # Línea de pulso dentro del plato
    p = [(-0.72, 0.05), (-0.32, 0.05), (-0.18, -0.38), (0.0, 0.45), (0.16, -0.12), (0.26, 0.05), (0.72, 0.05)]
    pts = [(cx + x * r, cy + y * r) for x, y in p]
    d.line(pts, fill=(255, 209, 102), width=int(r * 0.11), joint="curve")
    for x, y in (pts[0], pts[-1]):
        w = r * 0.055
        d.ellipse([x - w, y - w, x + w, y + w], fill=(255, 209, 102))
    return img


def main():
    SALIDA.mkdir(exist_ok=True)
    normal, maskable = dibujar(0.16), dibujar(0.26)
    for lado, nombre in ((192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")):
        normal.resize((lado, lado), Image.LANCZOS).save(SALIDA / nombre, optimize=True)
    maskable.resize((512, 512), Image.LANCZOS).save(SALIDA / "maskable-512.png", optimize=True)
    print("Íconos generados en", SALIDA)


if __name__ == "__main__":
    main()
