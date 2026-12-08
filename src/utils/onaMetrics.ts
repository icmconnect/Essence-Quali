import type {
  Evidencia,
  FrameworkParametros,
  OnaNivel,
  ProjetoRequisito,
  SituacaoRequisito,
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
  codigo: string;
  nome: string;
  totalAtivos: number;
  atende: number;
  parcial: number;
  naoAtende: number;
  pendente: number;
  naoAplicavel: number;
  corePendentes: number;
  pctConforme: number;
}

export function computeNivelMetrics(
  requisitos: ProjetoRequisito[],
  parametros: FrameworkParametros
): NivelMetric[] {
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
    // Cumulative ONA eligibility: Level 2 includes N1+N2, Level 3 includes N1+N2+N3
    const ativos = requisitos.filter(
      (r) => r.nivel <= cfg.nivel && r.situacao !== 'nao_aplicavel'
    );
    const atende = ativos.filter((r) => r.situacao === 'atende');
    const coreAtivos = ativos.filter((r) => r.is_core);
    const coreAtende = coreAtivos.filter((r) => r.situacao === 'atende');

    const pctTotal = ativos.length > 0 ? Math.round((atende.length / ativos.length) * 100) : 0;
    const pctCore =
      coreAtivos.length > 0 ? Math.round((coreAtende.length / coreAtivos.length) * 100) : 100;

    return {
      nivel: cfg.nivel,
      label: cfg.label,
      pilar: cfg.pilar,
      totalAtivos: ativos.length,
      totalAtende: atende.length,
      pctTotal,
      corteTotal: cfg.corteTotal,
      coreAtivos: coreAtivos.length,
      coreAtende: coreAtende.length,
      pctCore,
      corteCore: cfg.corteCore,
      atingiuCorte: pctTotal >= cfg.corteTotal && pctCore >= cfg.corteCore,
    };
  });
}

export function computeSecaoMetrics(requisitos: ProjetoRequisito[]): SecaoMetric[] {
  const secoesBase = [
    { codigo: '1', nome: 'Gestão Organizacional' },
    { codigo: '2', nome: 'Atenção ao Paciente' },
    { codigo: '3', nome: 'Diagnóstico e Terapêutica' },
    { codigo: '4', nome: 'Gestão de Apoio' },
  ];

  return secoesBase.map((sec) => {
    const items = requisitos.filter((r) => r.secao_codigo === sec.codigo);
    const naoAplicavel = items.filter((r) => r.situacao === 'nao_aplicavel').length;
    const ativos = items.filter((r) => r.situacao !== 'nao_aplicavel');
    const atende = ativos.filter((r) => r.situacao === 'atende').length;
    const parcial = ativos.filter((r) => r.situacao === 'parcial').length;
    const naoAtende = ativos.filter((r) => r.situacao === 'nao_atende').length;
    const pendente = ativos.filter((r) => r.situacao === 'pendente').length;
    const corePendentes = ativos.filter((r) => r.is_core && r.situacao !== 'atende').length;
    const pctConforme = ativos.length > 0 ? Math.round((atende / ativos.length) * 100) : 0;

    return {
      codigo: sec.codigo,
      nome: sec.nome,
      totalAtivos: ativos.length,
      atende,
      parcial,
      naoAtende,
      pendente,
      naoAplicavel,
      corePendentes,
      pctConforme,
    };
  });
}

export function computeGargalos(requisitos: ProjetoRequisito[], evidencias: Evidencia[]) {
  const atrasados = requisitos.filter(
    (r) => r.atrasado && r.situacao !== 'atende' && r.situacao !== 'nao_aplicavel'
  ).length;
  const devolvidas = evidencias.filter((e) => e.etapa === 'devolvida').length;
  const aguardandoGestor = evidencias.filter((e) => e.etapa === 'aguardando_gestor').length;
  const aguardandoConsultor = evidencias.filter((e) => e.etapa === 'aguardando_consultor').length;

  return {
    atrasados,
    devolvidas,
    aguardandoAprovacao: aguardandoGestor + aguardandoConsultor,
    aguardandoGestor,
    aguardandoConsultor,
  };
}

export function daysUntilIAC(dateStr: string): number {
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getSituacaoMeta(situacao: SituacaoRequisito): {
  label: string;
  textClass: string;
  bgClass: string;
  dotColor: string;
} {
  switch (situacao) {
    case 'atende':
      return {
        label: 'Conforme',
        textClass: 'text-[#047857]',
        bgClass: 'bg-[#10b981]/10',
        dotColor: '#10b981',
      };
    case 'parcial':
      return {
        label: 'Parcial',
        textClass: 'text-[#b45309]',
        bgClass: 'bg-[#f59e0b]/12',
        dotColor: '#f59e0b',
      };
    case 'nao_atende':
      return {
        label: 'Não Atende',
        textClass: 'text-[#b91c1c]',
        bgClass: 'bg-[#ef4444]/10',
        dotColor: '#ef4444',
      };
    case 'nao_aplicavel':
      return {
        label: 'Não Aplicável (N/A)',
        textClass: 'text-[#475569]',
        bgClass: 'bg-[#64748b]/12',
        dotColor: '#64748b',
      };
    default:
      return {
        label: 'Em Avaliação',
        textClass: 'text-slate-600',
        bgClass: 'bg-slate-100',
        dotColor: '#94a3b8',
      };
  }
}

export function formatDateTimeBR(iso: string): string {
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

export function formatDateBR(dateStr: string): string {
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
