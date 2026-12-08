import type {
  Evidencia,
  FrameworkParametros,
  OnaNivel,
  Pendencia,
  Requisito,
  SituacaoRequisito,
  VwProntidaoNivel,
  VwProntidaoSecao,
} from '../types/quali';

export interface NivelMetric {
  nivel: OnaNivel;
  label: string;
  pilar: string;
  totalAtivos: number;
  totalAtende: number;
  pctTotal: number;
  corteTotal: number;
  coreAtivos: number;
  coreAtende: number;
  pctCore: number;
  corteCore: number;
  atingiuCorte: boolean;
}

export interface SecaoMetric {
  secao: string;
  codigo: string;
  nome: string;
  totalAtivos: number;
  atende: number;
  parcial: number;
  naoAtende: number;
  naoAvaliado: number;
  naoAplicavel: number;
  corePendentes: number;
  pctConforme: number;
}

export function normalizeParametros(raw?: FrameworkParametros | null): {
  corte_n1_total: number;
  corte_n1_core: number;
  corte_n2_total: number;
  corte_n2_core: number;
  corte_n3_total: number;
  corte_n3_core: number;
} {
  return {
    corte_n1_total: Number(raw?.corte_n1_total ?? 80),
    corte_n1_core: Number(raw?.corte_n1_core ?? 100),
    corte_n2_total: Number(raw?.corte_n2_total ?? 80),
    corte_n2_core: Number(raw?.corte_n2_core ?? 100),
    corte_n3_total: Number(raw?.corte_n3_total ?? 90),
    corte_n3_core: Number(raw?.corte_n3_core ?? 100),
  };
}

export function computeNivelMetrics(
  requisitos: Requisito[],
  rawParametros: FrameworkParametros | null | undefined,
  vwNivel: VwProntidaoNivel[] = []
): NivelMetric[] {
  const parametros = normalizeParametros(rawParametros);

  const configs: Array<{
    nivel: OnaNivel;
    label: string;
    pilar: string;
    corteTotal: number;
    corteCore: number;
  }> = [
    {
      nivel: 1,
      label: 'Nível 1',
      pilar: 'Eficácia (Segurança)',
      corteTotal: parametros.corte_n1_total,
      corteCore: parametros.corte_n1_core,
    },
    {
      nivel: 2,
      label: 'Nível 2',
      pilar: 'Eficiência (Gestão Integrada)',
      corteTotal: parametros.corte_n2_total,
      corteCore: parametros.corte_n2_core,
    },
    {
      nivel: 3,
      label: 'Nível 3',
      pilar: 'Efetividade (Excelência)',
      corteTotal: parametros.corte_n3_total,
      corteCore: parametros.corte_n3_core,
    },
  ];

  return configs.map((cfg) => {
    const viewRow = vwNivel.find((v) => Number(v.nivel) === cfg.nivel);
    const ativos = requisitos.filter((r) => r.aplicavel && r.nivel <= cfg.nivel);
    const atende = ativos.filter((r) => r.situacao === 'atende');
    const coreAtivos = ativos.filter((r) => r.core);
    const coreAtende = coreAtivos.filter((r) => r.situacao === 'atende');

    const totalAtivos =
      typeof viewRow?.total_ativos === 'number'
        ? viewRow.total_ativos
        : typeof viewRow?.total === 'number'
        ? viewRow.total
        : ativos.length;

    const totalAtende =
      typeof viewRow?.atende === 'number' ? viewRow.atende : atende.length;

    const coreAtivosCount =
      typeof viewRow?.core_ativos === 'number'
        ? viewRow.core_ativos
        : typeof viewRow?.core_total === 'number'
        ? viewRow.core_total
        : coreAtivos.length;

    const coreAtendeCount =
      typeof viewRow?.core_atende === 'number' ? viewRow.core_atende : coreAtende.length;

    const pctTotal =
      typeof viewRow?.pct_total === 'number'
        ? Math.round(viewRow.pct_total)
        : totalAtivos > 0
        ? Math.round((totalAtende / totalAtivos) * 100)
        : 0;

    const pctCore =
      typeof viewRow?.pct_core === 'number'
        ? Math.round(viewRow.pct_core)
        : coreAtivosCount > 0
        ? Math.round((coreAtendeCount / coreAtivosCount) * 100)
        : 100;

    return {
      nivel: cfg.nivel,
      label: cfg.label,
      pilar: cfg.pilar,
      totalAtivos,
      totalAtende,
      pctTotal,
      corteTotal: cfg.corteTotal,
      coreAtivos: coreAtivosCount,
      coreAtende: coreAtendeCount,
      pctCore,
      corteCore: cfg.corteCore,
      atingiuCorte:
        totalAtivos > 0 && pctTotal >= cfg.corteTotal && pctCore >= cfg.corteCore,
    };
  });
}

