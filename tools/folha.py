"""Folha de conferência visual de um Short: um quadro por tela, lado a lado (para achar coisa em cima de coisa).

Uso (depois de `produzir.py <roteiro> --sem-render`):
  python tools/folha.py <slug> saida.png [--browser-executable=...]
Cada quadro é tirado a 75% da tela, quando tudo já entrou.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]


def main() -> None:
    slug, saida, *extra = sys.argv[1:]
    ep = json.loads((RAIZ / "src/videos/ingles/episodios" / f"{slug}.json").read_text(encoding="utf-8"))
    fps = 30
    quadros = [round((c["inicio"] + 0.75 * (c["fim"] - c["inicio"])) * fps) for c in ep["cenas"]]
    with tempfile.TemporaryDirectory() as tmp:
        imgs = []
        for i, q in enumerate(quadros):
            img = Path(tmp) / f"{i}.png"
            subprocess.run(["npx", "remotion", "still", "src/index.ts", f"ingles-{slug}", str(img), f"--frame={q}",
                            "--scale=0.3", "--log=error", *extra], cwd=RAIZ, check=True, capture_output=True)
            imgs.append(img)
        ent = sum((["-i", str(p)] for p in imgs), [])
        filtro = "".join(f"[{i}]" for i in range(len(imgs))) + f"hstack={len(imgs)}"
        subprocess.run(["ffmpeg", "-v", "error", "-y", *ent, "-filter_complex", filtro, str(Path(saida).resolve())], check=True)
    print(f"ok: {saida}")


if __name__ == "__main__":
    main()
