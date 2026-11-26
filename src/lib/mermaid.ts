import { Edge, MarkerType, Node } from 'reactflow';
import { getLayoutedElements, type LayoutDirection } from '@/hooks/useAutoLayout';
import { EDGE_STYLE, NODE_STYLES } from '@/lib/constants';
import type { EdgeData, NodeData, NodeType } from '@/lib/types';

export interface ParsedDiagramResult {
  nodes: Node<NodeData>[];
  edges: Edge<EdgeData>[];
  direction: LayoutDirection;
}

const MERMAID_HEADER_RE = /^(?:flowchart|graph)\s+(TB|TD|BT|LR|RL)\b/i;

function sanitizeMermaidId(rawId: string, fallbackIndex: number): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_]/g, '_');
  return cleaned || `node_${fallbackIndex}`;
}

function escapeMermaidLabel(label: string): string {
  return label.replace(/"/g, "'").replace(/\r?\n/g, ' ').trim() || 'Узел';
}

function buildNode(id: string, type: NodeType, label: string): Node<NodeData> {
  const style = NODE_STYLES[type] ?? NODE_STYLES.rectangle;
  return {
    id,
    type,
    position: { x: 0, y: 0 },
    data: {
      label: label.trim() || id,
      width: style.width,
      height: style.height,
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
      borderWidth: style.borderWidth,
      textColor: '#ffffff',
      fontSize: 14,
    },
  };
}

function buildEdge(
  id: string,
  source: string,
  target: string,
  label = '',
  strokeStyle: 'solid' | 'dashed' = 'solid',
  animated = false
): Edge<EdgeData> {
  return {
    id,
    source,
    target,
    type: 'labeled',
    style: {
      ...EDGE_STYLE,
      ...(strokeStyle === 'dashed' ? { strokeDasharray: '6 4' } : {}),
    },
    label,
    animated,
    data: {
      label,
      animated,
      strokeStyle,
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: EDGE_STYLE.stroke,
    },
  };
}

/**
 * Экспортирует текущие узлы и рёбра холста в синтаксис Mermaid flowchart.
 */
export function exportToMermaid(nodes: Node<NodeData>[], edges: Edge<EdgeData>[]): string {
  if (nodes.length === 0) {
    return 'flowchart TD\n  start(["Начало"]) --> process["Процесс"]';
  }

  const lines: string[] = ['flowchart TD'];
  const idMap = new Map<string, string>();

  nodes.forEach((node, idx) => {
    const safeId = sanitizeMermaidId(node.id, idx + 1);
    const uniqueId = Array.from(idMap.values()).includes(safeId) ? `${safeId}_${idx + 1}` : safeId;
    idMap.set(node.id, uniqueId);

    const label = escapeMermaidLabel(node.data?.label || uniqueId);
    switch (node.type) {
      case 'roundedRect':
        lines.push(`  ${uniqueId}("${label}")`);
        break;
      case 'diamond':
        lines.push(`  ${uniqueId}{"${label}"}`);
        break;
      case 'ellipse':
        lines.push(`  ${uniqueId}(["${label}"])`);
        break;
      case 'cylinder':
        lines.push(`  ${uniqueId}[("${label}")]`);
        break;
      default:
        lines.push(`  ${uniqueId}["${label}"]`);
        break;
    }
  });

  edges.forEach((edge) => {
    const src = idMap.get(edge.source);
    const dst = idMap.get(edge.target);
    if (!src || !dst) return;

    const label = escapeMermaidLabel((edge.data?.label as string) || (edge.label as string) || '');
    const isDashed = edge.data?.strokeStyle === 'dashed';
    const arrow = isDashed ? '-.->' : '-->';
    if (label) {
      lines.push(`  ${src} ${arrow}|"${label}"| ${dst}`);
    } else {
      lines.push(`  ${src} ${arrow} ${dst}`);
    }
  });

  return lines.join('\n');
}

interface ParsedToken {
  id: string;
  type: NodeType;
  label: string;
  explicitShape: boolean;
}

function stripQuotes(text: string): string {
  const t = text.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1).trim();
  }
  return t;
}

