import {Audio} from '@remotion/media';
import React from 'react';
import {AbsoluteFill, Easing, interpolate, Sequence, spring, staticFile, useVideoConfig} from 'remotion';
import {clamp, Ilustracao, useT} from './comuns';
import {COR, TEXTO, TITULO} from './tema';
import {Personagem, type Expressao, type Palavra} from './Personagem';
import {CENARIO, PERSONAGENS, quem} from './Podcast';
import {momento, type Cena, type Episodio as Ep, type Fala} from './tipos';

// Micro-Short global ("dica"): uma ideia por tela em tela cheia, corte seco entre telas, cor de fundo
// diferente a cada tela (quebra de padrão a cada 2-3 s), zoom de impacto na entrada, legenda grande em
// blocos de até 4 palavras e um quiz sem resposta no fim (puxa o replay). Ver serie-ingles/PLANO-DO-TIME.md.

// Teste de capa quente (aprovado pelo dono em 10/nov/2026, avaliar no Raio-X depois de 1 semana): o YouTube escolhe
// sozinho o quadro de capa dos Shorts, e os 5 com capa laranja ("Your turn!") tiveram 787-1.200 views contra mediana
// ~200 dos de fundo escuro. Todas as telas ficam quentes e vivas, ainda com cor diferente a cada tela.
// Paleta escura anterior: erro #2B0E14, certo #0E3B2A, regra #13224A, bonus #3B1F66, quiz #101826.
type Cor = {fundo: string; texto: string; destaque: string; selo: string};
const PALETA: Record<NonNullable<Cena['visual']>, Cor> = {
  erro: {fundo: '#F59200', texto: '#FFFFFF', destaque: '#FFFFFF', selo: '❌'},
  certo: {fundo: '#F07A1A', texto: '#FFFFFF', destaque: '#FFF3B0', selo: '✅'},
  regra: {fundo: '#E8456B', texto: '#FFFFFF', destaque: COR.amarelo, selo: '💡'},
  vez: {fundo: COR.coral, texto: '#FFFFFF', destaque: COR.amarelo, selo: '🎤'},
  bonus: {fundo: '#D9480F', texto: '#FFFFFF', destaque: '#FFE3F7', selo: '🎁'},
  quiz: {fundo: '#B3245F', texto: '#FFFFFF', destaque: COR.amarelo, selo: '🤔'},
};

// Estilos visuais (dez/2026, auditoria de monetização: Shorts seguidos não podem parecer o mesmo vídeo com outra
// palavra). Cada roteiro escolhe um "estilo"; o roteirista alterna para nunca repetir o do Short anterior.
// fundo = cor por tela (continua mudando a cada tela); claro = texto escuro, sem sombra.
type Estilo = {cores: Record<NonNullable<Cena['visual']>, string>; texto: string; destaque: string; claro?: boolean};
const ESTILOS: Record<string, Estilo> = {
  caderno: {cores: {erro: '#FFF4D6', certo: '#EAF7E4', regra: '#FDF0E0', vez: '#FFF4D6', bonus: '#F3ECFF', quiz: '#E8F1FF'},
    texto: COR.tinta, destaque: '#D6336C', claro: true},
  lousa: {cores: {erro: '#2F4A3A', certo: '#24453A', regra: '#2B4034', vez: '#22403A', bonus: '#33463B', quiz: '#1F3A33'},
    texto: '#F4F1E8', destaque: '#FFE066'},
  noite: {cores: {erro: '#1B1446', certo: '#0E2A47', regra: '#24104A', vez: '#0F2440', bonus: '#2A0F3F', quiz: '#121A3F'},
    texto: '#FFFFFF', destaque: '#5CF2E8'},
  chat: {cores: {erro: '#E7F0EA', certo: '#DDF3E4', regra: '#E9ECF5', vez: '#E7F0EA', bonus: '#F3E9F5', quiz: '#E5EEF7'},
    texto: COR.tinta, destaque: '#128C7E', claro: true},
};
const cores = (estilo: string | undefined, v: NonNullable<Cena['visual']>): Cor & {claro: boolean} => {
  const e = estilo ? ESTILOS[estilo] : undefined;
  if (!e) return {...PALETA[v], claro: false};
  return {fundo: e.cores[v], texto: e.texto, destaque: e.destaque, selo: PALETA[v].selo, claro: !!e.claro};
};

