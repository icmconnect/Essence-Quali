export type LensMode = 'consultor' | 'executor' | 'avaliador';

export type NavView =
  | 'dashboard'
  | 'matriz'
  | 'perfis'
  | 'areas'
  | 'aprovacoes'
  | 'log'
  | 'clientes'
  | 'frameworks';

export type OnaNivel = 1 | 2 | 3;

export type SituacaoRequisito =
  | 'nao_avaliado'
  | 'atende'
  | 'parcial'
  | 'nao_atende';

export type StatusPendencia =
  | 'aberta'
  | 'em_andamento'
  | 'concluida'
  | 'cancelada';

export type StatusEvidencia =
  | 'pendente'
  | 'em_revisao'
  | 'aprovada'
  | 'devolvida';

export type MotivoDevolucao =
  | 'Foto ilegível'
  | 'Falta data/assinatura'
  | 'Exposição de dado sensível/LGPD'
  | 'Evidência incompleta';

export interface FrameworkParametros {
  corte_n1_total?: number;
  corte_n1_core?: number;
  corte_n2_total?: number;
  corte_n2_core?: number;
  corte_n3_total?: number;
  corte_n3_core?: number;
  [key: string]: unknown;
}

export interface Consultoria {
  id: string;
  nome: string;
  criado_em: string;
}

export interface Cliente {
  id: string;
  consultoria_id: string;
  nome: string;
  criado_em: string;
}

export interface Unidade {
  id: string;
  consultoria_id: string;
  cliente_id: string;
  nome: string;
  cidade_uf: string;
  criado_em: string;
}

export interface Framework {
  id: string;
  consultoria_id: string;
  nome: string;
  versao: string;
  parametros: FrameworkParametros;
  ativo: boolean;
  criado_em: string;
}

export interface FrameworkRequisito {
  id: string;
  consultoria_id: string;
  framework_id: string;
  codigo: string;
  secao: string;
  titulo_humano: string;
  orientacao_evidencia: string | null;
  tipo_evidencia: string | null;
  nivel: number;
  core: boolean;
  por_setor: boolean;
  setores_sugeridos: string[] | null;
  ordem: number;
}

export interface Projeto {
  id: string;
  consultoria_id: string;
  unidade_id: string;
  framework_id: string;
  titulo: string;
  nivel_alvo: OnaNivel;
  data_alvo: string | null;
  status: string;
  criado_em: string;
}

export interface Requisito {
  id: string;
  consultoria_id: string;
  projeto_id: string;
  unidade_id: string;
  setor_id: string | null;
  fase_id: string | null;
  origem_id: string | null;
  codigo: string;
  secao: string;
  titulo_humano: string;
  orientacao_evidencia: string | null;
  tipo_evidencia: string | null;
  nivel: number;
  core: boolean;
  aplicavel: boolean;
  justificativa_na: string | null;
  situacao: SituacaoRequisito;
  observacao: string | null;
  atualizado_em: string;
}

export interface Perfil {
  id: string;
  consultoria_id: string;
  nome: string;
  codigo: string;
  descricao: string | null;
  ordem: number;
  ativo: boolean;
}

export interface UnidadePerfil {
  id: string;
  consultoria_id: string;
  unidade_id: string;
  perfil_id: string;
  ativo: boolean;
  criado_em: string;
}

export interface Setor {
  id: string;
  consultoria_id: string;
  unidade_id: string;
  nome: string;
  slug: string;
  responsavel_nome: string | null;
  responsavel_contato: string | null;
}

export interface Membro {
  id: string;
  consultoria_id: string;
  user_id: string | null;
  nome: string;
  papel: string;
  unidade_id: string | null;
  setor_id: string | null;
  ativo: boolean;
  criado_em: string;
}

export interface Pendencia {
  id: string;
  consultoria_id: string;
  projeto_id: string;
  unidade_id: string;
  setor_id: string | null;
  requisito_id: string | null;
  titulo: string;
  responsavel_nome: string | null;
  responsavel_contato: string | null;
  prazo: string | null;
  status: StatusPendencia | string;
  origem: string | null;
  criado_em: string;
  concluida_em: string | null;
}

export interface Evidencia {
  id: string;
  consultoria_id: string;
  projeto_id: string;
  unidade_id: string;
  setor_id: string | null;
  requisito_id: string;
  pendencia_id: string | null;
  storage_path: string;
  mime: string | null;
  sha256: string | null;
  enviado_por: string | null;
  enviado_em: string;
  contem_dado_pessoal: boolean;
  status: StatusEvidencia | string;
  motivo_devolucao: string | null;
  revisado_por: string | null;
  revisado_em: string | null;
}

export interface LinkAcesso {
  id: string;
  consultoria_id: string;
  projeto_id: string;
  setor_id: string | null;
  token_hash: string;
  destinatario: string | null;
  expira_em: string;
  revogado: boolean;
  ultimo_uso: string | null;
  criado_em: string;
}

export interface AuditLogEntry {
  id: string;
  consultoria_id: string;
  projeto_id: string | null;
  ator: string;
  acao: string;
  entidade: string;
  entidade_id: string | null;
  antes: unknown;
  depois: unknown;
  criado_em: string;
}

// Supabase Analytics Views
export interface VwProntidao {
  projeto_id: string;
  [key: string]: unknown;
}

export interface VwProntidaoNivel {
  projeto_id: string;
  nivel: number;
  total_ativos?: number;
  total?: number;
  atende?: number;
  core_ativos?: number;
  core_total?: number;
  core_atende?: number;
  pct_total?: number;
  pct_core?: number;
  [key: string]: unknown;
}

export interface VwProntidaoSecao {
  projeto_id: string;
  secao: string;
  total_ativos?: number;
  total?: number;
  atende?: number;
  parcial?: number;
  nao_atende?: number;
  nao_avaliado?: number;
  core_pendentes?: number;
  pct_conforme?: number;
  [key: string]: unknown;
}

export interface VwRequisitoPronto {
  requisito_id?: string;
  id?: string;
  projeto_id: string;
  pronto?: boolean;
  [key: string]: unknown;
}

export interface AuthContext {
  userId: string;
  email: string;
  membro: Membro;
}
