import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type { Framework, FrameworkParametros, FrameworkRequisito } from '../types/quali';
import type { CsvFrameworkRow } from '../services/qualiService';
import { formatDateBR, normalizeParametros } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface FrameworksViewProps {
  frameworks: Framework[];
  onUpdateParametros: (frameworkId: string, parametros: FrameworkParametros) => Promise<void>;
  onImportFrameworkCsv: (payload: {
    nome: string;
    versao: string;
    parametros: FrameworkParametros;
    rows: CsvFrameworkRow[];
  }) => Promise<void>;
  onLoadFrameworkRequisitos: (frameworkId: string) => Promise<FrameworkRequisito[]>;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseBool(val: string | undefined): boolean {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return ['true', '1', 'sim', 's', 'yes', 'y', 'verdadeiro'].includes(v);
}

function parseFrameworkCsv(text: string): {
  rows: CsvFrameworkRow[];
  errors: string[];
} {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], errors: ['O CSV precisa ter cabeçalho e ao menos 1 linha de requisito.'] };
  }

  const headerLine = lines[0];
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const delimiter = semicolonCount >= commaCount ? ';' : ',';

  const headers = splitCsvLine(headerLine, delimiter).map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '_')
  );

  const idxOf = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const idxCodigo = idxOf('codigo', 'code');
  const idxSecao = idxOf('secao', 'section');
  const idxTitulo = idxOf('titulo_humano', 'titulo', 'requisito', 'descricao');
  const idxOrientacao = idxOf('orientacao_evidencia', 'orientacao', 'evidencia');
  const idxTipoEv = idxOf('tipo_evidencia', 'tipo');
  const idxNivel = idxOf('nivel', 'level');
  const idxCore = idxOf('core', 'is_core');
  const idxPorSetor = idxOf('por_setor');
  const idxSetores = idxOf('setores_sugeridos', 'setores');
  const idxOrdem = idxOf('ordem', 'order');

  const errors: string[] = [];
  if (idxCodigo === -1 || idxSecao === -1 || idxTitulo === -1) {
    errors.push(
      'Colunas obrigatórias não encontradas: codigo, secao, titulo_humano.'
    );
    return { rows: [], errors };
  }

  const rows: CsvFrameworkRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const codigo = cols[idxCodigo]?.trim();
    const secao = cols[idxSecao]?.trim();
    const titulo_humano = cols[idxTitulo]?.trim();
    if (!codigo || !secao || !titulo_humano) {
      errors.push(`Linha ${i + 1}: codigo, secao ou titulo_humano vazio.`);
      continue;
    }

    const nivelRaw = idxNivel >= 0 ? Number(cols[idxNivel]) : 1;
    const nivel = nivelRaw >= 1 && nivelRaw <= 3 ? nivelRaw : 1;
    const setoresRaw = idxSetores >= 0 ? cols[idxSetores] ?? '' : '';
    const setores_sugeridos = setoresRaw
      ? setoresRaw
          .split(/[|,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    rows.push({
      codigo,
      secao,
      titulo_humano,
      orientacao_evidencia: idxOrientacao >= 0 ? cols[idxOrientacao] ?? '' : '',
      tipo_evidencia: idxTipoEv >= 0 ? cols[idxTipoEv] ?? '' : '',
      nivel,
      core: idxCore >= 0 ? parseBool(cols[idxCore]) : false,
      por_setor: idxPorSetor >= 0 ? parseBool(cols[idxPorSetor]) : false,
      setores_sugeridos,
      ordem: idxOrdem >= 0 && Number(cols[idxOrdem]) > 0 ? Number(cols[idxOrdem]) : i,
    });
  }

  return { rows, errors };
}

