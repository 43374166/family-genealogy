import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_page_header.dart';
import '../../core/widgets/soft_card.dart';
import '../../services/app_session.dart';
import '../billing/billing_page.dart';
import 'book_models.dart';
import 'book_pdf.dart';
import 'book_preview_page.dart';
import 'book_store.dart';

class BooksPage extends StatefulWidget {
  const BooksPage({super.key});

  @override
  State<BooksPage> createState() => _BooksPageState();
}

class _BooksPageState extends State<BooksPage> {
  static const BookStore _store = BookStore();

  final TextEditingController _sectionTitle = TextEditingController();
  final TextEditingController _sectionBody = TextEditingController();
  Timer? _saveTimer;
  String _familyId = '';
  List<BookProject> _books = const [];
  String? _selectedBookId;
  String? _activeSectionId;
  bool _loading = true;
  bool _saving = false;
  bool _sharing = false;
  DateTime? _savedAt;

  BookProject? get _book {
    for (final book in _books) {
      if (book.id == _selectedBookId) return book;
    }
    return _books.isEmpty ? null : _books.first;
  }

  BookSection? get _section {
    final book = _book;
    if (book == null) return null;
    for (final section in book.sections) {
      if (section.id == _activeSectionId) return section;
    }
    return book.sections.isEmpty ? null : book.sections.first;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final familyId = SessionScope.of(context).family?.id ?? '';
    if (familyId == _familyId) return;
    _familyId = familyId;
    _loadBooks();
  }

  @override
  void dispose() {
    _saveTimer?.cancel();
    if (_books.isNotEmpty && _familyId.isNotEmpty) {
      _store.save(_familyId, _books);
    }
    _sectionTitle.dispose();
    _sectionBody.dispose();
    super.dispose();
  }

  Future<void> _loadBooks() async {
    setState(() => _loading = true);
    final books = await _store.load(_familyId);
    if (!mounted) return;
    setState(() {
      _books = books;
      _selectedBookId = books.isEmpty ? null : books.first.id;
      _activeSectionId = books.isEmpty || books.first.sections.isEmpty
          ? null
          : books.first.sections.first.id;
      _loading = false;
    });
    _syncEditors();
  }

  void _syncEditors() {
    final section = _section;
    final title = section?.title ?? '';
    final body = section?.body ?? '';
    _sectionTitle.value = TextEditingValue(
      text: title,
      selection: TextSelection.collapsed(offset: title.length),
    );
    _sectionBody.value = TextEditingValue(
      text: body,
      selection: TextSelection.collapsed(offset: body.length),
    );
  }

  void _selectBook(BookProject book) {
    _flushSave();
    setState(() {
      _selectedBookId = book.id;
      _activeSectionId = book.sections.isEmpty ? null : book.sections.first.id;
    });
    _syncEditors();
  }

  void _selectSection(BookSection section) {
    _flushSave();
    setState(() => _activeSectionId = section.id);
    _syncEditors();
  }

  void _scheduleSave() {
    _saveTimer?.cancel();
    setState(() => _saving = true);
    _saveTimer = Timer(const Duration(milliseconds: 420), _saveNow);
  }

  Future<void> _flushSave() async {
    if (_saveTimer?.isActive == true) {
      _saveTimer?.cancel();
      await _saveNow();
    }
  }

