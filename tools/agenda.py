"""Decide o que a rodada agendada deve produzir agora (o workflow acorda de hora em hora; ver episodio-diario.yml).

O GitHub atrasa ou pula agendamentos (medido: 1-6 h). Em vez de dois horários fixos, o robô acorda com frequência
e publica quando estiver "na hora", com base no histórico do git:
- Short global: 1 por dia (20 h entre um e outro, a qualquer hora; público do mundo todo). Era 2 por dia até 27/dez/2026:
  a auditoria de monetização pediu menos Shorts e mais capricho em cada um (política de conteúdo repetitivo);
- o episódio em português virou o desenho 3D infantil, com robô próprio (.github/workflows/kids.yml);
  a rodada "pt" antiga (apresentador adulto) só roda por disparo manual.
Imprime `rodada=nenhuma|global|pt|ambos` (para $GITHUB_OUTPUT).
"""
import subprocess
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def publicacoes(pasta: str) -> list[float]:
    """Horas (epoch) dos commits que trouxeram roteiros para a pasta de publicados (mais recente primeiro)."""
    saida = subprocess.run(["git", "log", "--format=%ct", "--diff-filter=AR", "--", pasta], cwd=RAIZ, text=True,
                           capture_output=True).stdout.split()
    return [float(t) for t in saida]


def main() -> None:
    agora = time.time()
    globais = publicacoes("serie-ingles/publicados-global")
    # 1 Short por dia (decisão de 27/dez/2026). Sem janela de horário: o GitHub só dispara algumas das 24 rodadas.
    # 20 h (e não 24) para o horário não escorregar um pouco mais tarde a cada dia por causa dos atrasos do GitHub.
    global_ok = not globais or agora - globais[0] >= 20 * 3600
    pt_ok = False  # substituído pelo kids.yml
    rodada = "ambos" if global_ok and pt_ok else "global" if global_ok else "pt" if pt_ok else "nenhuma"
    print(f"rodada={rodada}")


if __name__ == "__main__":
    main()
