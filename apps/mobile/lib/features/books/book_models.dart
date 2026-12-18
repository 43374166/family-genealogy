import 'dart:convert';

class BookSection {
  const BookSection({
    required this.id,
    required this.title,
    required this.body,
  });

  final String id;
  final String title;
  final String body;

  BookSection copyWith({String? title, String? body}) {
    return BookSection(
      id: id,
      title: title ?? this.title,
      body: body ?? this.body,
    );
  }

  Map<String, dynamic> toJson() => {'id': id, 'title': title, 'body': body};

  factory BookSection.fromJson(Map<String, dynamic> json) {
    return BookSection(
      id: _string(json['id']),
      title: _string(json['title']),
      body: _string(json['body']),
    );
  }
}

class BookProject {
  const BookProject({
    required this.id,
    required this.familyId,
    required this.title,
    required this.subtitle,
    required this.hallName,
    required this.compiler,
    required this.writingDirection,
    required this.sections,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String familyId;
  final String title;
  final String subtitle;
  final String hallName;
  final String compiler;
  final String writingDirection;
  final List<BookSection> sections;
  final DateTime createdAt;
  final DateTime updatedAt;

  int get characterCount => sections.fold(
    0,
    (total, section) => total + writingCharacterCount(section.body),
  );

  BookProject copyWith({
    String? title,
    String? subtitle,
    String? hallName,
    String? compiler,
    String? writingDirection,
    List<BookSection>? sections,
    DateTime? updatedAt,
  }) {
    return BookProject(
      id: id,
      familyId: familyId,
      title: title ?? this.title,
      subtitle: subtitle ?? this.subtitle,
      hallName: hallName ?? this.hallName,
      compiler: compiler ?? this.compiler,
      writingDirection: writingDirection ?? this.writingDirection,
      sections: sections ?? this.sections,
      createdAt: createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'familyId': familyId,
    'title': title,
    'subtitle': subtitle,
    'hallName': hallName,
    'compiler': compiler,
    'coverId': 'ivory',
    'layoutId': 'classic',
    'writingDirection': writingDirection,
    'writing': sections.map((section) => section.toJson()).toList(),
    'createdAt': createdAt.toUtc().toIso8601String(),
    'updatedAt': updatedAt.toUtc().toIso8601String(),
  };

  factory BookProject.fromJson(Map<String, dynamic> json) {
    final rawSections = json['writing'];
    final sections = rawSections is List
        ? rawSections
              .whereType<Map>()
              .map(
                (item) => BookSection.fromJson(Map<String, dynamic>.from(item)),
              )
              .where((section) => section.id.isNotEmpty)
              .toList()
        : <BookSection>[];
    final now = DateTime.now();
    return BookProject(
      id: _string(json['id']),
      familyId: _string(json['familyId']),
      title: _string(json['title'], fallback: '家族谱书'),
      subtitle: _string(json['subtitle']),
      hallName: _string(json['hallName']),
      compiler: _string(json['compiler']),
      writingDirection: json['writingDirection'] == 'rtl' ? 'rtl' : 'ltr',
      sections: sections,
      createdAt: DateTime.tryParse(_string(json['createdAt'])) ?? now,
      updatedAt: DateTime.tryParse(_string(json['updatedAt'])) ?? now,
    );
  }

  static BookProject create({
    required String familyId,
    required String familyName,
    required String surname,
  }) {
    final now = DateTime.now().toUtc();
    return BookProject(
      id: 'book-${now.microsecondsSinceEpoch}',
      familyId: familyId,
      title: '${familyName.isEmpty ? '家族' : familyName}谱书',
      subtitle: '家族记忆与家风',
      hallName: surname.isEmpty ? '' : '$surname氏宗祠',
      compiler: surname.isEmpty ? '家族修谱' : '$surname氏修谱',
      writingDirection: 'ltr',
      sections: const [
        BookSection(id: 'preface', title: '谱序', body: ''),
        BookSection(id: 'origin', title: '世系源流', body: ''),
        BookSection(id: 'family-precepts', title: '家训', body: ''),
        BookSection(id: 'postscript', title: '后记', body: ''),
      ],
      createdAt: now,
      updatedAt: now,
    );
  }
}

enum BookPageKind { cover, title, writing, blank }

class BookPageData {
  const BookPageData({
    required this.id,
    required this.kind,
    this.pageNo,
    this.sectionTitle = '',
    this.body = '',
  });

  final String id;
  final BookPageKind kind;
  final int? pageNo;
  final String sectionTitle;
  final String body;
}

List<BookPageData> buildBookPages(BookProject project) {
  final pages = <BookPageData>[
    const BookPageData(id: 'cover', kind: BookPageKind.cover),
    const BookPageData(id: 'title', kind: BookPageKind.title),
  ];
  var pageNo = 1;
  for (final section in project.sections) {
    final chunks = splitBookWriting(section.body);
    for (var index = 0; index < chunks.length; index++) {
      pages.add(
        BookPageData(
          id: 'writing-${section.id}-$index',
          kind: BookPageKind.writing,
          pageNo: pageNo++,
          sectionTitle: index == 0
              ? (section.title.trim().isEmpty ? '谱书正文' : section.title.trim())
              : '${section.title.trim().isEmpty ? '谱书正文' : section.title.trim()}（续）',
          body: chunks[index],
        ),
      );
    }
  }
  var innerCount = pages.length - 1;
  if (innerCount == 0) {
    pages.add(const BookPageData(id: 'blank-front', kind: BookPageKind.blank));
    pages.add(const BookPageData(id: 'blank-back', kind: BookPageKind.blank));
    innerCount = 2;
  } else if (innerCount.isOdd) {
    pages.add(
      const BookPageData(id: 'blank-binding', kind: BookPageKind.blank),
    );
  }
  return pages;
}

List<String> splitBookWriting(String body, {int maxLength = 420}) {
  final normalized = body.replaceAll('\r\n', '\n').trim();
  if (normalized.isEmpty) return const [];
  final explicitPages = normalized.split('\f');
  final chunks = <String>[];
  final max = maxLength < 120 ? 120 : maxLength;
  for (final source in explicitPages) {
    var rest = source.trim();
    while (rest.length > max) {
      var cut = max;
      final paragraph = rest.lastIndexOf('\n', max);
      if (paragraph > max * 0.55) cut = paragraph;
      chunks.add(rest.substring(0, cut).trim());
      rest = rest.substring(cut).trimLeft();
    }
    if (rest.isNotEmpty) chunks.add(rest);
  }
  return chunks;
}

int writingCharacterCount(String body) =>
    body.replaceAll('\f', '').replaceAll(RegExp(r'\s'), '').length;

String encodeBooks(List<BookProject> books) =>
    jsonEncode(books.map((book) => book.toJson()).toList());

List<BookProject> decodeBooks(String raw) {
  try {
    final decoded = jsonDecode(raw);
    if (decoded is! List) return const [];
    return decoded
        .whereType<Map>()
        .map((item) => BookProject.fromJson(Map<String, dynamic>.from(item)))
        .where((book) => book.id.isNotEmpty)
        .toList();
  } catch (_) {
    return const [];
  }
}

String _string(dynamic value, {String fallback = ''}) =>
    value is String ? value : fallback;