export const FrameworksView: React.FC<FrameworksViewProps> = ({
  frameworks,
  onUpdateParametros,
  onImportFrameworkCsv,
  onLoadFrameworkRequisitos,
}) => {
  // Edit Parameters Modal
  const [editingFw, setEditingFw] = useState<Framework | null>(null);
  const [draftParams, setDraftParams] = useState<FrameworkParametros>(
    normalizeParametros()
  );
  const [savingParams, setSavingParams] = useState(false);

  // Preview Framework Requirements Modal
  const [previewFw, setPreviewFw] = useState<Framework | null>(null);
  const [previewReqs, setPreviewReqs] = useState<FrameworkRequisito[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // CSV Importer Modal
  const [importOpen, setImportOpen] = useState(false);
  const [fwNome, setFwNome] = useState('');
  const [fwVersao, setFwVersao] = useState('1.0');
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);

  const parsedCsv = useMemo(() => {
    if (!csvText.trim()) return { rows: [] as CsvFrameworkRow[], errors: [] as string[] };
    return parseFrameworkCsv(csvText);
  }, [csvText]);

  const handleOpenParams = (fw: Framework) => {
    setEditingFw(fw);
    setDraftParams(normalizeParametros(fw.parametros));
  };

  const handleSaveParams = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFw) return;
    setSavingParams(true);
    try {
      await onUpdateParametros(editingFw.id, draftParams);
      setEditingFw(null);
    } finally {
      setSavingParams(false);
    }
  };

  const handleOpenPreview = async (fw: Framework) => {
    setPreviewFw(fw);
    setPreviewReqs([]);
    setLoadingPreview(true);
    try {
      const list = await onLoadFrameworkRequisitos(fw.id);
      setPreviewReqs(list);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!fwNome) {
      setFwNome(file.name.replace(/\.csv$/i, '').replace(/[_-]+/g, ' '));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const downloadCsvTemplate = () => {
    const template = [
      'codigo;secao;titulo_humano;orientacao_evidencia;tipo_evidencia;nivel;core;por_setor;setores_sugeridos;ordem',
      '1.1.01;1. Gestão Organizacional;Definir planejamento estratégico alinhado à segurança do paciente;Apresentar plano estratégico assinado e atas de revisão;Documento;1;true;false;Qualidade|Diretoria;1',
      '2.1.04;2. Atenção ao Paciente;Garantir dupla identificação do paciente antes de procedimentos;Fotografar pulseira padrão e protocolo de conferência;Foto/Protocolo;1;true;true;Enfermagem|Fisioterapia;2',
    ].join('\n');
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_framework_essence_quali.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fwNome.trim() || !fwVersao.trim() || parsedCsv.rows.length === 0) return;
    setImporting(true);
    try {
      await onImportFrameworkCsv({
        nome: fwNome.trim(),
        versao: fwVersao.trim(),
        parametros: normalizeParametros(),
        rows: parsedCsv.rows,
      });
      setImportOpen(false);
      setFwNome('');
      setFwVersao('1.0');
      setCsvText('');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Motor Multi-Consultoria · ONA OPSS, JCI, ISO, LGPD ou Protocolos Próprios
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Frameworks & Normas da Consultoria
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold shadow-sm self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          Importar Framework via CSV
        </button>
      </div>

      {/* Frameworks Grid */}
      {frameworks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-sm">
          <BookOpenCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Nenhum framework cadastrado ainda
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Importe uma norma ou manual via CSV para disponibilizá-la na criação de projetos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {frameworks.map((fw) => {
            const norm = normalizeParametros(fw.parametros);
            return (
              <div
                key={fw.id}
                className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        Versão {fw.versao} · Criado em {formatDateBR(fw.criado_em)}
                      </div>
                      <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                        {fw.nome}
                      </h2>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        fw.ativo ? 'text-[#047857]' : 'text-slate-400'
                      }`}
                    >
                      {fw.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  {/* Threshold Summary */}
                  <div className="mt-4 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-slate-500">Nível 1 (Eficácia)</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {norm.corte_n1_total}% / CORE {norm.corte_n1_core}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Nível 2 (Eficiência)</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {norm.corte_n2_total}% / CORE {norm.corte_n2_core}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Nível 3 (Efetividade)</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {norm.corte_n3_total}% / CORE {norm.corte_n3_core}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(fw)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#182332]" />
                    Ver Requisitos
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenParams(fw)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182332] hover:bg-[#223044] text-white text-xs font-medium"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#c7a23a]" />
                    Parâmetros de Corte
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Importar Framework CSV */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Importar Novo Framework via CSV"
        subtitle="Cria o framework e insere em lote todos os itens em framework_requisitos"
        maxWidthClass="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-import-csv"
              disabled={
                importing ||
                !fwNome.trim() ||
                !fwVersao.trim() ||
                parsedCsv.rows.length === 0
              }
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {importing
                ? 'Importando para o Supabase...'
                : `Importar ${parsedCsv.rows.length} Requisitos`}
            </button>
          </>
        }
      >
        <form id="form-import-csv" onSubmit={handleConfirmImport} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nome do Framework / Norma *
              </label>
              <input
                type="text"
                required
                value={fwNome}
                onChange={(e) => setFwNome(e.target.value)}
                placeholder="Ex: Manual ONA 2026 ou Protocolo LGPD Saúde"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Versão *
              </label>
              <input
                type="text"
                required
                value={fwVersao}
                onChange={(e) => setFwVersao(e.target.value)}
                placeholder="2026.1"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <FileSpreadsheet className="w-4 h-4 text-[#182332]" />
              <span>
                Colunas: <span className="font-mono">codigo, secao, titulo_humano, nivel, core</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={downloadCsvTemplate}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar Modelo CSV
              </button>
              <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#182332] text-white text-xs font-medium cursor-pointer hover:bg-[#223044]">
                <Upload className="w-3.5 h-3.5 text-[#c7a23a]" />
                Selecionar CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Ou cole o conteúdo CSV diretamente (separado por ponto-e-vírgula ou vírgula)
            </label>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="codigo;secao;titulo_humano;orientacao_evidencia;tipo_evidencia;nivel;core;por_setor;setores_sugeridos;ordem"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>

          {parsedCsv.errors.length > 0 && (
            <div className="p-3 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/20 text-xs text-[#b91c1c] space-y-1">
              {parsedCsv.errors.slice(0, 4).map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          )}

          {parsedCsv.rows.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#047857] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {parsedCsv.rows.length} requisitos prontos para importação
                </span>
                <span className="font-mono text-slate-500">
                  {parsedCsv.rows.filter((r) => r.core).length} CORE
                </span>
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 text-xs">
                {parsedCsv.rows.slice(0, 12).map((row, idx) => (
                  <div key={idx} className="px-4 py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-slate-900 mr-2">
                        {row.codigo}
                      </span>
                      <span className="text-slate-700 truncate">{row.titulo_humano}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      N{row.nivel} {row.core ? '· CORE' : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* Modal: Editar Parâmetros do Framework */}
      <Modal
        open={Boolean(editingFw)}
        onClose={() => setEditingFw(null)}
        title={`Parâmetros · ${editingFw?.nome ?? ''}`}
        subtitle="Limiares salvos diretamente em frameworks.parametros (JSONB)"
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingFw(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-fw-params"
              disabled={savingParams}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingParams ? 'Salvando...' : 'Salvar Parâmetros'}
            </button>
          </>
        }
      >
        <form id="form-fw-params" onSubmit={handleSaveParams} className="space-y-4">
          {[
            { title: 'Nível 1', totalKey: 'corte_n1_total' as const, coreKey: 'corte_n1_core' as const },
            { title: 'Nível 2', totalKey: 'corte_n2_total' as const, coreKey: 'corte_n2_core' as const },
            { title: 'Nível 3', totalKey: 'corte_n3_total' as const, coreKey: 'corte_n3_core' as const },
          ].map((row) => (
            <div key={row.totalKey} className="p-4 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="text-xs font-semibold text-slate-900 mb-3">{row.title}</div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Corte Geral (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={Number(draftParams[row.totalKey] ?? 80)}
                    onChange={(e) =>
                      setDraftParams((p) => ({
                        ...p,
                        [row.totalKey]: Math.min(100, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Corte CORE (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={Number(draftParams[row.coreKey] ?? 100)}
                    onChange={(e) =>
                      setDraftParams((p) => ({
                        ...p,
                        [row.coreKey]: Math.min(100, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
          ))}
        </form>
      </Modal>

      {/* Modal: Visualizar Requisitos do Framework */}
      <Modal
        open={Boolean(previewFw)}
        onClose={() => setPreviewFw(null)}
        title={`Catálogo · ${previewFw?.nome ?? ''}`}
        subtitle={
          loadingPreview
            ? 'Carregando requisitos do Supabase...'
            : `${previewReqs.length} requisitos cadastrados em framework_requisitos`
        }
        maxWidthClass="max-w-3xl"
      >
        {loadingPreview ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Consultando framework_requisitos...
          </div>
        ) : previewReqs.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Nenhum requisito encontrado para este framework.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto text-xs">
            {previewReqs.map((r) => (
              <div key={r.id} className="py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">{r.codigo}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{r.secao}</span>
                  </div>
                  <div className="font-medium text-slate-800 mt-0.5">{r.titulo_humano}</div>
                </div>
                <span className="font-mono text-[11px] text-slate-600 shrink-0">
                  N{r.nivel} {r.core ? '· CORE' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
