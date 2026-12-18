'use strict';

/*
 * شبكة المعرفة — رسم بياني للمفاهيم والأدوات والعلاقات بينها،
 * يُبنى من سجل الأدوات وقاعدة المفاهيم + العلاقات المستخرجة لغوياً.
 * يوفّر للمخطط:
 *  - جيران العقدة (ما يرتبط بها).
 *  - مقارنة منظمة بين عقدتين (حقول مشتركة وفروق).
 *  - المسار بين مفهومين متناقضين (لشرح الفروق).
 */

const Registry = require('../tool-registry.cjs');
const Knowledge = require('../cyber-knowledge.js');

function createGraph() {
  const nodes = new Map(); // معرّف ← {id, type, label, meta}
  const edges = [];        // {from, to, predicate, evidence?}

  function addNode(id, type, label, meta) {
    if (!nodes.has(id)) nodes.set(id, {id, type, label, meta: meta || {}});
    return nodes.get(id);
  }
  function addEdge(from, to, predicate, evidence) {
    if (!from || !to) return;
    edges.push({from, to, predicate, evidence: evidence || null});
  }

  // بناء أولي: الأدوات والتصنيفات
  for (const tool of Registry.TOOLS) {
    addNode('tool:' + tool.id, 'tool', tool.name, {record: tool});
    for (const categoryId of tool.categories || []) {
      addNode('category:' + categoryId, 'category', categoryId, {});
      addEdge('tool:' + tool.id, 'category:' + categoryId, 'member_of');
    }
    for (const alias of tool.aliases || []) {
      addNode('alias:' + alias.toLowerCase(), 'alias', alias, {});
      addEdge('alias:' + alias.toLowerCase(), 'tool:' + tool.id, 'alias_of');
    }
  }
  // المفاهيم وعلاقاتها المضمنة
  for (const concept of Knowledge.concepts) {
    addNode('concept:' + concept.id, 'concept', concept.term, {record: concept});
    for (const other of concept.contrastsWith || []) {
      addEdge('concept:' + concept.id, 'concept:' + other, 'contrasts_with');
    }
    for (const other of concept.related || []) {
      addEdge('concept:' + concept.id, 'concept:' + other, 'related_to');
    }
    for (const source of concept.sources || []) {
      addNode('source:' + source, 'source', source, {});
      addEdge('concept:' + concept.id, 'source:' + source, 'cited_by');
    }
  }

  function ingestRelations(relations) {
    for (const relation of relations || []) {
      const subjectKey = normalizeKey(relation.subject);
      const objectKey = normalizeKey(relation.object);
      if (!subjectKey || !objectKey) continue;
      const from = findNode(subjectKey);
      const to = findNode(objectKey);
      if (from && to) addEdge(from.id, to.id, relation.predicate, relation.evidence);
    }
  }

  function normalizeKey(value) {
    const raw = typeof value === 'string' ? value : value && (value.id || value.name);
    return String(raw || '').trim().toLowerCase();
  }

  function findNode(key) {
    const direct = nodes.get(key) || nodes.get('tool:' + key) || nodes.get('concept:' + key);
    if (direct) return direct;
    for (const node of nodes.values()) {
      if (node.label.toLowerCase() === key || node.id.toLowerCase().endsWith(':' + key)) return node;
    }
    return null;
  }

  function neighbors(nodeId, predicate) {
    const result = [];
    for (const edge of edges) {
      if (edge.from === nodeId && (!predicate || edge.predicate === predicate)) {
        const node = nodes.get(edge.to);
        if (node) result.push({node, predicate: edge.predicate, direction: 'out'});
      }
      if (edge.to === nodeId && (!predicate || edge.predicate === predicate)) {
        const node = nodes.get(edge.from);
        if (node) result.push({node, predicate: edge.predicate, direction: 'in'});
      }
    }
    return result;
  }

  /**
   * مقارنة منظمة بين عقدتين (أداة-أداة أو مفهوم-مفهوم).
   * تُرجع صفوفاً: {field, a, b} لحقول المقارنة المهمة.
   */
  function compare(idA, idB) {
    const nodeA = findNode(String(idA || '').toLowerCase());
    const nodeB = findNode(String(idB || '').toLowerCase());
    if (!nodeA || !nodeB) return null;
    const rows = [];
    const recordA = nodeA.meta.record || {};
    const recordB = nodeB.meta.record || {};
    if (nodeA.type === 'tool' && nodeB.type === 'tool') {
      const fields = [
        ['التصنيف', 'Category', 'categoryName'], ['الملخص', 'Summary', 'summary'], ['الغرض', 'Purpose', 'purpose'],
        ['المدخلات', 'Inputs', 'inputs'], ['المخرجات', 'Outputs', 'outputs'],
        ['العمل دون إنترنت', 'Offline operation', 'offline'], ['الاتصال الشبكي', 'Network', 'network'],
        ['القيود', 'Limits', 'limits']
      ];
      for (const [labelAr, labelEn, key] of fields) {
        rows.push({field: labelAr, fieldEn: labelEn, a: formatValue(recordA[key]), b: formatValue(recordB[key])});
      }
    } else if (nodeA.type === 'concept' && nodeB.type === 'concept') {
      const fields = [
        ['التعريف', 'Definition', 'definition'], ['التمييز', 'Distinction', 'distinction'],
        ['مثال', 'Example', 'example'], ['المجال', 'Domain', 'domain']
      ];
      for (const [labelAr, labelEn, key] of fields) {
        rows.push({field: labelAr, fieldEn: labelEn, a: formatValue(recordA[key]), b: formatValue(recordB[key])});
      }
    } else {
      rows.push({field: 'النوع', fieldEn: 'Type', a: nodeA.type, b: nodeB.type});
    }
    // علاقات مشتركة
    const shared = [];
    const neighborsA = new Set(neighbors(nodeA.id).map((item) => item.node.id + ':' + item.predicate));
    for (const item of neighbors(nodeB.id)) {
      const key = item.node.id + ':' + item.predicate;
      if (neighborsA.has(key)) shared.push({node: item.node.id, predicate: item.predicate});
    }
    return {a: nodeA, b: nodeB, rows, sharedRelations: shared.slice(0, 8)};
  }

  function formatValue(value) {
    if (Array.isArray(value)) return value.join('، ');
    return String(value == null ? 'غير مذكور في السجل' : value);
  }

  return Object.freeze({
    nodes, edges, addNode, addEdge, ingestRelations,
    findNode, neighbors, compare
  });
}

module.exports = {createGraph};