// Fundo próprio de cada estilo (desenhado em CSS, leve para o render).
const Fundo: React.FC<{estilo?: string; p: Cor}> = ({estilo, p}) => {
  if (estilo === 'caderno')
    return (
      <AbsoluteFill style={{backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 78px, rgba(60,110,200,.22) 78px 81px)'}}>
        <div style={{position: 'absolute', left: 120, top: 0, bottom: 0, width: 5, background: 'rgba(214,51,108,.45)'}} />
      </AbsoluteFill>
    );
  if (estilo === 'lousa')
    return (
      <AbsoluteFill style={{boxShadow: 'inset 0 0 0 26px #6B4A2B, inset 0 0 0 34px #4A3320, inset 0 0 220px rgba(0,0,0,.45)',
        backgroundImage: 'radial-gradient(rgba(255,255,255,.05) 1px, transparent 1px)', backgroundSize: '9px 9px'}} />
    );
  if (estilo === 'noite')
    return (
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 40%, ${p.destaque}30 0%, transparent 50%),
        repeating-linear-gradient(90deg, rgba(255,255,255,.04) 0 2px, transparent 2px 90px),
        repeating-linear-gradient(0deg, rgba(255,255,255,.04) 0 2px, transparent 2px 90px)`}} />
    );
  if (estilo === 'chat') return <AbsoluteFill style={{backgroundImage: 'radial-gradient(rgba(18,140,126,.10) 2px, transparent 2px)', backgroundSize: '40px 40px'}} />;
  return <AbsoluteFill style={{background: `radial-gradient(circle at 50% 38%, ${p.destaque}33 0%, transparent 55%)`}} />;
};

// No estilo "chat", uma fala de personagem ("Leo: ...") vira balão de mensagem: quem fala primeiro fica à esquerda.
const Balao: React.FC<{texto: string; direita: boolean; fs: number; p: Cor; k?: number}> = ({texto, direita, fs, p, k = 1}) => {
  const [nome, ...resto] = texto.split(':');
  return (
    <div style={{alignSelf: direita ? 'flex-end' : 'flex-start', maxWidth: '92%', background: direita ? '#D9FDD3' : '#FFFFFF',
      borderRadius: direita ? '44px 44px 8px 44px' : '44px 44px 44px 8px', padding: `${26 * k}px 38px`, boxShadow: '0 10px 30px rgba(0,0,0,.15)'}}>
      <div style={{fontFamily: TEXTO, fontWeight: 900, fontSize: 44 * k, color: p.destaque}}>{nome.trim()}</div>
      <div style={{fontFamily: TITULO, fontWeight: 700, fontSize: Math.min(fs, 96 * k), lineHeight: 1.1, color: p.texto, whiteSpace: 'pre-line'}}>
        {resto.join(':').trim()}
      </div>
    </div>
  );
};

// Zonas fixas da tela com elenco (nada encosta em nada): topo/tema até y 400 · texto 410-850 · Mia e Leo 860-1280 ·
// balcão 1250-1400 · legenda 1420+. A altura do texto é estimada e, se não couber, tudo encolhe junto (k < 1).
const ZONA_TEXTO = {top: 410, altura: 420, largura: 874};
const linhasDe = (texto: string, fs: number) =>
  texto.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil((l.length * fs * 0.55) / ZONA_TEXTO.largura)), 0);
const alturaTexto = (cena: Cena, fs: number, balao: boolean, selo: number) => {
  const g = cena.grande ?? '';
  let h = selo ? selo + 16 : 0;
  const nBaloes = balao ? g.split(/\n(?=[A-Z][a-z]+:)/).length : 0;
  h += balao ? nBaloes * (44 * 1.2 + 52 + 14) + linhasDe(g.replace(/^[A-Z][a-z]+: ?/gm, ''), Math.min(fs, 96)) * Math.min(fs, 96) * 1.1 : linhasDe(g, fs) * fs * 1.05;
  if (cena.pequeno) h += 16 + linhasDe(cena.pequeno, 66) * 66 * 1.2;
  if (cena.visual === 'quiz' && cena.opcoes) h += 16 + cena.opcoes.length * 118;
  if (cena.visual === 'vez') h += 16 + 200;
  return h;
};

const SFX: Record<NonNullable<Cena['visual']>, string> = {erro: 'erro', certo: 'ding', regra: 'pop', vez: 'pop', bonus: 'whoosh', quiz: 'tick'};

// Tamanho que faz o texto caber em até 3 linhas na largura útil (zona segura: x 64-900).
const tamanho = (texto: string, max: number) => {
  const maiorLinha = Math.max(...texto.split('\n').map((l) => l.length));
  const porLargura = 860 / (Math.max(maiorLinha, 8) * 0.55);
  const linhas = Math.ceil(texto.length / 18);
  return Math.min(max, porLargura, linhas > 2 ? 104 : max);
};

const Tela: React.FC<{cena: Cena; estilo?: string; falantes: string[]; elenco: boolean; lugar?: string}> = ({cena, estilo, falantes, elenco, lugar}) => {
  const {t, frame, fps} = useT();
  const v = cena.visual ?? 'regra';
  const p = cores(estilo, v);
  // O erro é o gancho: aparece já no corte (quadro 0 na primeira tela). Ele é mostrado, nunca falado.
  const tGrande = v === 'erro' ? cena.inicio : momento(cena, 'grande') ?? cena.inicio;
  const tPequeno = momento(cena, 'pequeno');
  const mG = spring({frame: frame - Math.round(tGrande * fps), fps, config: {damping: 11, stiffness: 220}});
  // O selo (❌ ✅ 💡…) entra no corte, antes do texto: a tela nunca fica vazia.
  const mSelo = spring({frame: frame - Math.round(cena.inicio * fps), fps, config: {damping: 11, stiffness: 220}});
  const mP = tPequeno === null ? 0 : spring({frame: frame - Math.round(tPequeno * fps), fps, config: {damping: 14}});
  // Zoom de impacto na entrada da tela + câmera que nunca para (deriva lenta).
  const punch = interpolate(t, [cena.inicio, cena.inicio + 0.2], [estilo && estilo !== 'quente' ? 1 : 1.12, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  // Transição de entrada própria de cada estilo (quente: zoom; caderno: página que desliza; lousa: giz que revela;
  // noite: surge do escuro; chat: sobe como mensagem nova).
  const ent = interpolate(t, [cena.inicio, cena.inicio + 0.28], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const entrada: React.CSSProperties =
    estilo === 'caderno' ? {transform: `translateX(${(1 - ent) * 1080}px) rotate(${(1 - ent) * 4}deg)`}
    : estilo === 'lousa' ? {clipPath: `inset(0 ${(1 - ent) * 100}% 0 0)`}
    : estilo === 'noite' ? {opacity: ent, transform: `scale(${0.92 + 0.08 * ent})`}
    : estilo === 'chat' ? {transform: `translateY(${(1 - ent) * 500}px)`, opacity: ent}
    : {};
  const deriva = 1 + 0.035 * interpolate(t, [cena.inicio, cena.fim], [0, 1], clamp);
  // Tremida curta quando o erro aparece.
  const dtErro = t - tGrande;
  const treme = v === 'erro' && dtErro >= 0 && dtErro < 0.35 ? 14 * (1 - dtErro / 0.35) : 0;
  const risco = v === 'erro' ? interpolate(t, [tGrande + 0.35, tGrande + 0.7], [0, 100], clamp) : 0;
  const grande = cena.grande ?? '';
  const balao = estilo === 'chat' ? /^([A-Z][a-z]+):/.exec(grande)?.[1] : undefined;
  // Com elenco, o selo só fica no erro e no certo (o rosto de Mia e Leo já mostra a reação) e nunca junto do balão.
  const seloTam = !elenco ? 190 : !balao && (v === 'erro' || v === 'certo') ? 84 : 0;
  const fs0 = tamanho(grande, elenco ? 104 : v === 'quiz' ? 112 : 140);
  const k = elenco ? Math.min(1, ZONA_TEXTO.altura / alturaTexto(cena, fs0, !!balao, seloTam)) : 1;
  const fs = fs0 * k;

  return (
    <AbsoluteFill style={{background: p.fundo, overflow: 'hidden'}}>
      {/* fundo de cada estilo (sem blur por quadro: render leve) */}
      <Fundo estilo={estilo} p={p} />
      {lugar && elenco && <Lugar lugar={lugar} elenco={elenco} />}
      <AbsoluteFill
        style={{
          transform: `scale(${elenco ? 1 : punch * deriva}) translate(${treme * Math.sin(frame * 2.3)}px, ${treme * Math.cos(frame * 3.1)}px)`,
          transformOrigin: '50% 45%',
        }}
      >
        <div
          style={{
            position: 'absolute', left: 56, right: 150, top: elenco ? ZONA_TEXTO.top : 410, height: elenco ? ZONA_TEXTO.altura : 860, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: elenco ? 16 * k : 34, ...entrada,
          }}
        >
          {seloTam > 0 && (
            <div style={{transform: `scale(${mSelo}) rotate(${6 * Math.sin(t * 2)}deg)`}}>
              <Ilustracao emoji={p.selo} tam={seloTam * (elenco ? k : 1)} />
            </div>
          )}
          {balao ? (
            <div style={{width: '100%', display: 'flex', flexDirection: 'column', opacity: interpolate(mG, [0, 0.3], [0, 1], clamp),
              transform: `translateY(${(1 - mG) * 60}px)`}}>
              {/* uma fala por balão: "Mia: ...\nLeo: ..." vira dois balões, cada um do seu lado */}
              {grande.split(/\n(?=[A-Z][a-z]+:)/).map((trecho, i) => {
                const quem = /^([A-Z][a-z]+):/.exec(trecho)?.[1] ?? balao;
                return (
                  <div key={i} style={{display: 'flex', flexDirection: 'column', marginTop: i ? 14 * k : 0}}>
                    <Balao texto={trecho} direita={falantes.indexOf(quem) % 2 === 1} fs={fs} p={p} k={k} />
                  </div>
                );
              })}
            </div>
          ) : (
          <div
            style={{
              position: 'relative', fontFamily: TITULO, fontWeight: 700, fontSize: fs, lineHeight: 1.05, color: p.texto,
              textAlign: 'center', whiteSpace: 'pre-line', opacity: interpolate(mG, [0, 0.3], [0, 1], clamp),
              transform: `scale(${0.7 + 0.3 * mG})`, textShadow: p.claro ? 'none' : '0 8px 30px rgba(0,0,0,.45)',
            }}
          >
            {grande}
            {v === 'erro' && (
              <div style={{position: 'absolute', left: 0, top: '52%', height: 16, width: `${risco}%`, background: p.destaque, borderRadius: 8}} />
            )}
          </div>
          )}
          {cena.pequeno && (
            <div
              style={{
                fontFamily: TEXTO, fontWeight: 800, fontSize: 66 * k, lineHeight: 1.2, color: p.destaque, textAlign: 'center',
                whiteSpace: 'pre-line', opacity: mP, transform: `translateY(${(1 - mP) * 40}px)`,
              }}
            >
              {cena.pequeno}
            </div>
          )}
          {v === 'quiz' && cena.opcoes && <Opcoes cena={cena} k={k} />}
          {v === 'vez' && <Pausa cena={cena} tam={200 * k} />}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Opcoes: React.FC<{cena: Cena; k?: number}> = ({cena, k = 1}) => {
  const {frame, fps} = useT();
  // As opções entram logo depois da pergunta (a fala 'opcoes' do roteiro é só a pausa final).
  const tO = (momento(cena, 'grande') ?? cena.inicio) + 0.6;
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 26 * k, width: '100%'}}>
      {cena.opcoes!.map((o, i) => {
        const m = spring({frame: frame - Math.round((tO + i * 0.25) * fps), fps, config: {damping: 13}});
        return (
          <div
            key={o}
            style={{
              display: 'flex', alignItems: 'center', gap: 24, background: '#FFFFFF', borderRadius: 30, padding: `${22 * k}px 30px`,
              fontFamily: TEXTO, fontWeight: 900, fontSize: 56 * k, color: COR.tinta, opacity: m, transform: `translateX(${(1 - m) * 120}px)`,
            }}
          >
            <span style={{background: COR.coral, color: '#fff', borderRadius: 18, padding: '2px 22px', fontFamily: TITULO}}>{'AB'[i]}</span>
            {o}
          </div>
        );
      })}
    </div>
  );
};

// Pausa "sua vez": anel que esvazia enquanto a pessoa repete.
const Pausa: React.FC<{cena: Cena; tam?: number}> = ({cena, tam = 200}) => {
  const {t} = useT();
  const f = cena.falas.find((x) => x.mostra === 'suavez');
  if (!f || t < f.inicio) return null;
  const p = interpolate(t, [f.inicio, f.fim], [1, 0], clamp);
  return (
    <svg width={tam} height={tam} viewBox="0 0 100 100">
      <circle cx={50} cy={50} r={42} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={10} />
      <circle cx={50} cy={50} r={42} fill="none" stroke="#fff" strokeWidth={10} strokeDasharray={`${264 * p} 264`}
        transform="rotate(-90 50 50)" strokeLinecap="round" />
    </svg>
  );
};

// Legenda grande em blocos de até 4 palavras (nunca uma palavra solta), na faixa y 1270-1450.
const Legenda: React.FC<{falas: Fala[]; claro?: boolean; baixo?: boolean}> = ({falas, claro, baixo}) => {
  const {t, frame, fps} = useT();
  const fala = falas.find((f) => f.palavras?.length && t >= f.palavras[0].s - 0.05 && t < f.fim);
  if (!fala?.palavras) return null;
  const ws = fala.palavras;
  const blocos: (typeof ws)[] = [[]];
  ws.forEach((w, i) => {
    const b = blocos[blocos.length - 1];
    b.push(w);
    const resto = ws.length - 1 - i;
    if ((b.length >= 4 || /[.!?,:]$/.test(w.w)) && resto >= 2) blocos.push([]);
  });
  const bloco = [...blocos].reverse().find((b) => b.length && t >= b[0].s - 0.05) ?? blocos[0];
  const modelo = fala.voz === 'en'; // a voz nativa (frase-modelo) ganha cor própria
  return (
    <div style={{position: 'absolute', left: 64, right: 180, top: baixo ? 1420 : 1290, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 18px'}}>
      {bloco.map((p) => {
        const dita = t >= p.s;
        const ativa = dita && t <= p.e + 0.08;
        const pop = spring({frame: frame - Math.round(p.s * fps), fps, config: {damping: 14, stiffness: 220}});
        return (
          <span
            key={p.s}
            style={{
              fontFamily: TEXTO, fontWeight: 900, fontSize: 88, lineHeight: 1.1, padding: '0 10px', borderRadius: 14,
              color: ativa || claro ? COR.tinta : '#FFFFFF', background: ativa ? (modelo ? '#38E39A' : COR.amarelo) : 'transparent',
              WebkitTextStroke: ativa || claro ? undefined : '3px rgba(0,0,0,.55)', opacity: dita ? 1 : 0,
              transform: `scale(${dita ? 0.85 + 0.15 * pop : 0.85})`,
            }}
          >
            {p.w}
          </span>
        );
      })}
    </div>
  );
};

// Etiqueta fixa no topo (abaixo da barra do app do YouTube, que cobre y < ~220), igual em todas as telas: "FIX #12" (série numerada, casa com o nome English Mistake Fix: quem vê um procura os outros)
// + o tema. Qualquer quadro que o YouTube escolha como capa do Short mostra o assunto.
const Tema: React.FC<{texto: string; dia: number | null}> = ({texto, dia}) => {
  const fs = Math.min(70, Math.floor(820 / ((texto.length + (dia ? 7 : 0)) * 0.6)));
  return (
    <div style={{position: 'absolute', left: 64, right: 180, top: 250, display: 'flex', justifyContent: 'center'}}>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 16, fontFamily: TITULO, fontWeight: 700, fontSize: fs, color: '#FFFFFF',
          background: 'rgba(0,0,0,.38)', border: '3px solid rgba(255,255,255,.35)', borderRadius: 999,
          padding: dia ? '6px 30px 6px 8px' : '8px 34px', whiteSpace: 'nowrap',
        }}
      >
        {dia && <span style={{background: COR.amarelo, color: COR.tinta, borderRadius: 999, padding: '2px 20px'}}>FIX #{dia}</span>}
        {texto}
      </div>
    </div>
  );
};

// Barra de progresso em segmentos (uma por tela).
const Progresso: React.FC<{ep: Ep; claro?: boolean}> = ({ep, claro}) => {
  const {t} = useT();
  return (
    <div style={{position: 'absolute', left: 64, right: 180, top: 372, display: 'flex', gap: 10}}>
      {ep.cenas.map((c, i) => {
        const p = interpolate(t, [c.inicio, c.fim], [0, 1], clamp);
        return (
          <div key={i} style={{flex: 1, height: 14, borderRadius: 7, background: claro ? 'rgba(31,42,68,.15)' : 'rgba(255,255,255,.25)', overflow: 'hidden'}}>
            <div style={{width: `${p * 100}%`, height: '100%', background: claro ? COR.tinta : '#FFFFFF'}} />
          </div>
        );
      })}
    </div>
  );
};

// Lugar real da cena (café, mercado, rua, casa, trabalho, viagem): um cenário montado atrás de Mia e Leo,
// com chão/balcão na cor do lugar e objetos do lugar dos dois lados (não marca-d'água: fazem parte da cena).
const CHAO: Record<string, string> = {
  cafe: '#8A5A3B', mercado: '#3F8F6B', rua: '#5B6B7F', casa: '#9C6FA8', trabalho: '#4F7584', viagem: '#3D7FA8', estudio: '#3B4677',
};
const Lugar: React.FC<{lugar: string; elenco: boolean}> = ({lugar, elenco}) => {
  const {t} = useT();
  const c = CENARIO[lugar];
  if (!c) return null;
  const props = [
    {e: c.emojis[0], x: -10, y: 900, tam: 150}, {e: c.emojis[1], x: 890, y: 860, tam: 150},
    {e: c.emojis[2], x: 10, y: 1150, tam: 120}, {e: c.emojis[3], x: 900, y: 1140, tam: 120},
  ];
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {elenco && (
        <div style={{position: 'absolute', left: -40, right: -40, top: 1250, height: 150, borderRadius: '40px 40px 0 0',
          background: `linear-gradient(180deg, ${CHAO[lugar] ?? '#555'}, ${CHAO[lugar] ?? '#555'}cc)`,
          boxShadow: '0 -8px 0 rgba(0,0,0,.18) inset'}} />
      )}
      {props.map((q, i) => (
        <div key={i} style={{position: 'absolute', left: q.x, top: q.y + 8 * Math.sin(t * 1.2 + i), opacity: elenco ? 1 : 0.35,
          transform: `rotate(${5 * Math.sin(t * 0.8 + i)}deg)`}}>
          <Ilustracao emoji={q.e} tam={q.tam} />
        </div>
      ))}
    </AbsoluteFill>
  );
};

// Mia e Leo em cena (diálogo, mini-história, situação real): mexem a boca com a fala, piscam, respiram e reagem
// a cada tela (erro → confiante, bônus → surpresa, regra → pensando, certo → feliz, quiz → curioso).
const REACAO: Record<NonNullable<Cena['visual']>, [Expressao, Expressao]> = {
  erro: ['feliz', 'neutro'], bonus: ['surpreso', 'surpreso'], regra: ['confuso', 'confuso'], certo: ['feliz', 'feliz'],
  vez: ['feliz', 'feliz'], quiz: ['confuso', 'feliz'],
};
const Elenco: React.FC<{ep: Ep}> = ({ep}) => {
  const {t} = useT();
  const ids = ['mia', 'leo'] as const;
  const dados = React.useMemo(() => {
    const pal: Record<string, Palavra[]> = {mia: [], leo: []};
    const exp: Record<string, {t: number; e: Expressao}[]> = {mia: [], leo: []};
    for (const c of ep.cenas) {
      const falam = new Set(c.falas.filter((f) => f.voz && f.voz !== 'narr' && f.voz !== 'en').map((f) => quem(f.voz)));
      for (const id of ids) exp[id].push({t: c.inicio, e: REACAO[c.visual ?? 'regra'][falam.has(id) ? 0 : 1]});
      for (const f of c.falas) if (f.voz && f.voz !== 'narr' && f.voz !== 'en' && f.palavras) pal[quem(f.voz)].push(...f.palavras);
    }
    return {pal, exp};
  }, [ep]);
  const fala = ep.cenas.flatMap((c) => c.falas).find((f) => f.palavras?.length && t >= f.inicio && t < f.fim);
  const ativo = fala && fala.voz !== 'narr' && fala.voz !== 'en' ? quem(fala.voz) : null;
  return (
    <>
      {ids.map((id) => {
        const p = PERSONAGENS[id];
        const x = id === 'mia' ? 330 : 700;
        const foco = ativo === id;
        return (
          <React.Fragment key={id}>
            <Personagem id={id} visual={p.visual} palavras={dados.pal[id]} expressoes={dados.exp[id]}
              olhar={id === 'mia' ? 1 : -1} x={x} y={1040} escala={foco ? 1.12 : 1.02} />
            <div style={{position: 'absolute', left: x - 90, top: 1290, width: 180, textAlign: 'center', fontFamily: TITULO,
              fontWeight: 700, fontSize: 44, color: '#fff', background: p.cor, borderRadius: 999, opacity: foco ? 1 : 0.7}}>
              {p.nome}
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
};

// capa=true: quadro para a capa do Short (sem legenda; ver tools/produzir.py).
export const Dica: React.FC<{ep: Ep; formato?: 'horizontal' | 'vertical'; capa?: boolean}> = ({ep, capa}) => {
  const {fps} = useVideoConfig();
  const {frame} = useT();
  const f = (s: number) => Math.round(s * fps);
  const atual = ep.cenas.findIndex((c, i) => frame >= (i === 0 ? 0 : f(c.inicio)) && (i === ep.cenas.length - 1 || frame < f(c.fim)));
  const cena = ep.cenas[Math.max(0, atual)];
  const claro = !!(ep.estilo && ESTILOS[ep.estilo]?.claro);
  // Mia e Leo aparecem em todo Short com lugar (dez/2026: os Shorts com personagens tiveram 2-5x mais views),
  // mesmo quando só o narrador fala: eles ouvem e reagem.
  const elenco = !!ep.lugar || ep.cenas.some((c) => c.falas.some((f) => f.voz === 'mia' || f.voz === 'leo'));
  // Balões do lado de quem fala: Mia à esquerda e Leo à direita (como os bonecos); outros nomes na ordem em que aparecem.
  const falantes = ['Mia', 'Leo', ...new Set(ep.cenas.flatMap((c) => [...(c.grande ?? '').matchAll(/^([A-Z][a-z]+):/gm)].map((m) => m[1])))].filter((x, i, a) => a.indexOf(x) === i);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {/* A primeira tela "começa" 0,4 s antes do vídeo: no quadro 0 o gancho já está inteiro na tela. */}
      <Tela cena={atual <= 0 ? {...cena, inicio: -0.4} : cena} estilo={ep.estilo} falantes={falantes} elenco={elenco} lugar={ep.lugar} />
      {elenco && <Elenco ep={ep} />}
      <Tema texto={ep.tema ?? ep.titulo} dia={Number(/^d(\d+)-/.exec(ep.slug)?.[1]) || null} />
      <Progresso ep={ep} claro={claro} />
      {!capa && <Legenda falas={cena.falas} claro={claro} baixo={elenco} />}
      <Audio src={staticFile(ep.audio)} />
      {ep.estilo && <Audio src={staticFile(`_sfx/musica-${ep.estilo}.wav`)} loop volume={0.07} />}
      {ep.cenas.map((c, i) => (
        <Sequence key={`sfx${i}`} from={f(c.visual === 'erro' ? c.inicio : momento(c, 'grande') ?? c.inicio)} durationInFrames={f(1)} layout="none">
          <Audio src={staticFile(`_sfx/${SFX[c.visual ?? 'regra']}.wav`)} volume={c.visual === 'erro' ? 0.5 : 0.32} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
