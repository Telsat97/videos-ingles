"""Teste final anti-repetição: os 9 últimos Shorts globais lado a lado (miniaturas do YouTube).

Uso: python tools/grade.py [saida.png]
Se a grade parecer o mesmo vídeo repetido (mesmo fundo, mesma abertura, mesmo layout), o próximo Short é refeito
antes de ir ao ar (decisão de 27/dez/2026). As miniaturas vêm do endereço público i.ytimg.com (sem chave).
"""
import json
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]


def main() -> None:
    saida = Path(sys.argv[1] if len(sys.argv) > 1 else "grade-ultimos-9.png").resolve()
    pub = sorted((RAIZ / "serie-ingles" / "publicados-global").glob("d*.json"))
    ids = [(p.stem, j["youtube_id"]) for p in pub if (j := json.loads(p.read_text(encoding="utf-8"))).get("youtube_id")][-9:]
    if not ids:
        sys.exit("nenhum Short publicado com youtube_id")
    with tempfile.TemporaryDirectory() as tmp:
        imgs = []
        for i, (nome, vid) in enumerate(ids):
            destino = Path(tmp) / f"{i}.jpg"
            with urllib.request.urlopen(f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg", timeout=20) as r:
                destino.write_bytes(r.read())
            imgs.append(destino)
            print(f"{i + 1}. {nome}  https://youtube.com/shorts/{vid}")
        # a miniatura hq é 4:3 com o vídeo vertical no meio: recorta o centro 9:16
        ent = sum((["-i", str(p)] for p in imgs), [])
        filtros = "".join(f"[{i}]crop=ih*9/16:ih,scale=270:480[v{i}];" for i in range(len(imgs)))
        filtros += "".join(f"[v{i}]" for i in range(len(imgs))) + f"hstack={len(imgs)}" if len(imgs) > 1 else "[v0]copy"
        subprocess.run(["ffmpeg", "-v", "error", "-y", *ent, "-filter_complex", filtros, str(saida)], check=True)
    print(f"ok: {saida}")


if __name__ == "__main__":
    main()
