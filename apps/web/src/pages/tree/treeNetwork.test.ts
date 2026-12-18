import { describe, expect, it } from 'vitest';
import type {
  FamilyTree,
  ParentChildEdge,
  PersonSummary,
  SpouseEdge,
} from '@/types/api';
import { buildTreeLayout } from './treeLayout';
import {
  buildTreeNetwork,
  networkBounds,
  settleTreeNetwork,
} from './treeNetwork';

function person(
  id: string,
  fullName: string,
  gender: PersonSummary['gender'],
  generationNo: number,
  surname = '张',
): PersonSummary {
  return {
    id,
    fullName,
    surname,
    givenName: fullName.replace(surname, ''),
    gender,
    generationNo,
    generationLabel: `第${generationNo}世`,
    lifeStatus: 'living',
    status: 'active',
    version: 1,
    hasAvatar: false,
  };
}

function parentEdge(
  id: string,
  parentId: string,
  childId: string,
  parentRole: ParentChildEdge['parentRole'],
  status = 'active',
): ParentChildEdge {
  return { id, parentId, childId, parentRole, status };
}

function spouseEdge(
  id: string,
  a: string,
  b: string,
  status: SpouseEdge['status'] = 'married',
): SpouseEdge {
  return { id, personAId: a, personBId: b, status };
}

function sampleTree(): FamilyTree {
  const father = person('p1', '张父', 'male', 1);
  const mother = person('p2', '林母', 'female', 1, '林');
  const son = person('p3', '张子', 'male', 2);
  const wife = person('p4', '李妻', 'female', 2, '李');
  const daughter = person('p5', '张女', 'female', 2);
  return {
    familyId: 'f1',
    version: 1,
    persons: [father, mother, son, wife, daughter],
    parentChild: [
      parentEdge('e1', father.id, son.id, 'father'),
      parentEdge('e2', mother.id, son.id, 'mother'),
      parentEdge('e3', father.id, daughter.id, 'father'),
      parentEdge('e4', mother.id, daughter.id, 'mother', 'inactive'),
    ],
    spouses: [spouseEdge('s1', father.id, mother.id), spouseEdge('s2', son.id, wife.id, 'divorced')],
  };
}

describe('buildTreeNetwork', () => {
  it('把每个人建成关系圆点，并生成父母与配偶连线', () => {
    const tree = sampleTree();
    const layout = buildTreeLayout(tree, { familySurname: '张' });
    const network = buildTreeNetwork(tree, layout);

    expect(network.nodes).toHaveLength(5);
    expect(network.edges).toHaveLength(6);

    const fatherEdge = network.edges.find((edge) => edge.id === 'parent:e1');
    expect(fatherEdge).toMatchObject({
      kind: 'parent',
      label: '父',
      directed: true,
      inactive: false,
    });

    const spouse = network.edges.find((edge) => edge.id === 'spouse:s2');
    expect(spouse).toMatchObject({
      kind: 'spouse',
      label: '离异',
      directed: false,
      dashed: true,
      inactive: true,
    });
  });

  it('保留失效的父母关系但标记为虚线', () => {
    const tree = sampleTree();
    const layout = buildTreeLayout(tree, { familySurname: '张' });
    const network = buildTreeNetwork(tree, layout);

    const inactive = network.edges.find((edge) => edge.id === 'parent:e4');
    expect(inactive).toMatchObject({ dashed: true, inactive: true });
  });

  it('力学布局会收敛在画布范围内', () => {
    const tree = sampleTree();
    const layout = buildTreeLayout(tree, { familySurname: '张' });
    const network = buildTreeNetwork(tree, layout);
    settleTreeNetwork(network, 120);

    for (const node of network.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(node.x).toBeGreaterThan(0);
      expect(node.y).toBeGreaterThan(0);
      expect(node.x).toBeLessThan(network.width);
      expect(node.y).toBeLessThan(network.height);
    }
    const bounds = networkBounds(network);
    expect(bounds.maxX).toBeGreaterThan(bounds.minX);
    expect(bounds.maxY).toBeGreaterThan(bounds.minY);
  });
});
