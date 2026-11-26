import { describe, it, expect } from 'vitest';
import {
  exportToMermaid,
  generateDiagramFromText,
  parseMermaidFlowchart,
} from '@/lib/mermaid';

describe('mermaid converter and text-to-diagram generator', () => {
  it('parses flowchart LR with shapes, edge labels and dashed edges', () => {
    const code = [
      'flowchart LR',
      '  client(["React UI"]) -->|"HTTPS"| bff["BFF Node"]',
      '  bff --> check{"Valid?"}',
      '  check -->|"Yes"| db[("PostgreSQL")]',
      '  check -.->|"No"| err("401 Error")',
    ].join('\n');

    const result = parseMermaidFlowchart(code);
    expect(result.direction).toBe('LR');
    expect(result.nodes).toHaveLength(5);
    expect(result.edges).toHaveLength(4);

    const byId = Object.fromEntries(result.nodes.map((n) => [n.id, n]));
    expect(byId.client.type).toBe('ellipse');
    expect(byId.bff.type).toBe('rectangle');
    expect(byId.check.type).toBe('diamond');
    expect(byId.db.type).toBe('cylinder');
    expect(byId.err.type).toBe('roundedRect');

    expect(result.edges[0].data?.label).toBe('HTTPS');
    expect(result.edges[3].data?.strokeStyle).toBe('dashed');
  });

  it('exports DrawIt nodes and edges back to valid Mermaid flowchart syntax', () => {
    const { nodes, edges } = parseMermaidFlowchart(
      'flowchart TD\n  a["Frontend"] -->|"REST"| b[("Database")]'
    );
    const exported = exportToMermaid(nodes, edges);

    expect(exported).toContain('flowchart TD');
    expect(exported).toContain('a["Frontend"]');
    expect(exported).toContain('b[("Database")]');
    expect(exported).toContain('a -->|"REST"| b');
  });

  it('generates structured diagram from plain numbered Russian steps', () => {
    const text = [
      '1. Запуск клиента',
      '2. Проверка токена?',
      '3. База данных PostgreSQL',
    ].join('\n');

    const result = generateDiagramFromText(text);
    expect(result.nodes).toHaveLength(3);
    expect(result.edges).toHaveLength(2);
    expect(result.nodes[1].type).toBe('diamond');
    expect(result.nodes[2].type).toBe('cylinder');
  });

  it('parses chained arrows in a single line', () => {
    const result = generateDiagramFromText('Клиент -> API Gateway -> База PostgreSQL');
    expect(result.nodes).toHaveLength(3);
    expect(result.edges).toHaveLength(2);
    expect(result.nodes[2].type).toBe('cylinder');
  });
});