export function extractSecaoCodigo(secao: string): string {
  const m = secao.trim().match(/^(\d+)/);
  return m ? m[1] : secao;
}

export function computeSecaoMetrics(
  requisitos: Requisito[],
  vwSecao: VwProntidaoSecao[] = []
): SecaoMetric[] {
  const distinctSecoes = Array.from(new Set(requisitos.map((r) => r.secao))).filter(Boolean);
  const secoesList =
    distinctSecoes.length > 0
      ? distinctSecoes.sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
      : [
          '1. Gestão Organizacional',
          '2. Atenção ao Paciente',
          '3. Diagnóstico e Terapêutica',
          '4. Gestão de Apoio',
        ];

  return secoesList.map((secaoLabel) => {
    const viewRow = vwSecao.find((v) => v.secao === secaoLabel);
    const items = requisitos.filter((r) => r.secao === secaoLabel);
    const naoAplicavel = items.filter((r) => !r.aplicavel).length;
    const ativos = items.filter((r) => r.aplicavel);
    const atende =
      typeof viewRow?.atende === 'number'
        ? viewRow.atende
        : ativos.filter((r) => r.situacao === 'atende').length;
    const parcial =
      typeof viewRow?.parcial === 'number'
        ? viewRow.parcial
        : ativos.filter((r) => r.situacao === 'parcial').length;
    const naoAtende =
      typeof viewRow?.nao_atende === 'number'
        ? viewRow.nao_atende
        : ativos.filter((r) => r.situacao === 'nao_atende').length;
    const naoAvaliado =
      typeof viewRow?.nao_avaliado === 'number'
        ? viewRow.nao_avaliado
        : ativos.filter((r) => r.situacao === 'nao_avaliado').length;
    const totalAtivos =
      typeof viewRow?.total_ativos === 'number'
        ? viewRow.total_ativos
        : typeof viewRow?.total === 'number'
        ? viewRow.total
        : ativos.length;
    const corePendentes =
      typeof viewRow?.core_pendentes === 'number'
        ? viewRow.core_pendentes
        : ativos.filter((r) => r.core && r.situacao !== 'atende').length;

    const pctConforme =
      typeof viewRow?.pct_conforme === 'number'
        ? Math.round(viewRow.pct_conforme)
        : totalAtivos > 0
        ? Math.round((atende / totalAtivos) * 100)
        : 0;

    return {
      secao: secaoLabel,
      codigo: extractSecaoCodigo(secaoLabel),
      nome: secaoLabel.replace(/^\d+[\s.\-–]*/, '') || secaoLabel,
      totalAtivos,
      atende,
      parcial,
      naoAtende,
      naoAvaliado,
      naoAplicavel,
      corePendentes,
      pctConforme,
    };
  });
}

export function computeGargalos(pendencias: Pendencia[], evidencias: Evidencia[]) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const atrasadas = pendencias.filter(
    (p) => p.status !== 'concluida' && p.status !== 'cancelada' && p.prazo && p.prazo < todayStr
  ).length;
  const devolvidas = evidencias.filter((e) => e.status === 'devolvida').length;
  const aguardandoPendente = evidencias.filter((e) => e.status === 'pendente').length;
  const aguardandoRevisao = evidencias.filter((e) => e.status === 'em_revisao').length;

  return {
    atrasadas,
    devolvidas,
    aguardandoAprovacao: aguardandoPendente + aguardandoRevisao,
    aguardandoPendente,
    aguardandoRevisao,
  };
}

export function daysUntilDate(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getSituacaoMeta(
  situacao: SituacaoRequisito | string,
  aplicavel = true
): {
  label: string;
  textClass: string;
  bgClass: string;
} {
  if (!aplicavel) {
    return {
      label: 'Não Aplicável (N/A)',
      textClass: 'text-[#475569]',
      bgClass: 'bg-[#64748b]/12',
    };
  }
  switch (situacao) {
    case 'atende':
      return {
        label: 'Atende',
        textClass: 'text-[#047857]',
        bgClass: 'bg-[#10b981]/10',
      };
    case 'parcial':
      return {
        label: 'Parcial',
        textClass: 'text-[#b45309]',
        bgClass: 'bg-[#f59e0b]/12',
      };
    case 'nao_atende':
      return {
        label: 'Não Atende',
        textClass: 'text-[#b91c1c]',
        bgClass: 'bg-[#ef4444]/10',
      };
    default:
      return {
        label: 'Não Avaliado',
        textClass: 'text-slate-600',
        bgClass: 'bg-slate-100',
      };
  }
}

export function formatDateTimeBR(iso: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function formatDateBR(dateStr: string | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}
