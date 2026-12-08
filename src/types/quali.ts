export type LensMode = 'consultor' | 'executor' | 'avaliador';

export type NavView =
  | 'dashboard'
  | 'matriz'
  | 'perfis'
  | 'areas'
  | 'aprovacoes'
  | 'log';

export type OnaNivel = 1 | 2 | 3;

export type SituacaoRequisito =
  | 'pendente'
  | 'atende'
  | 'parcial'
  | 'nao_atende'
  | 'nao_aplicavel';

export type EscopoRequisito = 'rede' | 'unidade';

export type EtapaEvidencia =
  | 'aguardando_gestor'
  | 'aguardando_consultor'
  | 'aprovada'
  | 'devolvida';

export type MotivoDevolucao =
  | 'Foto ilegível'
  | 'Falta data/assinatura'
  | 'Exposição de dado sensível/LGPD'
  | 'Evidência incompleta';

export interface FrameworkParametros {
  corte_n1_total: number;
  corte_n1_core: number;
  corte_n2_total: number;
  corte_n2_core: number;
  corte_n3_total: number;
  corte_n3_core: number;
}

export interface Consultoria {
  id: string;
  nome: string;
  slug: string;
  plano?: string;
}

export interface Unidade {
  id: string;
  consultoria_id: string;
  cliente_nome: string;
  nome: string;
  cidade_uf: string;
  tipo_unidade: string;
}

export interface Framework {
  id: string;
  nome: string;
  versao: string;
  total_requisitos: number;
  parametros: FrameworkParametros;
}

export interface Projeto {
  id: string;
  consultoria_id: string;
  unidade_id: string;
  framework_id: string;
  nome: string;
  nivel_alvo: OnaNivel;
  data_visita_iac: string;
  perfis_selecionados: string[];
  parametros?: FrameworkParametros;
  status: 'ativo' | 'concluido' | 'pausado';
  created_at: string;
}

export interface PerfilONA {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  descricao: string;
}

export interface Area {
  id: string;
  projeto_id: string;
  nome: string;
  gestor_nome: string | null;
  gestor_email: string | null;
  customizada?: boolean;
  escopo_padrao: EscopoRequisito;
}

export interface Membro {
  id: string;
  projeto_id: string;
  area_id: string;
  nome: string;
  cargo: string;
  email: string;
  papel: 'consultor' | 'gestor' | 'executor';
}

export interface PlanoAcao5W2H {
  what: string;
  why: string;
  where: string;
  when: string;
  who: string;
  how: string;
  how_much: string;
  status: 'aberto' | 'em_andamento' | 'concluido';
}

export interface ProjetoRequisito {
  id: string;
  projeto_id: string;
  requisito_id: string;
  codigo: string;
  secao_codigo: string;
  secao_nome: string;
  subsecao_codigo: string;
  subsecao_nome: string;
  grupo_nome: string;
  nivel: OnaNivel;
  is_core: boolean;
  titulo_humano: string;
  descricao_normativa: string;
  orientacao_evidencia: string;
  escopo: EscopoRequisito;
  situacao: SituacaoRequisito;
  area_id: string | null;
  responsavel_id: string | null;
  prazo: string | null;
  atrasado?: boolean;
  justificativa_na?: string;
  perfis_aplicaveis: string[];
  plano_5w2h?: PlanoAcao5W2H | null;
  updated_at: string;
}

export interface Evidencia {
  id: string;
  projeto_id: string;
  projeto_requisito_id: string;
  area_id: string | null;
  titulo: string;
  observacao: string;
  arquivo_nome: string;
  arquivo_tipo: string;
  arquivo_url: string;
  contem_dado_pessoal: boolean;
  lgpd_confirmado: boolean;
  etapa: EtapaEvidencia;
  enviado_por: string;
  enviado_canal: 'Web' | 'Link Mágico';
  enviado_em: string;
  conferido_por?: string;
  aprovado_por?: string;
  motivo_devolucao?: MotivoDevolucao;
  comentario_revisao?: string;
}

export interface MagicLink {
  id: string;
  projeto_id: string;
  area_id: string;
  membro_id?: string | null;
  titulo: string;
  token: string;
  expira_em: string;
  ativo: boolean;
  acessos: number;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  projeto_id: string;
  usuario_nome: string;
  usuario_papel: string;
  area_nome: string;
  acao: string;
  entidade: string;
  entidade_codigo?: string;
  canal: 'Web' | 'Link Mágico';
  detalhes: string;
  antes?: string;
  depois?: string;
  created_at: string;
}

export interface SubsecaoNAOverride {
  subsecao_codigo: string;
  justificativa: string;
  aplicado_por: string;
  aplicado_em: string;
}

export interface AuthSession {
  userId: string;
  email: string;
  nome: string;
  papel: 'consultor' | 'gestor' | 'executor';
  mode: 'supabase' | 'demo';
}
