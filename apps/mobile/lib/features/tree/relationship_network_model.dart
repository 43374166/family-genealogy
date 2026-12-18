import 'dart:math' as math;
import 'dart:ui';

import '../../services/api_models.dart';
import 'tree_layout.dart';

const double networkWorldWidth = 1600;
const double networkWorldHeight = 1000;
const double networkNodeRadius = 23;
const double _nodeMargin = 52;
const double _labelSpace = 58;

enum NetworkEdgeKind { parent, spouse }

class NetworkPersonNode {
  NetworkPersonNode({
    required this.id,
    required this.person,
    required this.x,
    required this.y,
    required this.homeX,
    required this.homeY,
    this.vx = 0,
    this.vy = 0,
    this.radius = networkNodeRadius,
    this.dragging = false,
  });

  final String id;
  final ApiPerson person;
  double x;
  double y;
  final double homeX;
  final double homeY;
  double vx;
  double vy;
  final double radius;
  bool dragging;
}

class NetworkRelationEdge {
  const NetworkRelationEdge({
    required this.id,
    required this.kind,
    required this.sourceId,
    required this.targetId,
    required this.label,
    required this.colorValue,
    required this.directed,
    required this.dashed,
    required this.inactive,
    required this.width,
  });

  final String id;
  final NetworkEdgeKind kind;
  final String sourceId;
  final String targetId;
  final String label;
  final int colorValue;
  final bool directed;
  final bool dashed;
  final bool inactive;
  final double width;
}

class NetworkBounds {
  const NetworkBounds({
    required this.minX,
    required this.minY,
    required this.maxX,
    required this.maxY,
  });

  final double minX;
  final double minY;
  final double maxX;
  final double maxY;

  double get width => maxX - minX;
  double get height => maxY - minY;
  double get centerX => (minX + maxX) / 2;
  double get centerY => (minY + maxY) / 2;
}

class RelationshipNetworkModel {
  RelationshipNetworkModel({
    required this.nodes,
    required this.edges,
    this.width = networkWorldWidth,
    this.height = networkWorldHeight,
  }) : _byId = {for (final node in nodes) node.id: node};

  final List<NetworkPersonNode> nodes;
  final List<NetworkRelationEdge> edges;
  final double width;
  final double height;
  final Map<String, NetworkPersonNode> _byId;

  NetworkPersonNode? nodeById(String id) => _byId[id];

  Set<String> connectedNodeIds(String? personId) {
    if (personId == null) return const {};
    final result = <String>{personId};
    for (final edge in edges) {
      if (edge.sourceId == personId) result.add(edge.targetId);
      if (edge.targetId == personId) result.add(edge.sourceId);
    }
    return result;
  }