  Future<void> _saveNow() async {
    if (_familyId.isEmpty) return;
    final ok = await _store.save(_familyId, List<BookProject>.of(_books));
    if (!mounted) return;
    setState(() {
      _saving = false;
      _savedAt = ok ? DateTime.now() : _savedAt;
    });
    if (!ok) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('谱书保存失败，请检查本机存储空间')));
    }
  }

  Future<void> _createBook() async {
    final session = SessionScope.of(context);
    final draft = await _showBookDialog(
      initial: BookProject.create(
        familyId: _familyId,
        familyName: session.family?.name ?? '家族',
        surname: session.family?.surname ?? '',
      ),
      title: '新建谱书',
    );
    if (draft == null || !mounted) return;
    final book = draft.copyWith(updatedAt: DateTime.now().toUtc());
    setState(() {
      _books = [book, ..._books];
      _selectedBookId = book.id;
      _activeSectionId = book.sections.firstOrNull?.id;
    });
    _syncEditors();
    await _saveNow();
  }

  Future<void> _editBookInfo() async {
    final current = _book;
    if (current == null) return;
    final draft = await _showBookDialog(initial: current, title: '编辑谱书信息');
    if (draft == null || !mounted) return;
    _replaceBook(current.id, draft.copyWith(updatedAt: DateTime.now().toUtc()));
    _scheduleSave();
  }

  Future<BookProject?> _showBookDialog({
    required BookProject initial,
    required String title,
  }) async {
    final titleController = TextEditingController(text: initial.title);
    final subtitleController = TextEditingController(text: initial.subtitle);
    final hallController = TextEditingController(text: initial.hallName);
    final compilerController = TextEditingController(text: initial.compiler);
    final result = await showDialog<BookProject>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title, style: AppTheme.serif(fontSize: 20)),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _DialogField(
                controller: titleController,
                label: '谱书名称',
                hint: '例如：清河张氏谱书',
              ),
              const SizedBox(height: 11),
              _DialogField(
                controller: subtitleController,
                label: '副标题',
                hint: '家族记忆与家风',
              ),
              const SizedBox(height: 11),
              _DialogField(
                controller: hallController,
                label: '堂号',
                hint: '例如：百忍堂',
              ),
              const SizedBox(height: 11),
              _DialogField(
                controller: compilerController,
                label: '编纂署名',
                hint: '例如：张氏修谱委员会',
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('取消'),
          ),
          FilledButton(
            onPressed: () {
              if (titleController.text.trim().isEmpty) return;
              Navigator.pop(
                context,
                initial.copyWith(
                  title: titleController.text.trim(),
                  subtitle: subtitleController.text.trim(),
                  hallName: hallController.text.trim(),
                  compiler: compilerController.text.trim(),
                ),
              );
            },
            child: const Text('保存'),
          ),
        ],
      ),
    );
    titleController.dispose();
    subtitleController.dispose();
    hallController.dispose();
    compilerController.dispose();
    return result;
  }

  void _replaceBook(String id, BookProject next) {
    setState(() {
      _books = [
        for (final book in _books)
          if (book.id == id) next else book,
      ];
    });
  }

  void _patchCurrentBook(BookProject Function(BookProject current) update) {
    final current = _book;
    if (current == null) return;
    _replaceBook(
      current.id,
      update(current).copyWith(updatedAt: DateTime.now().toUtc()),
    );
  }

  void _addSection() {
    final current = _book;
    if (current == null) return;
    final section = BookSection(
      id: 'section-${DateTime.now().microsecondsSinceEpoch}',
      title: '新章节',
      body: '',
    );
    _patchCurrentBook(
      (book) => book.copyWith(sections: [...book.sections, section]),
    );
    setState(() => _activeSectionId = section.id);
    _syncEditors();
    _scheduleSave();
  }

  Future<void> _removeSection() async {
    final book = _book;
    final section = _section;
    if (book == null || section == null || book.sections.length <= 1) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('删除章节'),
        content: Text(
          '确定删除「${section.title.trim().isEmpty ? '未命名章节' : section.title}」吗？',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('取消'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('删除'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    final nextSections = book.sections
        .where((item) => item.id != section.id)
        .toList();
    _patchCurrentBook((book) => book.copyWith(sections: nextSections));
    setState(() => _activeSectionId = nextSections.first.id);
    _syncEditors();
    _scheduleSave();
  }

  Future<void> _deleteBook() async {
    final book = _book;
    if (book == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('删除谱书'),
        content: Text('确定删除《${book.title}》吗？章节内容将一并删除。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('取消'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.cinnabar),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('删除'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    final remaining = _books.where((item) => item.id != book.id).toList();
    setState(() {
      _books = remaining;
      _selectedBookId = remaining.firstOrNull?.id;
      _activeSectionId = remaining.firstOrNull?.sections.firstOrNull?.id;
    });
    _syncEditors();
    await _saveNow();
  }

  void _updateSectionTitle(String value) {
    final current = _section;
    if (current == null) return;
    _patchCurrentBook(
      (book) => book.copyWith(
        sections: [
          for (final section in book.sections)
            if (section.id == current.id)
              section.copyWith(title: value)
            else
              section,
        ],
      ),
    );
    _scheduleSave();
  }

  void _updateSectionBody(String value) {
    final current = _section;
    if (current == null) return;
    _patchCurrentBook(
      (book) => book.copyWith(
        sections: [
          for (final section in book.sections)
            if (section.id == current.id)
              section.copyWith(body: value)
            else
              section,
        ],
      ),
    );
    _scheduleSave();
  }

  void _setDirection(String direction) {
    _patchCurrentBook((book) => book.copyWith(writingDirection: direction));
    _scheduleSave();
  }

  Future<void> _openPreview() async {
    final book = _book;
    if (book == null) return;
    await _flushSave();
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => BookPreviewPage(
          project: book,
          familyName: SessionScope.of(context).family?.name ?? '',
        ),
      ),
    );
  }

  Future<void> _sharePdf() async {
    final book = _book;
    if (book == null || _sharing) return;
    await _flushSave();
    if (!mounted) return;
    setState(() => _sharing = true);
    try {
      await BookPdfExporter.share(
        book,
        familyName: SessionScope.of(context).family?.name ?? '',
      );
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('谱书 PDF 生成失败：$error')));
      }
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  Future<void> _openMembership() async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => const BillingPage()));
    if (mounted) setState(() {});
  }

  Future<void> _openPcBooks() async {
    final uri = Uri.parse('https://family.fishdream.xyz/books');
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('无法打开浏览器，请访问 family.fishdream.xyz/books')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final allowed = session.hasFeature('bookDesign');
    final book = _book;
    final section = _section;
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            AppPageHeader(
              title: '谱书书写',
              subtitle: allowed
                  ? (_books.isEmpty
                        ? '新建一部属于家族的谱书'
                        : '${_books.length} 部谱书 · 自动保存到本机')
                  : '家谱会员专享',
              actions: [
                if (allowed)
                  HeaderIconButton(icon: Icons.add_rounded, onTap: _createBook),
              ],
            ),
            if (allowed)
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 2, 18, 0),
                child: Align(
                  alignment: Alignment.centerRight,
                  child: _PcWritingHint(onTap: _openPcBooks),
                ),
              ),
            Expanded(
              child: !allowed
                  ? _BooksMembershipGate(onOpenMembership: _openMembership)
                  : _loading
                  ? const Center(
                      child: CircularProgressIndicator(strokeWidth: 2.5),
                    )
                  : _books.isEmpty
                  ? _EmptyBooks(onCreate: _createBook)
                  : ListView(
                      padding: EdgeInsets.fromLTRB(
                        18,
                        8,
                        18,
                        MediaQuery.paddingOf(context).bottom + 30,
                      ),
                      children: [
                        _BookShelf(
                          books: _books,
                          selectedId: book?.id,
                          surname: session.family?.surname ?? '',
                          onSelect: _selectBook,
                          onCreate: _createBook,
                        ),
                        if (book != null) ...[
                          const SizedBox(height: 14),
                          _BookSummary(
                            book: book,
                            onEdit: _editBookInfo,
                            onPreview: _openPreview,
                            onShare: _sharePdf,
                            sharing: _sharing,
                            onDelete: _deleteBook,
                          ),
                          const SizedBox(height: 14),
                          _ChapterStrip(
                            sections: book.sections,
                            activeId: section?.id,
                            onSelect: _selectSection,
                            onAdd: _addSection,
                          ),
                          const SizedBox(height: 13),
                          if (section != null)
                            _BookEditor(
                              titleController: _sectionTitle,
                              bodyController: _sectionBody,
                              section: section,
                              direction: book.writingDirection,
                              canDelete: book.sections.length > 1,
                              saving: _saving,
                              savedAt: _savedAt,
                              onTitleChanged: _updateSectionTitle,
                              onBodyChanged: _updateSectionBody,
                              onDirectionChanged: _setDirection,
                              onDelete: _removeSection,
                            )
                          else
                            _AddSectionCard(onAdd: _addSection),
                        ],
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PcWritingHint extends StatelessWidget {
  const _PcWritingHint({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surfaceWarm,
      borderRadius: BorderRadius.circular(11),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(11),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: const Color(0xFFE6DDC7)),
          ),
          child: const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.desktop_windows_outlined,
                size: 15,
                color: Color(0xFF8D6531),
              ),
              SizedBox(width: 6),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'PC 网站书写谱书更方便',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF5D4B30),
                    ),
                  ),
                  Text(
                    '大屏编辑、排版和导出 · family.fishdream.xyz/books',
                    style: TextStyle(fontSize: 8, color: AppColors.inkMuted),
                  ),
                ],
              ),
              SizedBox(width: 5),
              Icon(
                Icons.open_in_new_rounded,
                size: 12,
                color: AppColors.inkMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BookShelf extends StatelessWidget {
  const _BookShelf({
    required this.books,
    required this.selectedId,
    required this.surname,
    required this.onSelect,
    required this.onCreate,
  });

  final List<BookProject> books;
  final String? selectedId;
  final String surname;
  final ValueChanged<BookProject> onSelect;
  final VoidCallback onCreate;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 128,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: books.length + 1,
        separatorBuilder: (_, _) => const SizedBox(width: 11),
        itemBuilder: (context, index) {
          if (index == books.length) {
            return InkWell(
              onTap: onCreate,
              borderRadius: BorderRadius.circular(12),
              child: Container(
                width: 78,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.58),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFDDE3E3)),
                ),
                child: const Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.add_rounded,
                      size: 24,
                      color: AppColors.inkMuted,
                    ),
                    SizedBox(height: 4),
                    Text(
                      '新谱书',
                      style: TextStyle(
                        fontSize: 9.5,
                        color: AppColors.inkMuted,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }
          final book = books[index];
          final selected = book.id == selectedId;
          return InkWell(
            onTap: () => onSelect(book),
            borderRadius: BorderRadius.circular(12),
            child: Container(
              width: 86,
              padding: const EdgeInsets.all(5),
              decoration: BoxDecoration(
                color: selected ? Colors.white : Colors.transparent,
                borderRadius: BorderRadius.circular(13),
                border: Border.all(
                  color: selected
                      ? AppColors.cinnabar.withValues(alpha: 0.32)
                      : Colors.transparent,
                ),
                boxShadow: selected
                    ? const [
                        BoxShadow(
                          color: Color(0x12372B22),
                          blurRadius: 12,
                          offset: Offset(0, 5),
                        ),
                      ]
                    : null,
              ),
              child: Column(
                children: [
                  Expanded(
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.fromLTRB(8, 10, 8, 8),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFFF1E8D3), Color(0xFFDDD0B4)],
                        ),
                        borderRadius: BorderRadius.circular(7),
                        border: Border.all(color: const Color(0xFFCDBE9F)),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x223A3024),
                            blurRadius: 7,
                            offset: Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${surname.isEmpty ? '家' : surname}氏',
                            style: const TextStyle(
                              fontSize: 8,
                              color: Color(0xFF9B4A41),
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const Spacer(),
                          Text(
                            book.title,
                            maxLines: 3,
                            overflow: TextOverflow.ellipsis,
                            style: AppTheme.serif(
                              fontSize: 12.5,
                              height: 1.35,
                              color: const Color(0xFF41382D),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    book.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 9.5,
                      fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                      color: selected ? AppColors.ink : AppColors.inkSoft,
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _BookSummary extends StatelessWidget {
  const _BookSummary({
    required this.book,
    required this.onEdit,
    required this.onPreview,
    required this.onShare,
    required this.sharing,
    required this.onDelete,
  });

  final BookProject book;
  final VoidCallback onEdit;
  final VoidCallback onPreview;
  final VoidCallback onShare;
  final bool sharing;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFAF5E9), Color(0xFFE9EFEB)],
        ),
        borderRadius: BorderRadius.circular(17),
        border: Border.all(color: const Color(0xFFE4DDCA)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 46,
                height: 60,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: const Color(0xFF9D4137),
                  borderRadius: BorderRadius.circular(6),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x269D4137),
                      blurRadius: 10,
                      offset: Offset(0, 4),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.menu_book_rounded,
                  size: 22,
                  color: Color(0xFFFFF4DE),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      book.title,
                      style: AppTheme.serif(
                        fontSize: 20,
                        height: 1.35,
                        color: const Color(0xFF3F372E),
                      ),
                    ),
                    if (book.subtitle.trim().isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Text(
                        book.subtitle,
                        style: const TextStyle(
                          fontSize: 10.5,
                          color: Color(0xFF776D5C),
                        ),
                      ),
                    ],
                    const SizedBox(height: 7),
                    Text(
                      [
                        book.hallName.trim(),
                        book.compiler.trim(),
                        '${book.sections.length} 章 · ${book.characterCount} 字',
                      ].where((item) => item.isNotEmpty).join(' · '),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 9.5,
                        height: 1.5,
                        color: Color(0xFF8B7B63),
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: '编辑谱书信息',
                onPressed: onEdit,
                icon: const Icon(
                  Icons.edit_outlined,
                  size: 18,
                  color: AppColors.inkSoft,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onPreview,
                  icon: const Icon(Icons.auto_stories_outlined, size: 16),
                  label: const Text('预览'),
                ),
              ),
              const SizedBox(width: 7),
              Expanded(
                child: FilledButton.icon(
                  onPressed: sharing ? null : onShare,
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFF8D3D35),
                  ),
                  icon: sharing
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.picture_as_pdf_outlined, size: 16),
                  label: Text(sharing ? '生成中' : '分享 PDF'),
                ),
              ),
              const SizedBox(width: 5),
              IconButton(
                tooltip: '删除谱书',
                onPressed: onDelete,
                icon: const Icon(
                  Icons.delete_outline_rounded,
                  size: 19,
                  color: AppColors.cinnabar,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ChapterStrip extends StatelessWidget {
  const _ChapterStrip({
    required this.sections,
    required this.activeId,
    required this.onSelect,
    required this.onAdd,
  });

  final List<BookSection> sections;
  final String? activeId;
  final ValueChanged<BookSection> onSelect;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Text(
              '书写章节',
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
                color: AppColors.inkSoft,
              ),
            ),
            Spacer(),
            Text(
              '左右滑动切换',
              style: TextStyle(fontSize: 9, color: AppColors.inkMuted),
            ),
          ],
        ),
        const SizedBox(height: 8),
        SizedBox(
          height: 38,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: sections.length + 1,
            separatorBuilder: (_, _) => const SizedBox(width: 7),
            itemBuilder: (context, index) {
              if (index == sections.length) {
                return OutlinedButton.icon(
                  onPressed: onAdd,
                  icon: const Icon(Icons.add_rounded, size: 15),
                  label: const Text('新章节'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 11),
                    textStyle: const TextStyle(fontSize: 10.5),
                  ),
                );
              }
              final section = sections[index];
              final active = section.id == activeId;
              return Material(
                color: active ? AppColors.ink : Colors.white,
                borderRadius: BorderRadius.circular(11),
                child: InkWell(
                  onTap: () => onSelect(section),
                  borderRadius: BorderRadius.circular(11),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 13),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(11),
                      border: Border.all(
                        color: active ? AppColors.ink : AppColors.line,
                      ),
                    ),
                    child: Text(
                      section.title.trim().isEmpty
                          ? '未命名章节'
                          : section.title.trim(),
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: active ? FontWeight.w600 : FontWeight.w400,
                        color: active ? Colors.white : AppColors.inkSoft,
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _BookEditor extends StatelessWidget {
  const _BookEditor({
    required this.titleController,
    required this.bodyController,
    required this.section,
    required this.direction,
    required this.canDelete,
    required this.saving,
    required this.savedAt,
    required this.onTitleChanged,
    required this.onBodyChanged,
    required this.onDirectionChanged,
    required this.onDelete,
  });

  final TextEditingController titleController;
  final TextEditingController bodyController;
  final BookSection section;
  final String direction;
  final bool canDelete;
  final bool saving;
  final DateTime? savedAt;
  final ValueChanged<String> onTitleChanged;
  final ValueChanged<String> onBodyChanged;
  final ValueChanged<String> onDirectionChanged;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFFFCFAF4),
        borderRadius: BorderRadius.circular(17),
        border: Border.all(color: const Color(0xFFE4DCC9)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x12352D22),
            blurRadius: 15,
            offset: Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(15, 12, 8, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: titleController,
                    onChanged: onTitleChanged,
                    style: AppTheme.serif(
                      fontSize: 18,
                      color: const Color(0xFF3B342A),
                    ),
                    decoration: const InputDecoration(
                      hintText: '章节标题',
                      filled: false,
                      isDense: true,
                      contentPadding: EdgeInsets.zero,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                    ),
                  ),
                ),
                if (canDelete)
                  IconButton(
                    tooltip: '删除章节',
                    onPressed: onDelete,
                    icon: const Icon(
                      Icons.delete_outline_rounded,
                      size: 18,
                      color: AppColors.inkMuted,
                    ),
                  ),
              ],
            ),
          ),
          const Divider(height: 1, color: Color(0xFFE8E0CE)),
          Padding(
            padding: const EdgeInsets.fromLTRB(15, 12, 15, 6),
            child: Row(
              children: [
                _DirectionButton(
                  label: '从左往右',
                  active: direction != 'rtl',
                  onTap: () => onDirectionChanged('ltr'),
                ),
                const SizedBox(width: 6),
                _DirectionButton(
                  label: '从右往左',
                  active: direction == 'rtl',
                  onTap: () => onDirectionChanged('rtl'),
                ),
                const Spacer(),
                const Text(
                  '全文手写',
                  style: TextStyle(fontSize: 9, color: Color(0xFF9A8D79)),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(15, 2, 15, 12),
            child: TextField(
              controller: bodyController,
              onChanged: onBodyChanged,
              minLines: 14,
              maxLines: null,
              keyboardType: TextInputType.multiline,
              textDirection: direction == 'rtl'
                  ? TextDirection.rtl
                  : TextDirection.ltr,
              style: const TextStyle(
                fontFamily: AppTheme.serifFamily,
                fontSize: 14,
                height: 1.95,
                color: Color(0xFF3F3A32),
              ),
              decoration: const InputDecoration(
                hintText: '在这里写下谱序、世系源流、家训或族人事迹……',
                filled: false,
                contentPadding: EdgeInsets.zero,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(15, 10, 15, 11),
            decoration: const BoxDecoration(
              color: Color(0xFFF5F0E4),
              borderRadius: BorderRadius.vertical(bottom: Radius.circular(17)),
            ),
            child: Row(
              children: [
                Text(
                  '${writingCharacterCount(section.body)} 字',
                  style: const TextStyle(
                    fontSize: 9.5,
                    color: Color(0xFF8D806D),
                  ),
                ),
                const Spacer(),
                Icon(
                  saving ? Icons.sync_rounded : Icons.cloud_done_outlined,
                  size: 13,
                  color: saving
                      ? const Color(0xFFB68B4D)
                      : const Color(0xFF5E8378),
                ),
                const SizedBox(width: 4),
                Text(
                  saving
                      ? '正在保存'
                      : savedAt == null
                      ? '自动保存到本机'
                      : '已保存 ${_time(savedAt!)}',
                  style: const TextStyle(fontSize: 9, color: Color(0xFF8D806D)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DirectionButton extends StatelessWidget {
  const _DirectionButton({
    required this.label,
    required this.active,
    required this.onTap,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
        decoration: BoxDecoration(
          color: active ? const Color(0xFF8D3D35) : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: active ? const Color(0xFF8D3D35) : const Color(0xFFDED4BF),
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 9.5,
            fontWeight: active ? FontWeight.w600 : FontWeight.w400,
            color: active ? Colors.white : const Color(0xFF7D705D),
          ),
        ),
      ),
    );
  }
}

class _EmptyBooks extends StatelessWidget {
  const _EmptyBooks({required this.onCreate});

  final VoidCallback onCreate;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 30),
      children: [
        Container(
          padding: const EdgeInsets.fromLTRB(24, 30, 24, 26),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFFF4EDDD), Color(0xFFE8EFEB)],
            ),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFE2DCCB)),
          ),
          child: Column(
            children: [
              Container(
                width: 84,
                height: 108,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [Color(0xFFF1E7D1), Color(0xFFD7C7A7)],
                  ),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: const Color(0xFFCBBA9A)),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x2E3A3024),
                      blurRadius: 16,
                      offset: Offset(0, 8),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.menu_book_rounded,
                  size: 36,
                  color: Color(0xFF8D3D35),
                ),
              ),
              const SizedBox(height: 20),
              Text('还没有谱书', style: AppTheme.serif(fontSize: 22)),
              const SizedBox(height: 8),
              const Text(
                '每部谱书都可以独立设置书名、堂号，并分章节写下谱序、世系源流、家训和族人事迹。',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11.5,
                  height: 1.75,
                  color: AppColors.inkSoft,
                ),
              ),
              const SizedBox(height: 20),
              FilledButton.icon(
                onPressed: onCreate,
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF8D3D35),
                  minimumSize: const Size.fromHeight(46),
                ),
                icon: const Icon(Icons.add_rounded, size: 18),
                label: const Text('新建第一部谱书'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _BooksMembershipGate extends StatelessWidget {
  const _BooksMembershipGate({required this.onOpenMembership});

  final VoidCallback onOpenMembership;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 30),
      children: [
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFFFAF2E2), Color(0xFFE8F0EC)],
            ),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFE5D9BF)),
          ),
          child: Column(
            children: [
              Container(
                width: 66,
                height: 66,
                decoration: BoxDecoration(
                  color: AppColors.goldSoft,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: const Icon(
                  Icons.workspace_premium_outlined,
                  size: 32,
                  color: Color(0xFF9A6C2D),
                ),
              ),
              const SizedBox(height: 16),
              Text('谱书书写是家谱会员专享', style: AppTheme.serif(fontSize: 21)),
              const SizedBox(height: 8),
              const Text(
                '会员可以在手机上分章节书写谱书、自动保存草稿、预览纸书版式，并生成 PDF 分享给家人。',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11.5,
                  height: 1.75,
                  color: AppColors.inkSoft,
                ),
              ),
              const SizedBox(height: 16),
              const _BenefitLine(text: '多部谱书与自由章节'),
              const _BenefitLine(text: '本机自动保存与书页预览'),
              const _BenefitLine(text: 'A5 PDF 分享与打印'),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: onOpenMembership,
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(46),
                ),
                child: const Text('查看会员套餐'),
              ),
              const SizedBox(height: 8),
              const Text(
                '族长开通后，全家人共享权益。',
                style: TextStyle(fontSize: 9.5, color: AppColors.inkMuted),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _BenefitLine extends StatelessWidget {
  const _BenefitLine({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 7),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(
            Icons.check_circle_rounded,
            size: 15,
            color: AppColors.jade,
          ),
          const SizedBox(width: 6),
          Text(
            text,
            style: const TextStyle(fontSize: 11, color: AppColors.inkSoft),
          ),
        ],
      ),
    );
  }
}

class _AddSectionCard extends StatelessWidget {
  const _AddSectionCard({required this.onAdd});

  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    return SoftCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          const Text(
            '这部谱书还没有章节',
            style: TextStyle(fontSize: 12, color: AppColors.inkSoft),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: onAdd,
            icon: const Icon(Icons.add_rounded, size: 17),
            label: const Text('新建章节'),
          ),
        ],
      ),
    );
  }
}

class _DialogField extends StatelessWidget {
  const _DialogField({
    required this.controller,
    required this.label,
    required this.hint,
  });

  final TextEditingController controller;
  final String label;
  final String hint;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      decoration: InputDecoration(labelText: label, hintText: hint),
    );
  }
}

String _time(DateTime value) {
  final local = value.toLocal();
  final hour = local.hour.toString().padLeft(2, '0');
  final minute = local.minute.toString().padLeft(2, '0');
  return '$hour:$minute';
}
