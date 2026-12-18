import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../services/api_models.dart';
import 'relationship_network_model.dart';
import 'tree_layout.dart';

class RelationshipNetworkView extends StatefulWidget {
  const RelationshipNetworkView({
    super.key,
    required this.tree,
    required this.layout,
    required this.focusGeneration,
    required this.selectedPersonId,
    required this.currentPersonId,
    required this.onSelectPerson,
    required this.onClearSelection,
    required this.onFitAll,
  });

  final ApiTree tree;
  final TreeLayout layout;
  final int? focusGeneration;
  final String? selectedPersonId;
  final String? currentPersonId;
  final ValueChanged<ApiPerson> onSelectPerson;
  final VoidCallback onClearSelection;
  final VoidCallback onFitAll;

  @override
  State<RelationshipNetworkView> createState() =>
      RelationshipNetworkViewState();
}

class RelationshipNetworkViewState extends State<RelationshipNetworkView>
    with SingleTickerProviderStateMixin {
  static const Color _paper = Color(0xFFF7F7F2);

  final TransformationController _transformation = TransformationController();
  final GlobalKey _worldKey = GlobalKey();
  late final AnimationController _animationController;
  Animation<Matrix4>? _animation;

  RelationshipNetworkModel? _model;
  Size _viewport = Size.zero;
  double _scale = 1;
  int _repaintVersion = 0;
  bool _initialScheduled = false;
  bool _didInitialView = false;

  @override
  void initState() {
    super.initState();
    _animationController =
        AnimationController(
          vsync: this,
          duration: const Duration(milliseconds: 260),
        )..addListener(() {
          final animation = _animation;
          if (animation != null) {
            _transformation.value = animation.value;
            _scale = animation.value.getMaxScaleOnAxis();
          }
        });
    _rebuildModel();
  }

  @override
  void didUpdateWidget(covariant RelationshipNetworkView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.tree != widget.tree || oldWidget.layout != widget.layout) {
      _rebuildModel();
      _didInitialView = false;
      _scheduleInitialView();
      return;
    }
    if (oldWidget.focusGeneration != widget.focusGeneration) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _fitActive(animate: true);
      });
    }
  }

  void _rebuildModel() {
    _model = RelationshipNetworkModel.build(widget.tree, widget.layout);
  }

  @override
  void dispose() {
    _animationController.dispose();
    _transformation.dispose();
    super.dispose();
  }

  Set<String> _activeNodeIds() {
    final model = _model;
    if (model == null) return const {};
    if (widget.focusGeneration == null) {
      return model.nodes.map((node) => node.id).toSet();
    }
    return model.nodes
        .where((node) => node.person.generationNo == widget.focusGeneration)
        .map((node) => node.id)
        .toSet();
  }

  void _maybeScheduleInitialView(Size size) {
    if (_viewport != size) {
      _viewport = size;
      if (_didInitialView) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _fitActive(animate: false);
        });
      }
    }
    if (_didInitialView || _initialScheduled || size.isEmpty) return;
    _initialScheduled = true;
    _scheduleInitialView();
  }

  void _scheduleInitialView() {
    if (_initialScheduled && _didInitialView) return;
    _initialScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _initialScheduled = false;
      if (!mounted || _viewport.isEmpty || _didInitialView) return;
      _didInitialView = true;
      final model = _model;
      if (model == null || model.nodes.isEmpty) return;
      final focusId = widget.currentPersonId ?? widget.selectedPersonId;
      if (_viewport.width < 620 && focusId != null) {
        _centerNode(focusId, scale: 0.88, animate: false);
      } else {
        _fitActive(animate: false);
      }
    });
  }

  void _fitActive({bool animate = true}) {
    final model = _model;
    if (model == null || model.nodes.isEmpty || _viewport.isEmpty) return;
    final active = _activeNodeIds();
    _fitBounds(active.isEmpty ? null : active, animate: animate);
  }

  void _fitBounds(Set<String>? nodeIds, {bool animate = true}) {
    final model = _model;
    if (model == null || _viewport.isEmpty) return;
    final bounds = model.boundsFor(nodeIds);
    final topInset = 58.0;
    final bottomInset = widget.selectedPersonId == null ? 28.0 : 148.0;
    final usableWidth = math.max(90.0, _viewport.width - 28);
    final usableHeight = math.max(
      120.0,
      _viewport.height - topInset - bottomInset,
    );
    final scale = math
        .min(
          usableWidth / math.max(1, bounds.width),
          usableHeight / math.max(1, bounds.height),
        )
        .clamp(0.28, 1.18)
        .toDouble();
    final target = Matrix4.identity()
      ..translateByDouble(
        _viewport.width / 2 - bounds.centerX * scale,
        topInset + usableHeight / 2 - bounds.centerY * scale,
        0,
        1,
      )
      ..scaleByDouble(scale, scale, scale, 1);
    _applyMatrix(target, animate: animate);
  }

  void _centerNode(String personId, {double? scale, bool animate = true}) {
    final model = _model;
    if (model == null || _viewport.isEmpty) return;
    final node = model.nodeById(personId);
    if (node == null) return;
    final currentScale = _transformation.value.getMaxScaleOnAxis();
    final nextScale = (scale ?? math.max(currentScale, 0.96))
        .clamp(0.28, 2.8)
        .toDouble();
    final target = Matrix4.identity()
      ..translateByDouble(
        _viewport.width / 2 - node.x * nextScale,
        _viewport.height * 0.40 - node.y * nextScale,
        0,
        1,
      )
      ..scaleByDouble(nextScale, nextScale, nextScale, 1);
    _applyMatrix(target, animate: animate);
  }

  void fitAll({bool animate = true}) {
    widget.onFitAll();
    _fitBounds(null, animate: animate);
  }

  void fitActive({bool animate = true}) {
    _fitActive(animate: animate);
  }

  void centerOnPerson(String personId, {bool animate = true}) {
    _centerNode(personId, animate: animate);
  }

  void zoomBy(double factor) {
    if (_viewport.isEmpty) return;
    final current = _transformation.value.getMaxScaleOnAxis();
    final targetScale = (current * factor).clamp(0.28, 2.8).toDouble();
    if ((targetScale - current).abs() < 0.001) return;
    final focal = Offset(_viewport.width / 2, _viewport.height * 0.44);
    final scene = _transformation.toScene(focal);
    final target = Matrix4.identity()
      ..translateByDouble(
        focal.dx - scene.dx * targetScale,
        focal.dy - scene.dy * targetScale,
        0,
        1,
      )
      ..scaleByDouble(targetScale, targetScale, targetScale, 1);
    _applyMatrix(target, animate: true);
  }

  void resetLayout() {
    final model = _model;
    if (model == null) return;
    setState(() {
      model.resetLayout();
      _repaintVersion++;
    });
    _fitActive(animate: true);
  }

  void _applyMatrix(Matrix4 target, {required bool animate}) {
    if (!animate) {
      _animationController.stop();
      _transformation.value = target;
      setState(() {
        _scale = target.getMaxScaleOnAxis();
        _repaintVersion++;
      });
      return;
    }
    _animation = Matrix4Tween(begin: _transformation.value.clone(), end: target)
        .animate(
          CurvedAnimation(
            parent: _animationController,
            curve: Curves.easeOutCubic,
          ),
        );
    _animationController.forward(from: 0);
  }

  Future<Uint8List?> capturePng() async {
    final boundary =
        _worldKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
    if (boundary == null) return null;
    await WidgetsBinding.instance.endOfFrame;
    final image = await boundary.toImage(pixelRatio: 2);
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    final width = image.width;
    final height = image.height;
    image.dispose();
    if (data == null) return null;
    debugPrint('relationship network exported $width x $height');
    return data.buffer.asUint8List();
  }

  @override
  Widget build(BuildContext context) {
    final model = _model;
    if (model == null) return const SizedBox.shrink();
    final activeIds = _activeNodeIds();
    final connectedIds = model.connectedNodeIds(widget.selectedPersonId);

    return ColoredBox(
      color: _paper,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final size = Size(constraints.maxWidth, constraints.maxHeight);
          _maybeScheduleInitialView(size);
          return Stack(
            children: [
              const Positioned.fill(
                child: CustomPaint(painter: _NetworkBackdropPainter()),
              ),
              Positioned.fill(
                child: InteractiveViewer(
                  transformationController: _transformation,
                  constrained: false,
                  boundaryMargin: const EdgeInsets.all(520),
                  minScale: 0.28,
                  maxScale: 2.8,
                  clipBehavior: Clip.none,
                  alignment: Alignment.topLeft,
                  onInteractionStart: (_) => _animationController.stop(),
                  onInteractionUpdate: (details) {
                    final next = _transformation.value
                        .getMaxScaleOnAxis()
                        .clamp(0.28, 2.8)
                        .toDouble();
                    if ((next - _scale).abs() > 0.015 || details.scale != 1) {
                      setState(() {
                        _scale = next;
                        _repaintVersion++;
                      });
                    }
                  },
                  onInteractionEnd: (_) {
                    final next = _transformation.value
                        .getMaxScaleOnAxis()
                        .clamp(0.28, 2.8)
                        .toDouble();
                    setState(() {
                      _scale = next;
                      _repaintVersion++;
                    });
                  },
                  child: RepaintBoundary(
                    key: _worldKey,
                    child: SizedBox(
                      width: model.width,
                      height: model.height,
                      child: Stack(
                        clipBehavior: Clip.none,
                        children: [
                          const Positioned.fill(
                            child: ColoredBox(color: _paper),
                          ),
                          const Positioned.fill(
                            child: CustomPaint(
                              painter: _NetworkWorldBackdropPainter(),
                            ),
                          ),
                          Positioned.fill(
                            child: GestureDetector(
                              behavior: HitTestBehavior.opaque,
                              onTap: widget.onClearSelection,
                            ),
                          ),
                          Positioned.fill(
                            child: CustomPaint(
                              painter: _NetworkEdgesPainter(
                                model: model,
                                activeIds: activeIds,
                                selectedId: widget.selectedPersonId,
                                connectedIds: connectedIds,
                                scale: _scale,
                                version: _repaintVersion,
                              ),
                            ),
                          ),
                          for (final node in model.nodes)
                            _buildNode(
                              node,
                              active: activeIds.contains(node.id),
                              connected: connectedIds.contains(node.id),
                              selected: widget.selectedPersonId == node.id,
                              current: widget.currentPersonId == node.id,
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              Positioned(
                top: 10,
                left: 10,
                right: 10,
                child: _NetworkPanel(
                  nodeCount: model.nodes.length,
                  edgeCount: model.edges.length,
                  onFitAll: () {
                    widget.onFitAll();
                    _fitBounds(null, animate: true);
                  },
                  onReset: resetLayout,
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildNode(
    NetworkPersonNode node, {
    required bool active,
    required bool connected,
    required bool selected,
    required bool current,
  }) {
    final dimmedBySelection =
        widget.selectedPersonId != null && !connected && !selected;
    final opacity = !active
        ? 0.16
        : dimmedBySelection
        ? 0.24
        : node.person.lifeStatus == 'deceased'
        ? 0.68
        : 1.0;
    return Positioned(
      left: node.x - 48,
      top: node.y - 29,
      width: 96,
      height: 86,
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 180),
        opacity: opacity,
        child: _NetworkNode(
          node: node,
          selected: selected,
          current: current,
          onTap: () {
            HapticFeedback.selectionClick();
            widget.onSelectPerson(node.person);
          },
          onDragStart: () {
            node.dragging = true;
            setState(() => _repaintVersion++);
          },
          onDragUpdate: (delta) {
            final scale = _transformation.value.getMaxScaleOnAxis().clamp(
              0.28,
              2.8,
            );
            final model = _model!;
            model.moveNode(
              node.id,
              node.x + delta.dx / scale,
              node.y + delta.dy / scale,
            );
            setState(() => _repaintVersion++);
          },
          onDragEnd: () {
            node.dragging = false;
            setState(() => _repaintVersion++);
          },
        ),
      ),
    );
  }
}

class _NetworkNode extends StatelessWidget {
  const _NetworkNode({
    required this.node,
    required this.selected,
    required this.current,
    required this.onTap,
    required this.onDragStart,
    required this.onDragUpdate,
    required this.onDragEnd,
  });

  final NetworkPersonNode node;
  final bool selected;
  final bool current;
  final VoidCallback onTap;
  final VoidCallback onDragStart;
  final ValueChanged<Offset> onDragUpdate;
  final VoidCallback onDragEnd;

  static const _maleRing = Color(0xFF5C84A5);
  static const _femaleRing = Color(0xFFB97C87);
  static const _otherRing = Color(0xFF918778);
  static const _selectedGold = Color(0xFFD1A75E);

  @override
  Widget build(BuildContext context) {
    final person = node.person;
    final ring = person.lifeStatus == 'deceased'
        ? AppColors.inkMuted
        : person.gender == 'male'
        ? _maleRing
        : person.gender == 'female'
        ? _femaleRing
        : _otherRing;
    final source = person.givenName.isEmpty
        ? person.fullName
        : person.givenName;
    final glyph = source.characters.take(2).toString();
    return Semantics(
      button: true,
      selected: selected,
      label: '${person.fullName}，${person.generationLabel}',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        onPanStart: (_) => onDragStart(),
        onPanUpdate: (details) => onDragUpdate(details.delta),
        onPanEnd: (_) => onDragEnd(),
        onPanCancel: onDragEnd,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  width: 46,
                  height: 46,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: const Color(0xFFFBF8F0),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: selected ? _selectedGold : ring,
                      width: selected ? 3.2 : 2.2,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: selected
                            ? _selectedGold.withValues(alpha: 0.34)
                            : const Color(0xFF1F342D).withValues(alpha: 0.18),
                        blurRadius: selected ? 15 : 8,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Text(
                    glyph,
                    maxLines: 1,
                    style: const TextStyle(
                      fontFamily: AppTheme.serifFamily,
                      fontSize: 14,
                      height: 1,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF27342F),
                    ),
                  ),
                ),
                if (current)
                  Positioned(
                    right: -5,
                    top: -4,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 5,
                        vertical: 1.5,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: Colors.white, width: 1.2),
                      ),
                      child: const Text(
                        '我',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 8,
                          height: 1.1,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              person.fullName,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 11.5,
                height: 1.15,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                color: const Color(0xFF26332F),
                shadows: const [
                  Shadow(color: Color(0xDDF7F7F2), blurRadius: 3),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _NetworkPanel extends StatelessWidget {
  const _NetworkPanel({
    required this.nodeCount,
    required this.edgeCount,
    required this.onFitAll,
    required this.onReset,
  });

  final int nodeCount;
  final int edgeCount;
  final VoidCallback onFitAll;
  final VoidCallback onReset;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: const Color(0xE8FBFBF8),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE3E8E4)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x1020332F),
            blurRadius: 12,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Wrap(
        spacing: 8,
        runSpacing: 4,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(
            '$nodeCount 位成员 · $edgeCount 条关系',
            style: const TextStyle(
              fontSize: 9.5,
              fontWeight: FontWeight.w600,
              color: AppColors.inkSoft,
            ),
          ),
          _PanelButton(label: '查看全谱', onTap: onFitAll),
          _PanelButton(label: '重置布局', onTap: onReset),
          const Text(
            '拖动节点 · 双指缩放',
            style: TextStyle(fontSize: 8.5, color: AppColors.inkMuted),
          ),
        ],
      ),
    );
  }
}

class _PanelButton extends StatelessWidget {
  const _PanelButton({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(6),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        child: Text(
          label,
          style: const TextStyle(
            fontSize: 9.5,
            fontWeight: FontWeight.w600,
            color: Color(0xFF2F665B),
          ),
        ),
      ),
    );
  }
}

class _NetworkEdgesPainter extends CustomPainter {
  _NetworkEdgesPainter({
    required this.model,
    required this.activeIds,
    required this.selectedId,
    required this.connectedIds,
    required this.scale,
    required this.version,
  });

  final RelationshipNetworkModel model;
  final Set<String> activeIds;
  final String? selectedId;
  final Set<String> connectedIds;
  final double scale;
  final int version;

  @override
  void paint(Canvas canvas, Size size) {
    for (final edge in model.edges) {
      final source = model.nodeById(edge.sourceId);
      final target = model.nodeById(edge.targetId);
      if (source == null || target == null) continue;
      final highlighted =
          selectedId != null &&
          (edge.sourceId == selectedId || edge.targetId == selectedId);
      final edgeActive =
          activeIds.contains(edge.sourceId) &&
          activeIds.contains(edge.targetId);
      final alpha = selectedId != null && !highlighted
          ? 0.12
          : edgeActive
          ? 1.0
          : 0.14;
      final baseColor = Color(edge.colorValue);
      final color = baseColor.withValues(
        alpha: alpha * (edge.inactive ? 0.62 : 1),
      );

      final dx = target.x - source.x;
      final dy = target.y - source.y;
      final distance = math.max(1.0, math.sqrt(dx * dx + dy * dy));
      final nx = dx / distance;
      final ny = dy / distance;
      final start = Offset(
        source.x + nx * (source.radius + 3),
        source.y + ny * (source.radius + 3),
      );
      final end = Offset(
        target.x - nx * (target.radius + 3),
        target.y - ny * (target.radius + 3),
      );

      if (highlighted) {
        final glow = Paint()
          ..color = baseColor.withValues(alpha: 0.18)
          ..strokeWidth = edge.width + 6
          ..strokeCap = StrokeCap.round
          ..style = PaintingStyle.stroke;
        canvas.drawLine(start, end, glow);
      }

      final paint = Paint()
        ..color = color
        ..strokeWidth = highlighted ? edge.width + 0.8 : edge.width
        ..strokeCap = StrokeCap.round
        ..style = PaintingStyle.stroke;
      if (edge.dashed) {
        _drawDashedLine(canvas, start, end, paint, dash: 6, gap: 5);
      } else {
        canvas.drawLine(start, end, paint);
      }

      if (edge.directed) {
        final angle = math.atan2(ny, nx);
        const arrowSize = 7.5;
        const spread = 0.36;
        final tip = Offset(
          target.x - nx * (target.radius + 1),
          target.y - ny * (target.radius + 1),
        );
        final arrow = Path()
          ..moveTo(tip.dx, tip.dy)
          ..lineTo(
            tip.dx - math.cos(angle - spread) * arrowSize,
            tip.dy - math.sin(angle - spread) * arrowSize,
          )
          ..lineTo(
            tip.dx - math.cos(angle + spread) * arrowSize,
            tip.dy - math.sin(angle + spread) * arrowSize,
          )
          ..close();
        canvas.drawPath(arrow, Paint()..color = color);
      }

      final screenDistance = distance * scale;
      if (highlighted || (screenDistance > 54 && scale > 0.56)) {
        _drawEdgeLabel(
          canvas,
          edge.label,
          Offset((source.x + target.x) / 2, (source.y + target.y) / 2),
          baseColor.withValues(alpha: alpha.clamp(0.3, 1.0)),
        );
      }
    }
  }

  void _drawEdgeLabel(Canvas canvas, String label, Offset center, Color color) {
    final painter = TextPainter(
      text: TextSpan(
        text: label,
        style: TextStyle(
          color: color,
          fontSize: 10.5,
          fontWeight: FontWeight.w600,
        ),
      ),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    final rect = Rect.fromCenter(
      center: center,
      width: painter.width + 12,
      height: 18,
    );
    final background = RRect.fromRectAndRadius(rect, const Radius.circular(6));
    canvas.drawRRect(background, Paint()..color = const Color(0xF2FAF8F1));
    canvas.drawRRect(
      background,
      Paint()
        ..color = color.withValues(alpha: 0.32)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.9,
    );
    painter.paint(
      canvas,
      Offset(center.dx - painter.width / 2, center.dy - painter.height / 2),
    );
  }

  void _drawDashedLine(
    Canvas canvas,
    Offset start,
    Offset end,
    Paint paint, {
    required double dash,
    required double gap,
  }) {
    final delta = end - start;
    final distance = delta.distance;
    if (distance <= 0) return;
    final direction = delta / distance;
    var cursor = 0.0;
    while (cursor < distance) {
      final next = math.min(distance, cursor + dash);
      canvas.drawLine(
        start + direction * cursor,
        start + direction * next,
        paint,
      );
      cursor += dash + gap;
    }
  }

  @override
  bool shouldRepaint(_NetworkEdgesPainter oldDelegate) {
    return oldDelegate.version != version ||
        oldDelegate.scale != scale ||
        oldDelegate.selectedId != selectedId ||
        oldDelegate.activeIds != activeIds ||
        oldDelegate.model != model;
  }
}

class _NetworkBackdropPainter extends CustomPainter {
  const _NetworkBackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    const gap = 24.0;
    final paint = Paint()..color = const Color(0x25314C4C);
    for (var x = gap / 2; x < size.width; x += gap) {
      for (var y = gap / 2; y < size.height; y += gap) {
        canvas.drawCircle(Offset(x, y), 0.8, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _NetworkWorldBackdropPainter extends CustomPainter {
  const _NetworkWorldBackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    const gap = 26.0;
    final paint = Paint()..color = const Color(0x20314C4C);
    for (var x = gap / 2; x < size.width; x += gap) {
      for (var y = gap / 2; y < size.height; y += gap) {
        canvas.drawCircle(Offset(x, y), 0.8, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
