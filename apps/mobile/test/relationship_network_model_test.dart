import 'package:family_tree/features/tree/relationship_network_model.dart';
import 'package:family_tree/features/tree/tree_layout.dart';
import 'package:family_tree/services/api_models.dart';
import 'package:flutter_test/flutter_test.dart';

ApiPerson _person(String id, String name, int generation, String gender) {
  return ApiPerson.fromJson({
    'id': id,
    'fullName': name,
    'surname': name.substring(0, 1),
    'givenName': name.substring(1),
    'gender': gender,
    'generationNo': generation,
    'generationLabel': '第$generation世',
    'lifeStatus': 'living',
    'status': 'active',
    'version': 1,
  });
}

ApiTree _tree() {
  return ApiTree(
    familyId: 'f1',
    version: 1,
    persons: [
      _person('father', '张父', 1, 'male'),
      _person('mother', '林母', 1, 'female'),
      _person('son', '张子', 2, 'male'),
      _person('daughter', '张女', 2, 'female'),
      _person('wife', '李妻', 2, 'female'),
    ],
    parentChild: const [
      ApiParentChildEdge(
        id: 'pc1',
        parentId: 'father',
        childId: 'son',
        parentRole: 'father',
        status: 'active',
      ),
      ApiParentChildEdge(
        id: 'pc2',
        parentId: 'mother',
        childId: 'son',
        parentRole: 'mother',
        status: 'active',
      ),
      ApiParentChildEdge(
        id: 'pc3',
        parentId: 'father',
        childId: 'daughter',
        parentRole: 'father',
        status: 'active',
      ),
      ApiParentChildEdge(
        id: 'pc4',
        parentId: 'mother',
        childId: 'daughter',
        parentRole: 'mother',
        status: 'active',
      ),
    ],
    spouses: const [
      ApiSpouseEdge(
        id: 's1',
        personAId: 'father',
        personBId: 'mother',
        status: 'married',
      ),
      ApiSpouseEdge(
        id: 's2',
        personAId: 'son',
        personBId: 'wife',
        status: 'married',
      ),
    ],
  );
}

void main() {
  test('builds PC-style person network with parent and spouse edges', () {
    final tree = _tree();
    final layout = TreeLayout.fromTree(tree)!;
    final model = RelationshipNetworkModel.build(tree, layout);

    expect(model.nodes, hasLength(5));
    expect(
      model.edges.where((edge) => edge.kind == NetworkEdgeKind.parent),
      hasLength(4),
    );
    expect(
      model.edges.where((edge) => edge.kind == NetworkEdgeKind.spouse),
      hasLength(2),
    );

    final parent = model.edges.firstWhere(
      (edge) => edge.sourceId == 'father' && edge.targetId == 'son',
    );
    expect(parent.label, '父');
    expect(parent.directed, isTrue);
    final spouse = model.edges.firstWhere(
      (edge) => edge.sourceId == 'father' && edge.targetId == 'mother',
    );
    expect(spouse.label, '配偶');
    expect(spouse.directed, isFalse);

    expect(
      model.connectedNodeIds('son'),
      containsAll(['son', 'father', 'mother', 'wife']),
    );
    expect(model.connectedNodeIds('son'), isNot(contains('daughter')));
    final bounds = model.boundsFor(null);
    expect(bounds.width, greaterThan(0));
    expect(bounds.height, greaterThan(0));
  });

  test('dragged nodes stay in bounds and reset to the settled layout', () {
    final tree = _tree();
    final layout = TreeLayout.fromTree(tree)!;
    final model = RelationshipNetworkModel.build(tree, layout);
    final node = model.nodeById('son')!;
    final originalX = node.x;
    final originalY = node.y;

    model.moveNode('son', -9999, 9999);
    expect(node.x, greaterThan(0));
    expect(node.x, lessThan(model.width));
    expect(node.y, greaterThan(0));
    expect(node.y, lessThan(model.height));

    model.resetLayout();
    expect(node.x, closeTo(originalX, 0.01));
    expect(node.y, closeTo(originalY, 0.01));
  });
}