function parseNodeToken(token: string, fallbackIndex: number): ParsedToken {
  const trimmed = token.trim();
  const matchers: Array<{ re: RegExp; type: NodeType }> = [
    { re: /^([A-Za-z0-9_.-]+)\(\[(.+)\]\)$/, type: 'ellipse' },
    { re: /^([A-Za-z0-9_.-]+)\[\((.+)\)\]$/, type: 'cylinder' },
    { re: /^([A-Za-z0-9_.-]+)\{(.+)\}$/, type: 'diamond' },
    { re: /^([A-Za-z0-9_.-]+)\((.+)\)$/, type: 'roundedRect' },
    { re: /^([A-Za-z0-9_.-]+)\[(.+)\]$/, type: 'rectangle' },
  ];

  for (const { re, type } of matchers) {
    const m = trimmed.match(re);
    if (m) {
      return {
        id: m[1],
        type,
        label: stripQuotes(m[2]),
        explicitShape: true,
      };
    }
  }

  const plainId = trimmed.match(/^[A-Za-z0-9_.-]+$/)
    ? trimmed
    : sanitizeMermaidId(trimmed.slice(0, 24), fallbackIndex);
  return {
    id: plainId,
    type: 'rectangle',
    label: stripQuotes(trimmed),
    explicitShape: false,
  };
}

function upsertNode(
  nodeMap: Map<string, Node<NodeData>>,
  token: ParsedToken
): Node<NodeData> {
  const existing = nodeMap.get(token.id);
  if (existing) {
    if (token.explicitShape) {
      const style = NODE_STYLES[token.type] ?? NODE_STYLES.rectangle;
      existing.type = token.type;
      existing.data = {
        ...existing.data,
        label: token.label,
        width: style.width,
        height: style.height,
        borderColor: style.borderColor,
      };
    }
    return existing;
  }
  const created = buildNode(token.id, token.type, token.label);
  nodeMap.set(token.id, created);
  return created;
}

/**
 * Парсит Mermaid flowchart (TD/LR/BT/RL) в узлы и рёбра DrawIt с авто-раскладкой Dagre.
 */
export function parseMermaidFlowchart(source: string): ParsedDiagramResult {
  const rawLines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('%%'));

  let direction: LayoutDirection = 'TB';
  const nodeMap = new Map<string, Node<NodeData>>();
  const edges: Edge<EdgeData>[] = [];
  let autoIdx = 1;

  for (const line of rawLines) {
    const headerMatch = line.match(MERMAID_HEADER_RE);
    if (headerMatch) {
      const dir = headerMatch[1].toUpperCase();
      direction = dir === 'TD' ? 'TB' : (dir as LayoutDirection);
      continue;
    }
    if (/^(?:subgraph|end|style|classDef|class|linkStyle)\b/i.test(line)) {
      continue;
    }

    // Разбор цепочек: A --> B -->|label| C, либо A -.-> B
    const edgeRe = /\s*(-\.->|-->|===>|==>|--\s+([^-\n]+?)\s+-->|-\.\s+([^.\n]+?)\s+\.->)(?:\|([^|]+)\|)?\s*/;
    if (edgeRe.test(line)) {
      let rest = line;
      let prevToken: ParsedToken | null = null;
      while (rest.length > 0) {
        const m = rest.match(edgeRe);
        if (!m || m.index === undefined) {
          if (prevToken && rest.trim()) {
            const targetToken = parseNodeToken(rest.trim(), autoIdx++);
            upsertNode(nodeMap, targetToken);
            edges.push(buildEdge(`e_${edges.length + 1}`, prevToken.id, targetToken.id));
          }
          break;
        }

        const leftPart = rest.slice(0, m.index).trim();
        const arrowOp = m[1];
        const inlineLabel = (m[2] || m[3] || m[4] || '').trim();
        const isDashed = arrowOp.startsWith('-.');
        const rightRest = rest.slice(m.index + m[0].length).trim();

        const leftToken = leftPart ? parseNodeToken(leftPart, autoIdx++) : prevToken;
        if (leftToken) {
          upsertNode(nodeMap, leftToken);
        }

        const nextMatch = rightRest.match(edgeRe);
        const targetPart = nextMatch && nextMatch.index !== undefined
          ? rightRest.slice(0, nextMatch.index).trim()
          : rightRest;

        if (leftToken && targetPart) {
          const targetToken = parseNodeToken(targetPart, autoIdx++);
          upsertNode(nodeMap, targetToken);
          edges.push(
            buildEdge(
              `e_${edges.length + 1}`,
              leftToken.id,
              targetToken.id,
              stripQuotes(inlineLabel),
              isDashed ? 'dashed' : 'solid',
              isDashed
            )
          );
          prevToken = targetToken;
        }

        if (!nextMatch || nextMatch.index === undefined) break;
        rest = rightRest.slice(nextMatch.index);
      }
      continue;
    }

    // Отдельная декларация узла без стрелки
    const standalone = parseNodeToken(line.replace(/;$/, ''), autoIdx++);
    upsertNode(nodeMap, standalone);
  }

  const rawNodes = Array.from(nodeMap.values());
  const layoutedNodes = getLayoutedElements(rawNodes, edges, {
    direction,
    nodeSpacing: 60,
    rankSpacing: 90,
  });

  return { nodes: layoutedNodes, edges, direction };
}

