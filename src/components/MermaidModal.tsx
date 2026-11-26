'use client';

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store/useStore';
import { useShallow } from 'zustand/react/shallow';
import {
  exportToMermaid,
  generateDiagramFromText,
  MERMAID_EXAMPLES,
} from '@/lib/mermaid';

interface MermaidModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: 'import' | 'export';
}

export function MermaidModal({
  open,
  onOpenChange,
  initialTab = 'import',
}: MermaidModalProps) {
  const { nodes, edges, setNodes, setEdges, pushHistory } = useStore(
    useShallow((s) => ({
      nodes: s.nodes,
      edges: s.edges,
      setNodes: s.setNodes,
      setEdges: s.setEdges,
      pushHistory: s.pushHistory,
    }))
  );

  const [tab, setTab] = useState<'import' | 'export'>(initialTab);
  const [inputCode, setInputCode] = useState<string>(MERMAID_EXAMPLES[0].code);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const exportedMermaid = useMemo(
    () => exportToMermaid(nodes, edges),
    [nodes, edges]
  );

  const parsedPreview = useMemo(
    () => generateDiagramFromText(inputCode),
    [inputCode]
  );

  const handleApplyToCanvas = () => {
    if (parsedPreview.nodes.length === 0) {
      toast.error('Не удалось распознать узлы. Введите Mermaid-код или список шагов.');
      return;
    }

    pushHistory();
    setNodes(parsedPreview.nodes);
    setEdges(parsedPreview.edges);
    toast.success(
      `Построена диаграмма: ${parsedPreview.nodes.length} узл., ${parsedPreview.edges.length} связ.`
    );
    onOpenChange(false);
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedMermaid);
      toast.success('Mermaid-код скопирован');
    } catch {
      toast.error('Не удалось скопировать в буфер обмена');
    }
  };

  const handleDownloadMmd = () => {
    const blob = new Blob([exportedMermaid], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'diagram.mmd';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Файл diagram.mmd скачан');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" data-testid="mermaid-modal">
        <DialogHeader>
          <DialogTitle>Mermaid и генерация диаграммы из текста</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 border-b border-border pb-3">
          <Button
            type="button"
            variant={tab === 'import' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setTab('import')}
            data-testid="mermaid-tab-import"
          >
            Генерация / Импорт
          </Button>
          <Button
            type="button"
            variant={tab === 'export' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setTab('export')}
            data-testid="mermaid-tab-export"
          >
            Экспорт в Mermaid
          </Button>
        </div>

        {tab === 'import' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Примеры:</span>
              {MERMAID_EXAMPLES.map((ex) => (
                <Button
                  key={ex.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setInputCode(ex.code)}
                >
                  {ex.title}
                </Button>
              ))}
            </div>

            <textarea
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              rows={10}
              spellCheck={false}
              data-testid="mermaid-input"
              placeholder={'flowchart TD\n  A["Старт"] --> B{"Проверка?"}\n  B -->|"Да"| C[("База данных")]'}
              className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Поддерживаются <code>flowchart TD/LR</code>, связи <code>--&gt;</code>,{' '}
                <code>-.--&gt;</code>, подписи <code>|текст|</code> и списки с <code>-&gt;</code>.
              </span>
              <span className="font-mono text-foreground" data-testid="mermaid-preview-stats">
                Узлов: {parsedPreview.nodes.length} · Связей: {parsedPreview.edges.length}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              readOnly
              value={exportedMermaid}
              rows={10}
              spellCheck={false}
              data-testid="mermaid-output"
              className="w-full rounded-md border border-border bg-muted/40 p-3 font-mono text-xs text-foreground focus:outline-none"
            />
            <p className="text-xs text-muted-foreground">
              Код совместим с GitHub Markdown, Notion, GitLab и Mermaid Live Editor.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
          {tab === 'import' ? (
            <Button
              type="button"
              onClick={handleApplyToCanvas}
              disabled={parsedPreview.nodes.length === 0}
              data-testid="mermaid-apply"
            >
              Построить на холсте
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={handleCopyExport}>
                Копировать
              </Button>
              <Button type="button" onClick={handleDownloadMmd} data-testid="mermaid-download">
                Скачать .mmd
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
