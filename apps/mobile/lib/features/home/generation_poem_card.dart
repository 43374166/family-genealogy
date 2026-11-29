import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/soft_card.dart';

/// Displays the family generation poem in the traditional vertical direction:
/// seven characters per column, read top-to-bottom and right-to-left.
class GenerationPoemCard extends StatelessWidget {
  const GenerationPoemCard({
    super.key,
    required this.poem,
    required this.names,
  });

  final String poem;
  final List<String> names;

  static const int charactersPerColumn = 7;

  @override
  Widget build(BuildContext context) {
    final source = poem.trim().isNotEmpty ? poem : names.join();
    final characters = RegExp(
      r'[\u4e00-\u9fffA-Za-z0-9]',
    ).allMatches(source).map((match) => match.group(0)!).take(99).toList();
    if (characters.isEmpty) return const SizedBox.shrink();

    final columns = <List<String>>[];
    for (
      var start = 0;
      start < characters.length;
      start += charactersPerColumn
    ) {
      final end = (start + charactersPerColumn < characters.length)
          ? start + charactersPerColumn
          : characters.length;
      columns.add(characters.sublist(start, end));
    }

    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: SoftCard(
        margin: const EdgeInsets.symmetric(horizontal: 18),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
        color: AppColors.surfaceWarm,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Container(
                  width: 3,
                  height: 15,
                  decoration: BoxDecoration(
                    color: AppColors.cinnabar,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '字辈诗',
                  style: AppTheme.serif(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const Spacer(),
                Text(
                  '右起竖读 · 七字一列',
                  style: TextStyle(
                    fontSize: 9.5,
                    letterSpacing: 0.2,
                    color: AppColors.inkMuted,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            LayoutBuilder(
              builder: (context, constraints) {
                final contentWidth =
                    columns.length * 32.0 + (columns.length - 1) * 8.0;
                final columnWidgets = <Widget>[
                  for (var index = columns.length - 1; index >= 0; index--) ...[
                    if (index < columns.length - 1) const SizedBox(width: 8),
                    _PoemColumn(
                      key: ValueKey('generation-poem-column-$index'),
                      characters: columns[index],
                      firstColumn: index == 0,
                    ),
                  ],
                ];
                final row = Row(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: columnWidgets,
                );
                if (contentWidth <= constraints.maxWidth) {
                  return Align(alignment: Alignment.centerRight, child: row);
                }
                return SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  reverse: true,
                  child: row,
                );
              },
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Container(
                  width: 18,
                  height: 0.6,
                  color: AppColors.cinnabar.withValues(alpha: 0.35),
                ),
                const SizedBox(width: 7),
                Text(
                  '共 ${characters.length} 字 · ${columns.length} 列 · 从右往左读',
                  style: TextStyle(
                    fontSize: 9.5,
                    letterSpacing: 0.2,
                    color: AppColors.inkMuted,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _PoemColumn extends StatelessWidget {
  const _PoemColumn({
    super.key,
    required this.characters,
    required this.firstColumn,
  });

  final List<String> characters;
  final bool firstColumn;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 32,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var index = 0; index < characters.length; index++)
            SizedBox(
              height: 27,
              child: Center(
                child: Text(
                  characters[index],
                  textAlign: TextAlign.center,
                  style: AppTheme.serif(
                    fontSize: 20,
                    fontWeight: FontWeight.w500,
                    height: 1,
                    color: firstColumn && index == 0
                        ? AppColors.cinnabar
                        : AppColors.ink,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
