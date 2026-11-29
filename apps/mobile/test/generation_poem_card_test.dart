import 'package:family_tree/features/home/generation_poem_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('generation poem is vertical and read right to left', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: GenerationPoemCard(poem: '一二三四五六七八九十', names: []),
          ),
        ),
      ),
    );

    expect(find.text('字辈诗'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('generation-poem-column-0')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('generation-poem-column-1')),
      findsOneWidget,
    );

    final firstColumn = tester.getTopLeft(
      find.byKey(const ValueKey('generation-poem-column-0')),
    );
    final secondColumn = tester.getTopLeft(
      find.byKey(const ValueKey('generation-poem-column-1')),
    );
    expect(firstColumn.dx, greaterThan(secondColumn.dx));

    final firstCharacter = tester.getTopLeft(find.text('一'));
    final seventhCharacter = tester.getTopLeft(find.text('七'));
    final eighthCharacter = tester.getTopLeft(find.text('八'));
    expect(firstCharacter.dx, seventhCharacter.dx);
    expect(firstCharacter.dy, lessThan(seventhCharacter.dy));
    expect(eighthCharacter.dx, lessThan(firstCharacter.dx));
  });

  testWidgets('hides itself when no generation poem is configured', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: GenerationPoemCard(poem: '', names: []),
        ),
      ),
    );
    expect(find.text('字辈诗'), findsNothing);
  });
}
