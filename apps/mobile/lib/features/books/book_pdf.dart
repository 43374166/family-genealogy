import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import 'book_models.dart';

class BookPdfExporter {
  const BookPdfExporter._();

  static Future<void> share(
    BookProject project, {
    String familyName = '',
  }) async {
    final bytes = await build(project, familyName: familyName);
    await Printing.sharePdf(
      bytes: bytes,
      filename: '${_filename(project)}.pdf',
    );
  }

  static Future<Uint8List> build(
    BookProject project, {
    String familyName = '',
  }) async {
    final data = await rootBundle.load('assets/fonts/NotoSerifSC-SemiBold.ttf');
    final font = pw.Font.ttf(data);
    final document = pw.Document(
      title: project.title,
      author: project.compiler,
      creator: '家族族谱',
    );
    final pages = buildBookPages(project);
    final family = familyName.trim().isEmpty
        ? project.title.replaceAll('谱书', '')
        : familyName.trim();

    for (final page in pages) {
      switch (page.kind) {
        case BookPageKind.cover:
          document.addPage(
            pw.Page(
              pageTheme: const pw.PageTheme(
                pageFormat: PdfPageFormat.a5,
                margin: pw.EdgeInsets.zero,
              ),
              build: (_) => pw.Container(
                color: const PdfColor.fromInt(0xFFF1EAD8),
                padding: const pw.EdgeInsets.fromLTRB(34, 48, 34, 36),
                child: pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                  children: [
                    pw.Align(
                      alignment: pw.Alignment.topRight,
                      child: pw.Container(
                        padding: const pw.EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 5,
                        ),
                        decoration: pw.BoxDecoration(
                          color: const PdfColor.fromInt(0xFF9D3E32),
                          borderRadius: pw.BorderRadius.circular(2),
                        ),
                        child: pw.Text(
                          '${family.isEmpty ? '家' : family}氏谱书',
                          style: pw.TextStyle(
                            font: font,
                            color: PdfColors.white,
                            fontSize: 10,
                          ),
                        ),
                      ),
                    ),
                    pw.Spacer(),
                    pw.Text(
                      project.title,
                      textAlign: pw.TextAlign.center,
                      style: pw.TextStyle(
                        font: font,
                        fontSize: 30,
                        color: const PdfColor.fromInt(0xFF3B342A),
                      ),
                    ),
                    pw.SizedBox(height: 14),
                    if (project.subtitle.trim().isNotEmpty)
                      pw.Text(
                        project.subtitle,
                        textAlign: pw.TextAlign.center,
                        style: pw.TextStyle(
                          font: font,
                          fontSize: 12,
                          color: const PdfColor.fromInt(0xFF776D5C),
                        ),
                      ),
                    pw.Spacer(),
                    pw.Text(
                      [
                        project.hallName.trim(),
                        project.compiler.trim(),
                      ].where((item) => item.isNotEmpty).join(' · '),
                      textAlign: pw.TextAlign.center,
                      style: pw.TextStyle(
                        font: font,
                        fontSize: 10,
                        color: const PdfColor.fromInt(0xFF8B7B63),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        case BookPageKind.title:
          document.addPage(
            _innerPage(
              font,
              pw.Column(
                mainAxisAlignment: pw.MainAxisAlignment.center,
                children: [
                  pw.Text(
                    project.title,
                    textAlign: pw.TextAlign.center,
                    style: pw.TextStyle(
                      font: font,
                      fontSize: 23,
                      color: const PdfColor.fromInt(0xFF3B342A),
                    ),
                  ),
                  pw.SizedBox(height: 13),
                  pw.Container(
                    width: 38,
                    height: 2,
                    color: const PdfColor.fromInt(0xFF9D3E32),
                  ),
                  pw.SizedBox(height: 13),
                  if (project.subtitle.trim().isNotEmpty)
                    pw.Text(
                      project.subtitle,
                      style: pw.TextStyle(
                        font: font,
                        fontSize: 11,
                        color: const PdfColor.fromInt(0xFF776D5C),
                      ),
                    ),
                  pw.SizedBox(height: 28),
                  for (final line in [
                    project.hallName,
                    project.compiler,
                    familyName.isEmpty ? '' : '$familyName 家族',
                  ].where((line) => line.trim().isNotEmpty))
                    pw.Padding(
                      padding: const pw.EdgeInsets.only(bottom: 6),
                      child: pw.Text(
                        line,
                        style: pw.TextStyle(
                          font: font,
                          fontSize: 10,
                          color: const PdfColor.fromInt(0xFF766C5C),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          );
        case BookPageKind.writing:
          final rightAligned = project.writingDirection == 'rtl';
          document.addPage(
            _innerPage(
              font,
              pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                children: [
                  pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        project.title,
                        style: pw.TextStyle(
                          font: font,
                          fontSize: 8.5,
                          color: const PdfColor.fromInt(0xFF918574),
                        ),
                      ),
                      pw.Text(
                        '第 ${page.pageNo} 页',
                        style: pw.TextStyle(
                          font: font,
                          fontSize: 8.5,
                          color: const PdfColor.fromInt(0xFF918574),
                        ),
                      ),
                    ],
                  ),
                  pw.SizedBox(height: 7),
                  pw.Divider(
                    thickness: 0.6,
                    color: const PdfColor.fromInt(0xFFD9CCB2),
                  ),
                  pw.SizedBox(height: 14),
                  pw.Text(
                    page.sectionTitle,
                    textAlign: rightAligned
                        ? pw.TextAlign.right
                        : pw.TextAlign.left,
                    style: pw.TextStyle(
                      font: font,
                      fontSize: 16,
                      color: const PdfColor.fromInt(0xFF3B342A),
                    ),
                  ),
                  pw.SizedBox(height: 12),
                  pw.Expanded(
                    child: pw.Align(
                      alignment: rightAligned
                          ? pw.Alignment.topRight
                          : pw.Alignment.topLeft,
                      child: pw.Text(
                        page.body,
                        textDirection: rightAligned
                            ? pw.TextDirection.rtl
                            : pw.TextDirection.ltr,
                        style: pw.TextStyle(
                          font: font,
                          fontSize: 10.5,
                          lineSpacing: 6.5,
                          color: const PdfColor.fromInt(0xFF3F3B34),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        case BookPageKind.blank:
          document.addPage(
            _innerPage(
              font,
              pw.Align(
                alignment: pw.Alignment.bottomCenter,
                child: pw.Text(
                  '— ${page.pageNo ?? ''} —',
                  style: pw.TextStyle(
                    font: font,
                    fontSize: 8,
                    color: const PdfColor.fromInt(0xFFB3A895),
                  ),
                ),
              ),
            ),
          );
      }
    }
    return document.save();
  }

  static pw.Page _innerPage(pw.Font font, pw.Widget child) {
    return pw.Page(
      pageTheme: const pw.PageTheme(
        pageFormat: PdfPageFormat.a5,
        margin: pw.EdgeInsets.fromLTRB(28, 30, 28, 28),
      ),
      build: (_) => pw.DefaultTextStyle(
        style: pw.TextStyle(
          font: font,
          color: const PdfColor.fromInt(0xFF3F3B34),
        ),
        child: child,
      ),
    );
  }

  static String _filename(BookProject project) {
    final cleaned = project.title
        .trim()
        .replaceAll(RegExp(r'[\\/:*?"<>|]+'), '-')
        .replaceAll(RegExp(r'\s+'), '-');
    return cleaned.isEmpty ? 'family-book' : cleaned;
  }
}