  static RelationshipNetworkModel build(ApiTree tree, TreeLayout layout) {
    final persons = <ApiPerson>[];
    final seen = <String>{};
    for (final placement in layout.placements) {
      final person = placement.person;
      if (person.status == 'merged' || !seen.add(person.id)) continue;
      persons.add(person);
    }
    if (persons.isEmpty) {
      return RelationshipNetworkModel(nodes: const [], edges: const []);
    }

    final placements = {
      for (final placement in layout.placements) placement.person.id: placement,
    };
    final anchors = persons
        .map((person) {
          final placement = placements[person.id];
          if (placement != null) return placement.center;
          return Offset(
            layout.width / 2 + _hashOffset(person.id, 17) * 120,
            layout.height / 2 + _hashOffset(person.id, 43) * 90,
          );
        })
        .toList(growable: false);
    final minAnchorX = anchors.map((point) => point.dx).reduce(math.min);
    final maxAnchorX = anchors.map((point) => point.dx).reduce(math.max);
    final minAnchorY = anchors.map((point) => point.dy).reduce(math.min);
    final maxAnchorY = anchors.map((point) => point.dy).reduce(math.max);
    final spanX = math.max(1.0, maxAnchorX - minAnchorX);
    final spanY = math.max(1.0, maxAnchorY - minAnchorY);
    final scale = math.min(
      1.35,
      math.min(
        (networkWorldWidth - _nodeMargin * 2) / spanX,
        (networkWorldHeight - _nodeMargin * 2 - _labelSpace) / spanY,
      ),
    );
    final centerX = networkWorldWidth / 2;
    final centerY = networkWorldHeight / 2;
    final midX = (minAnchorX + maxAnchorX) / 2;
    final midY = (minAnchorY + maxAnchorY) / 2;

    final nodes = <NetworkPersonNode>[];
    for (var index = 0; index < persons.length; index++) {
      final person = persons[index];
      final anchor = anchors[index];
      final x =
          centerX +
          (anchor.dx - midX) * scale +
          _hashOffset(person.id, 11) * 10;
      final y =
          centerY +
          (anchor.dy - midY) * scale +
          _hashOffset(person.id, 29) * 10;
      nodes.add(
        NetworkPersonNode(
          id: person.id,
          person: person,
          x: x,
          y: y,
          homeX: x,
          homeY: y,
        ),
      );
    }
    final nodeById = {for (final node in nodes) node.id: node};
    final edges = <NetworkRelationEdge>[];

    final parentSeen = <String>{};
    for (final edge in tree.parentChild) {
      if (!nodeById.containsKey(edge.parentId) ||
          !nodeById.containsKey(edge.childId)) {
        continue;
      }
      final key = '${edge.parentId}|${edge.childId}|${edge.parentRole}';
      if (!parentSeen.add(key)) continue;
      final meta = _parentMeta(edge.parentRole);
      final inactive = edge.status.isNotEmpty && edge.status != 'active';
      edges.add(
        NetworkRelationEdge(
          id: 'parent:${edge.id}',
          kind: NetworkEdgeKind.parent,
          sourceId: edge.parentId,
          targetId: edge.childId,
          label: meta.label,
          colorValue: meta.colorValue,
          directed: true,
          dashed: inactive,
          inactive: inactive,
          width: meta.width,
        ),
      );
    }

    final spouseSeen = <String>{};
    for (final edge in tree.spouses) {
      if (!nodeById.containsKey(edge.personAId) ||
          !nodeById.containsKey(edge.personBId)) {
        continue;
      }
      final pair = ([edge.personAId, edge.personBId]..sort()).join('|');
      if (!spouseSeen.add(pair)) continue;
      final meta = _spouseMeta(edge.status);
      edges.add(
        NetworkRelationEdge(
          id: 'spouse:${edge.id}',
          kind: NetworkEdgeKind.spouse,
          sourceId: edge.personAId,
          targetId: edge.personBId,
          label: meta.label,
          colorValue: meta.colorValue,
          directed: false,
          dashed: edge.status == 'divorced',
          inactive: edge.status == 'divorced',
          width: 1.4,
        ),
      );
    }

    final model = RelationshipNetworkModel(nodes: nodes, edges: edges);
    model.settle();
    return model;
  }

  void settle([int? iterations]) {
    final adaptive =
        iterations ??
        (nodes.length <= 80
            ? 90
            : nodes.length <= 200
            ? 42
            : 16);
    for (var index = 0; index < adaptive; index++) {
      step();
    }
    for (final node in nodes) {
      node.vx = 0;
      node.vy = 0;
    }
  }