/**
 * Преобразует текстовое описание процесса или код Mermaid в готовую диаграмму.
 * Поддерживает Mermaid-код, цепочки со стрелками (`A -> B -> C`),
 * нумерованные/маркированные списки и шаблоны архитектуры.
 */
export function generateDiagramFromText(input: string): ParsedDiagramResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { nodes: [], edges: [], direction: 'TB' };
  }

  if (MERMAID_HEADER_RE.test(trimmed) || /-->|-\.->/.test(trimmed)) {
    return parseMermaidFlowchart(trimmed);
  }

  // Преобразование обычных строк / стрелок `->` / списков в Mermaid-поток
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
    .filter(Boolean);

  const nodeMap = new Map<string, Node<NodeData>>();
  const edges: Edge<EdgeData>[] = [];
  let prevId: string | null = null;
  let seq = 1;

  for (const line of lines) {
    const parts = line.split(/\s*(?:->|→|=>)\s*/).filter(Boolean);
    const classifyStep = (label: string, isTerminal = false): NodeType => {
      const isCondition =
        label.endsWith('?') || /(?:^|[^\p{L}\p{N}_])если(?:[^\p{L}\p{N}_]|$)/iu.test(label);
      const isDb =
        /(?:^|[^\p{L}\p{N}_])(db|бд|postgres(?:ql)?|mysql|redis|mongo(?:db)?|баз[ауы]?)(?:[^\p{L}\p{N}_]|$)/iu.test(
          label
        );
      if (isCondition) return 'diamond';
      if (isDb) return 'cylinder';
      return isTerminal ? 'roundedRect' : 'rectangle';
    };

    if (parts.length > 1) {
      let localPrev: string | null = null;
      for (const part of parts) {
        const cleanLabel = part.trim();
        const type = classifyStep(cleanLabel, false);

        const existing = Array.from(nodeMap.values()).find(
          (n) => n.data.label.toLowerCase() === cleanLabel.toLowerCase()
        );
        const nodeId = existing ? existing.id : `step_${seq++}`;
        if (!existing) {
          nodeMap.set(nodeId, buildNode(nodeId, type, cleanLabel));
        }
        if (localPrev) {
          edges.push(buildEdge(`e_${edges.length + 1}`, localPrev, nodeId));
        } else if (prevId) {
          edges.push(buildEdge(`e_${edges.length + 1}`, prevId, nodeId));
        }
        localPrev = nodeId;
      }
      prevId = localPrev;
    } else {
      const cleanLabel = line.trim();
      const isTerminal = seq === 1 || seq === lines.length;
      const type = classifyStep(cleanLabel, isTerminal);

      const nodeId = `step_${seq++}`;
      nodeMap.set(nodeId, buildNode(nodeId, type, cleanLabel));
      if (prevId) {
        edges.push(buildEdge(`e_${edges.length + 1}`, prevId, nodeId));
      }
      prevId = nodeId;
    }
  }

  const layoutedNodes = getLayoutedElements(Array.from(nodeMap.values()), edges, {
    direction: 'TB',
    nodeSpacing: 60,
    rankSpacing: 90,
  });

  return { nodes: layoutedNodes, edges, direction: 'TB' };
}

export const MERMAID_EXAMPLES: Array<{ id: string; title: string; code: string }> = [
  {
    id: 'oauth-bff',
    title: 'OAuth2 + BFF + БД',
    code: [
      'flowchart LR',
      '  client(["React / Next.js UI"]) -->|"HTTPS"| bff["BFF Gateway (Node.js)"]',
      '  bff --> auth{"Keycloak OIDC валиден?"}',
      '  auth -->|"Да"| db[("PostgreSQL")]',
      '  auth -.->|"Нет (401)"| login["Страница входа"]',
    ].join('\n'),
  },
  {
    id: 'cicd',
    title: 'CI/CD Пайплайн',
    code: [
      'flowchart TD',
      '  push(["Git Push"]) --> lint["ESLint + Typecheck"]',
      '  lint --> unit["Vitest Unit Tests"]',
      '  unit --> e2e["Playwright E2E"]',
      '  e2e --> check{"Все проверки зелёные?"}',
      '  check -->|"Да"| deploy["Deploy GitHub Pages"]',
      '  check -.->|"Нет"| fix["Исправить ошибки"]',
    ].join('\n'),
  },
  {
    id: 'plain-text',
    title: 'Обычный текст (шаги)',
    code: [
      '1. Импорт JSON вакансий',
      '2. Фильтрация по стеку и СЗ/ИП',
      '3. Есть пробелы по опыту?',
      '4. Адаптация резюме и сопроводительного',
      '5. Сохранение в базу PostgreSQL',
    ].join('\n'),
  },
];
