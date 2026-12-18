import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_page_header.dart';
import 'book_models.dart';

class BookPreviewPage extends StatefulWidget {
  const BookPreviewPage({
    super.key,
    required this.project,
    required this.familyName,
  });

  final BookProject project;
  final String familyName;

  @override
  State<BookPreviewPage> createState() => _BookPreviewPageState();
}

class _BookPreviewPageState extends State<BookPreviewPage> {
  final PageController _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final pages = buildBookPages(widget.project);
    return Scaffold(
      backgroundColor: const Color(0xFFF0EEE8),
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            AppPageHeader(
              title: '谱书预览',
              subtitle:
                  '${widget.project.title} · ${_index + 1}/${pages.length} 页',
            ),
            Expanded(
              child: PageView.builder(
                controller: _controller,
                itemCount: pages.length,
                onPageChanged: (index) => setState(() => _index = index),
                itemBuilder: (context, index) => Padding(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                  child: Center(
                    child: AspectRatio(
                      aspectRatio: 148 / 210,
                      child: _BookPageCard(
                        project: widget.project,
                        familyName: widget.familyName,
                        page: pages[index],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Container(
              padding: EdgeInsets.fromLTRB(
                22,
                10,
                22,
                MediaQuery.paddingOf(context).bottom + 12,
              ),
              decoration: const BoxDecoration(
                color: Color(0xFFF8F6F0),
                border: Border(top: BorderSide(color: Color(0xFFE1DCCC))),
              ),
              child: Row(
                children: [
                  IconButton(
                    onPressed: _index == 0 ? null : _previous,
                    icon: const Icon(Icons.chevron_left_rounded),
                  ),
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _pageLabel(pages[_index]),
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: AppColors.inkSoft,
                          ),
                        ),
                        const SizedBox(height: 6),
                        LinearProgressIndicator(
                          value: (_index + 1) / pages.length,
                          minHeight: 3,
                          borderRadius: BorderRadius.circular(99),
                          backgroundColor: const Color(0xFFE4DFD2),
                          color: AppColors.cinnabar,
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: _index == pages.length - 1 ? null : _next,
                    icon: const Icon(Icons.chevron_right_rounded),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _previous() {
    _controller.previousPage(
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
    );
  }

  void _next() {
    _controller.nextPage(
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
    );
  }

  String _pageLabel(BookPageData page) {
    return switch (page.kind) {
      BookPageKind.cover => '封面',
      BookPageKind.title => '扉页',
      BookPageKind.writing => '${page.sectionTitle} · 正文',
      BookPageKind.blank => '衬页',
    };
  }
}

class _BookPageCard extends StatelessWidget {
  const _BookPageCard({
    required this.project,
    required this.familyName,
    required this.page,
  });

  final BookProject project;
  final String familyName;
  final BookPageData page;

  @override
  Widget build(BuildContext context) {
    if (page.kind == BookPageKind.cover) return _cover();
    return Container(
      padding: const EdgeInsets.fromLTRB(24, 22, 24, 20),
      decoration: BoxDecoration(
        color: const Color(0xFFFCFAF4),
        borderRadius: BorderRadius.circular(5),
        border: Border.all(color: const Color(0xFFDED6C4)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x28342C20),
            blurRadius: 18,
            offset: Offset(0, 9),
          ),
        ],
      ),
      child: switch (page.kind) {
        BookPageKind.title => _titlePage(),
        BookPageKind.writing => _writingPage(),
        BookPageKind.blank => Center(
          child: Text(
            '— ${page.pageNo ?? ''} —',
            style: const TextStyle(
              fontFamily: AppTheme.serifFamily,
              fontSize: 10,
              color: Color(0xFFB3A895),
            ),
          ),
        ),
        BookPageKind.cover => const SizedBox.shrink(),
      },
    );
  }

  Widget _cover() {
    final family = familyName.trim().isEmpty
        ? '家'
        : familyName.trim().characters.first;
    return Container(
      padding: const EdgeInsets.fromLTRB(28, 30, 28, 26),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFF3ECDB), Color(0xFFE4D8BE)],
        ),
        borderRadius: BorderRadius.circular(5),
        border: Border.all(color: const Color(0xFFD3C4A5)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x38342C20),
            blurRadius: 20,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Align(
            alignment: Alignment.topRight,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
              decoration: BoxDecoration(
                color: AppColors.cinnabar,
                borderRadius: BorderRadius.circular(2),
              ),
              child: Text(
                '$family氏谱书',
                style: const TextStyle(
                  fontFamily: AppTheme.serifFamily,
                  fontSize: 10,
                  color: Colors.white,
                ),
              ),
            ),
          ),
          const Spacer(),
          Text(
            project.title,
            textAlign: TextAlign.center,
            style: AppTheme.serif(
              fontSize: 31,
              height: 1.35,
              color: const Color(0xFF3B342A),
            ),
          ),
          const SizedBox(height: 12),
          if (project.subtitle.trim().isNotEmpty)
            Text(
              project.subtitle,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12, color: Color(0xFF776D5C)),
            ),
          const Spacer(),
          Text(
            [
              project.hallName.trim(),
              project.compiler.trim(),
            ].where((item) => item.isNotEmpty).join(' · '),
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 10, color: Color(0xFF8B7B63)),
          ),
        ],
      ),
    );
  }

  Widget _titlePage() {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(
          project.title,
          textAlign: TextAlign.center,
          style: AppTheme.serif(fontSize: 25, color: const Color(0xFF3B342A)),
        ),
        const SizedBox(height: 14),
        Container(width: 38, height: 2, color: AppColors.cinnabar),
        const SizedBox(height: 14),
        if (project.subtitle.trim().isNotEmpty)
          Text(
            project.subtitle,
            style: const TextStyle(fontSize: 11, color: Color(0xFF776D5C)),
          ),
        const SizedBox(height: 28),
        for (final line in [
          project.hallName,
          project.compiler,
          familyName.trim().isEmpty ? '' : '$familyName 家族',
        ].where((line) => line.trim().isNotEmpty))
          Padding(
            padding: const EdgeInsets.only(bottom: 7),
            child: Text(
              line,
              style: const TextStyle(fontSize: 10.5, color: Color(0xFF766C5C)),
            ),
          ),
      ],
    );
  }

  Widget _writingPage() {
    final rightToLeft = project.writingDirection == 'rtl';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                project.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 8.5, color: Color(0xFF918574)),
              ),
            ),
            Text(
              '第 ${page.pageNo} 页',
              style: const TextStyle(fontSize: 8.5, color: Color(0xFF918574)),
            ),
          ],
        ),
        const SizedBox(height: 7),
        const Divider(height: 1, color: Color(0xFFD9CCB2)),
        const SizedBox(height: 14),
        Text(
          page.sectionTitle,
          textAlign: rightToLeft ? TextAlign.right : TextAlign.left,
          style: AppTheme.serif(fontSize: 18, color: const Color(0xFF3B342A)),
        ),
        const SizedBox(height: 13),
        Expanded(
          child: SingleChildScrollView(
            child: SizedBox(
              width: double.infinity,
              child: Text(
                page.body,
                textAlign: rightToLeft ? TextAlign.right : TextAlign.left,
                textDirection: rightToLeft
                    ? TextDirection.rtl
                    : TextDirection.ltr,
                style: const TextStyle(
                  fontFamily: AppTheme.serifFamily,
                  fontSize: 11.2,
                  height: 1.9,
                  color: Color(0xFF3F3B34),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