  void step() {
    final centerX = width / 2;
    final centerY = height / 2;
    for (var i = 0; i < nodes.length; i++) {
      final a = nodes[i];
      for (var j = i + 1; j < nodes.length; j++) {
        final b = nodes[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var distance = math.sqrt(dx * dx + dy * dy);
        if (distance < 1) {
          dx = (_hashOffset('${a.id}:${b.id}', 7) * 2)
              .clamp(0.2, 2.0)
              .toDouble();
          dy = (_hashOffset('${b.id}:${a.id}', 13) * 2)
              .clamp(0.2, 2.0)
              .toDouble();
          distance = math.max(0.2, math.sqrt(dx * dx + dy * dy));
        }
        final nx = dx / distance;
        final ny = dy / distance;
        final repulsion = 10500 / (distance * distance);
        if (!a.dragging) {
          a.vx -= nx * repulsion;
          a.vy -= ny * repulsion;
        }
        if (!b.dragging) {
          b.vx += nx * repulsion;
          b.vy += ny * repulsion;
        }
        final minDistance = a.radius + b.radius + 36;
        if (distance < minDistance) {
          final push = (minDistance - distance) * 0.045;
          if (!a.dragging) {
            a.vx -= nx * push;
            a.vy -= ny * push;
          }
          if (!b.dragging) {
            b.vx += nx * push;
            b.vy += ny * push;
          }
        }
      }
    }

    for (final edge in edges) {
      final a = _byId[edge.sourceId];
      final b = _byId[edge.targetId];
      if (a == null || b == null) continue;
      final dx = b.x - a.x;
      final dy = b.y - a.y;
      final distance = math.max(1.0, math.sqrt(dx * dx + dy * dy));
      final ideal = edge.kind == NetworkEdgeKind.spouse ? 158.0 : 188.0;
      final force = (distance - ideal) * 0.0062;
      final nx = dx / distance;
      final ny = dy / distance;
      if (!a.dragging) {
        a.vx += nx * force;
        a.vy += ny * force;
      }
      if (!b.dragging) {
        b.vx -= nx * force;
        b.vy -= ny * force;
      }
    }

    for (final node in nodes) {
      if (node.dragging) {
        node.vx = 0;
        node.vy = 0;
        continue;
      }
      node.vx += (centerX - node.x) * 0.0017;
      node.vy += (centerY - node.y) * 0.0017;
      node.vx *= 0.87;
      node.vy *= 0.87;
      node.vx = node.vx.clamp(-3.8, 3.8).toDouble();
      node.vy = node.vy.clamp(-3.8, 3.8).toDouble();
      node.x += node.vx;
      node.y += node.vy;
      node.x = node.x
          .clamp(node.radius + _nodeMargin, width - node.radius - _nodeMargin)
          .toDouble();
      node.y = node.y
          .clamp(
            node.radius + _nodeMargin,
            height - node.radius - _nodeMargin - _labelSpace,
          )
          .toDouble();
    }
  }

  void resetLayout() {
    for (final node in nodes) {
      node.x = node.homeX;
      node.y = node.homeY;
      node.vx = 0;
      node.vy = 0;
      node.dragging = false;
    }
    settle();
  }

  void moveNode(String id, double x, double y) {
    final node = _byId[id];
    if (node == null) return;
    node.x = x
        .clamp(node.radius + _nodeMargin, width - node.radius - _nodeMargin)
        .toDouble();
    node.y = y
        .clamp(
          node.radius + _nodeMargin,
          height - node.radius - _nodeMargin - _labelSpace,
        )
        .toDouble();
  }

  NetworkBounds boundsFor(Set<String>? nodeIds) {
    final selected = nodeIds == null
        ? nodes
        : nodes.where((node) => nodeIds.contains(node.id)).toList();
    if (selected.isEmpty) {
      return const NetworkBounds(
        minX: 0,
        minY: 0,
        maxX: networkWorldWidth,
        maxY: networkWorldHeight,
      );
    }
    var minX = double.infinity;
    var minY = double.infinity;
    var maxX = double.negativeInfinity;
    var maxY = double.negativeInfinity;
    for (final node in selected) {
      minX = math.min(minX, node.x - node.radius - 44);
      minY = math.min(minY, node.y - node.radius - 18);
      maxX = math.max(maxX, node.x + node.radius + 44);
      maxY = math.max(maxY, node.y + node.radius + 48);
    }
    return NetworkBounds(minX: minX, minY: minY, maxX: maxX, maxY: maxY);
  }
}

class _EdgeMeta {
  const _EdgeMeta(this.label, this.colorValue, [this.width = 1.4]);

  final String label;
  final int colorValue;
  final double width;
}

_EdgeMeta _parentMeta(String role) {
  return switch (role) {
    'father' => const _EdgeMeta('父', 0xFF5E7FA0, 1.55),
    'mother' => const _EdgeMeta('母', 0xFFAD7882, 1.55),
    'adoptive' => const _EdgeMeta('养', 0xFF8A7756, 1.35),
    'step' => const _EdgeMeta('继', 0xFF9B8264, 1.25),
    'guardian' => const _EdgeMeta('护', 0xFF6D8B78, 1.25),
    _ => const _EdgeMeta('亲', 0xFF82796B, 1.4),
  };
}

_EdgeMeta _spouseMeta(String status) {
  return switch (status) {
    'married' => const _EdgeMeta('配偶', 0xFF9B8354),
    'divorced' => const _EdgeMeta('离异', 0xFF8B8B86),
    'widowed' => const _EdgeMeta('丧偶', 0xFF8C7A6D),
    _ => const _EdgeMeta('婚姻', 0xFF958D7D),
  };
}

double _hashOffset(String value, int salt) {
  var hash = salt & 0x7fffffff;
  for (final code in value.codeUnits) {
    hash = (hash * 31 + code) & 0x7fffffff;
  }
  return ((hash % 1000) / 1000 - 0.5) * 2;
}
