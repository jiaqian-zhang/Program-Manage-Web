"""Build the technical PRD DOCX from the repository Markdown sources.

The script intentionally uses a small deterministic Markdown reader instead of
an HTML conversion pipeline so table widths, Chinese fonts, page breaks and
Word heading styles remain predictable across Word and LibreOffice.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


REPO_ROOT = Path(__file__).resolve().parents[1]
OUTPUT_PATH = REPO_ROOT / "artifacts" / "GSAI_Project_Management_PRD_v1.0.docx"
PRIMARY_SOURCE = REPO_ROOT / "docs" / "PRD.md"
OPEN_QUESTIONS_SOURCE = REPO_ROOT / "docs" / "OPEN_QUESTIONS.md"
TRACEABILITY_SOURCE = REPO_ROOT / "docs" / "TRACEABILITY.md"

FONT_BODY = "Microsoft YaHei"
FONT_CODE = "Consolas"
COLOR_BLACK = "000000"
COLOR_TEXT = "202124"
COLOR_MUTED = "5F6368"
COLOR_BLUE = "17365D"
COLOR_LIGHT_BLUE = "EAF2F8"
COLOR_PALE_BLUE = "F5F8FC"
COLOR_BORDER = "D9D9D9"
COLOR_CODE = "F3F4F6"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=100, start=110, bottom=100, end=110) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table) -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = borders.find(qn(f"w:{edge}"))
        if tag is None:
            tag = OxmlElement(f"w:{edge}")
            borders.append(tag)
        tag.set(qn("w:val"), "single")
        tag.set(qn("w:sz"), "5")
        tag.set(qn("w:space"), "0")
        tag.set(qn("w:color"), COLOR_BORDER)


def repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_run_font(run, name=FONT_BODY, size=10.5, bold=None, color=COLOR_TEXT) -> None:
    run.font.name = name
    run._element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:eastAsia"), name)
    run._element.rPr.rFonts.set(qn("w:ascii"), name)
    run._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    run.font.color.rgb = RGBColor.from_string(color)


def set_paragraph_spacing(paragraph, before=0, after=5, line=1.22) -> None:
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line


INLINE_PATTERN = re.compile(r"(\*\*.+?\*\*|`.+?`|\[[^\]]+\]\([^\)]+\))")


def add_inline_runs(paragraph, text: str, size=10.5, color=COLOR_TEXT) -> None:
    """Add common Markdown inline emphasis without depending on an HTML renderer."""
    text = text.replace("\\*", "*")
    cursor = 0
    for match in INLINE_PATTERN.finditer(text):
        if match.start() > cursor:
            set_run_font(paragraph.add_run(text[cursor:match.start()]), size=size, color=color)
        token = match.group(0)
        if token.startswith("**"):
            set_run_font(paragraph.add_run(token[2:-2]), size=size, bold=True, color=color)
        elif token.startswith("`"):
            set_run_font(paragraph.add_run(token[1:-1]), name=FONT_CODE, size=max(8.5, size - 0.5), color="7A2E2E")
        else:
            link_match = re.match(r"\[([^\]]+)\]\(([^\)]+)\)", token)
            label = link_match.group(1) if link_match else token
            set_run_font(paragraph.add_run(label), size=size, color=COLOR_BLUE)
        cursor = match.end()
    if cursor < len(text):
        set_run_font(paragraph.add_run(text[cursor:]), size=size, color=color)


def clean_heading(text: str) -> str:
    text = text.replace("`", "")
    text = re.sub(r"[：:（）()—–-]+", " ", text)
    text = re.sub(r"(?<=\d)\.(?=\d|\s)", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def add_heading(document: Document, text: str, level: int) -> None:
    paragraph = document.add_paragraph(style=f"Heading {min(level, 3)}")
    paragraph.paragraph_format.keep_with_next = True
    # Let major sections flow naturally. Forced page breaks created nearly
    # empty pages when a preceding long table left only its footnote behind.
    paragraph.paragraph_format.page_break_before = False
    set_paragraph_spacing(paragraph, before=14 if level == 1 else 9, after=5, line=1.08)
    run = paragraph.add_run(clean_heading(text))
    sizes = {1: 17, 2: 14, 3: 12}
    set_run_font(run, size=sizes[min(level, 3)], bold=True, color=COLOR_BLACK)


def add_code_block(document: Document, lines: list[str]) -> None:
    paragraph = document.add_paragraph()
    set_paragraph_spacing(paragraph, before=4, after=7, line=1.08)
    p_pr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), COLOR_CODE)
    p_pr.append(shd)
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:before"), "100")
    spacing.set(qn("w:after"), "100")
    p_pr.append(spacing)
    for index, line in enumerate(lines):
        if index:
            paragraph.add_run().add_break()
        set_run_font(paragraph.add_run(line or " "), name=FONT_CODE, size=8.2, color="30343B")


def split_table_row(line: str) -> list[str]:
    value = line.strip()
    if value.startswith("|"):
        value = value[1:]
    if value.endswith("|"):
        value = value[:-1]
    return [cell.strip() for cell in value.split("|")]


def is_separator_row(cells: list[str]) -> bool:
    return all(re.fullmatch(r":?-{3,}:?", cell.replace(" ", "")) for cell in cells)


def table_widths(column_count: int) -> list[float]:
    presets = {
        2: [1.75, 5.55],
        3: [1.25, 2.35, 3.70],
        4: [1.10, 1.75, 1.15, 3.30],
        5: [0.85, 1.45, 1.10, 1.10, 2.80],
        6: [0.75, 1.05, 1.05, 1.05, 1.05, 2.35],
        7: [1.05] + [1.04] * 6,
    }
    return presets.get(column_count, [7.30 / max(1, column_count)] * column_count)


def add_table(document: Document, rows: list[list[str]]) -> None:
    if not rows:
        return
    column_count = max(len(row) for row in rows)
    normalized = [row + [""] * (column_count - len(row)) for row in rows]
    table = document.add_table(rows=len(normalized), cols=column_count)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    widths = table_widths(column_count)

    for row_index, values in enumerate(normalized):
        row = table.rows[row_index]
        if row_index == 0:
            repeat_table_header(row)
        for column_index, value in enumerate(values):
            cell = row.cells[column_index]
            cell.width = Inches(widths[column_index])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell)
            if row_index == 0:
                set_cell_shading(cell, COLOR_BLUE)
            elif row_index % 2 == 0:
                set_cell_shading(cell, COLOR_PALE_BLUE)

            paragraph = cell.paragraphs[0]
            paragraph.alignment = (
                WD_ALIGN_PARAGRAPH.CENTER
                if column_count >= 5 and column_index > 0
                else WD_ALIGN_PARAGRAPH.LEFT
            )
            set_paragraph_spacing(paragraph, after=0, line=1.12)
            add_inline_runs(
                paragraph,
                value,
                size=8.6 if column_count >= 5 else 9.0,
                color="FFFFFF" if row_index == 0 else COLOR_TEXT,
            )
            if row_index == 0:
                for run in paragraph.runs:
                    run.bold = True

    spacer = document.add_paragraph()
    set_paragraph_spacing(spacer, after=2, line=1.0)


def add_markdown(document: Document, source: str, *, skip_first_title=True) -> None:
    lines = source.splitlines()
    index = 0
    skipped_title = False
    while index < len(lines):
        raw = lines[index].rstrip()
        stripped = raw.strip()
        if not stripped or stripped == "---":
            index += 1
            continue

        if stripped.startswith("```"):
            code_lines: list[str] = []
            index += 1
            while index < len(lines) and not lines[index].strip().startswith("```"):
                code_lines.append(lines[index].rstrip())
                index += 1
            add_code_block(document, code_lines)
            index += 1
            continue

        heading = re.match(r"^(#{1,6})\s+(.+)$", stripped)
        if heading:
            level = len(heading.group(1))
            text = heading.group(2)
            if skip_first_title and level == 1 and not skipped_title:
                skipped_title = True
                index += 1
                continue
            add_heading(document, text, max(1, level - 1))
            index += 1
            continue

        if stripped.startswith("|") and index + 1 < len(lines):
            first = split_table_row(stripped)
            second = split_table_row(lines[index + 1])
            if is_separator_row(second):
                table_rows = [first]
                index += 2
                while index < len(lines) and lines[index].strip().startswith("|"):
                    table_rows.append(split_table_row(lines[index]))
                    index += 1
                add_table(document, table_rows)
                continue

        bullet = re.match(r"^\s*[-*]\s+(.+)$", raw)
        numbered = re.match(r"^\s*\d+[.)]\s+(.+)$", raw)
        if bullet or numbered:
            text = (bullet or numbered).group(1)
            paragraph = document.add_paragraph(
                style="List Bullet" if bullet else "List Number"
            )
            set_paragraph_spacing(paragraph, after=2.5, line=1.18)
            add_inline_runs(paragraph, text)
            index += 1
            continue

        if stripped.startswith(">"):
            paragraph = document.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.22)
            set_paragraph_spacing(paragraph, after=5)
            add_inline_runs(paragraph, stripped.lstrip("> "), color=COLOR_MUTED)
            for run in paragraph.runs:
                run.italic = True
            index += 1
            continue

        paragraph_lines = [stripped]
        index += 1
        while index < len(lines):
            candidate = lines[index].strip()
            if (
                not candidate
                or candidate == "---"
                or candidate.startswith("#")
                or candidate.startswith("|")
                or candidate.startswith("```")
                or re.match(r"^[-*]\s+", candidate)
                or re.match(r"^\d+[.)]\s+", candidate)
            ):
                break
            paragraph_lines.append(candidate)
            index += 1
        paragraph = document.add_paragraph()
        set_paragraph_spacing(paragraph)
        add_inline_runs(paragraph, " ".join(paragraph_lines))


def add_page_number(paragraph) -> None:
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    set_run_font(paragraph.add_run("GSAI 多项目管理系统 PRD  第 "), size=8.5, color=COLOR_MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    result = OxmlElement("w:t")
    result.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run = paragraph.add_run()
    set_run_font(run, size=8.5, color=COLOR_MUTED)
    run._r.extend([begin, instruction, separate, result, end])
    set_run_font(paragraph.add_run(" 页"), size=8.5, color=COLOR_MUTED)


def configure_document(document: Document) -> None:
    section = document.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.68)
    section.bottom_margin = Inches(0.68)
    section.left_margin = Inches(0.60)
    section.right_margin = Inches(0.60)
    section.header_distance = Inches(0.30)
    section.footer_distance = Inches(0.30)

    normal = document.styles["Normal"]
    normal.font.name = FONT_BODY
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_BODY)
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor.from_string(COLOR_TEXT)

    for style_name, size in (("Title", 26), ("Heading 1", 17), ("Heading 2", 14), ("Heading 3", 12)):
        style = document.styles[style_name]
        style.font.name = FONT_BODY
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_BODY)
        style.font.size = Pt(size)
        style.font.color.rgb = RGBColor.from_string(COLOR_BLACK)
        style.font.bold = style_name != "Title" or True
        # Some Word themes add a bottom border to Title. Remove it so the
        # cover relies on whitespace and typography rather than a rule.
        style_p_pr = style.element.get_or_add_pPr()
        style_border = style_p_pr.find(qn("w:pBdr"))
        if style_border is not None:
            style_p_pr.remove(style_border)


def add_cover(document: Document) -> None:
    for _ in range(4):
        document.add_paragraph()
    title = document.add_paragraph(style="Title")
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_after = Pt(12)
    set_run_font(
        title.add_run("GSAI 多项目管理系统产品需求文档"),
        size=26,
        bold=True,
        color=COLOR_BLACK,
    )
    title_p_pr = title._p.get_or_add_pPr()
    title_border = title_p_pr.find(qn("w:pBdr"))
    if title_border is not None:
        title_p_pr.remove(title_border)
    subtitle = document.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_paragraph_spacing(subtitle, after=30)
    set_run_font(subtitle.add_run("技术团队交接版本"), size=14, color=COLOR_MUTED)

    metadata = [
        ("文档版本", "v1.0.0"),
        ("文档日期", "2026 年 9 月 17 日"),
        ("文档状态", "技术交接基线 业务待确认"),
        ("适用工程", "gsai project manager"),
    ]
    table = document.add_table(rows=len(metadata), cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    for row_index, (label, value) in enumerate(metadata):
        for column_index, text in enumerate((label, value)):
            cell = table.rows[row_index].cells[column_index]
            cell.width = Inches(1.65 if column_index == 0 else 3.75)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell, top=125, bottom=125)
            if column_index == 0:
                set_cell_shading(cell, COLOR_LIGHT_BLUE)
            paragraph = cell.paragraphs[0]
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER if column_index == 0 else WD_ALIGN_PARAGRAPH.LEFT
            set_paragraph_spacing(paragraph, after=0)
            add_inline_runs(paragraph, text, size=10)
            if column_index == 0:
                paragraph.runs[0].bold = True

    document.add_paragraph()
    intro = document.add_paragraph()
    intro.paragraph_format.left_indent = Inches(0.45)
    intro.paragraph_format.right_indent = Inches(0.45)
    set_paragraph_spacing(intro, before=8, after=0, line=1.35)
    add_inline_runs(
        intro,
        "本文档面向技术团队，定义当前多项目管理 Demo 已实现的业务能力、数据模型、权限规则、接口边界、验收标准和生产化改造要求。核心结论是：当前工程已经形成可运行的前端业务原型，但正式投入多人使用前仍需建设服务端数据、认证授权、文件存储、消息调度和可观测能力。",
        size=10.5,
    )
    document.add_page_break()


def add_contents(document: Document) -> None:
    add_heading(document, "目录", 1)
    entries = [
        "产出清单",
        "1 文档信息",
        "2 背景与目标",
        "3 涉众与角色",
        "4 需求范围",
        "5 前置条件与后置条件",
        "6 设计决策与取舍",
        "7 整体业务流程",
        "8 功能模块与功能说明",
        "9 界面与字段列表",
        "10 接口与集成",
        "11 数据模型",
        "12 权限异常与错误处理",
        "13 验收标准",
        "14 风险与待确认项",
        "15 附录",
        "附录 A 完整待确认项",
        "附录 B 需求与代码可追溯矩阵",
    ]
    for entry in entries:
        paragraph = document.add_paragraph()
        set_paragraph_spacing(paragraph, after=3.5)
        paragraph.paragraph_format.left_indent = Inches(0.18 if entry[0].isdigit() else 0)
        add_inline_runs(paragraph, entry, size=10.5)
    document.add_page_break()


def build() -> Path:
    document = Document()
    configure_document(document)
    document.core_properties.title = "GSAI 多项目管理系统产品需求文档"
    document.core_properties.subject = "技术团队交接版产品需求文档"
    document.core_properties.author = "GSAI Project Manager"
    document.core_properties.keywords = "PRD 项目管理 技术交接"
    document.core_properties.comments = "由仓库代码和文档生成"

    add_cover(document)
    add_contents(document)
    add_markdown(document, PRIMARY_SOURCE.read_text(encoding="utf-8"), skip_first_title=True)

    document.add_section(WD_SECTION.NEW_PAGE)
    add_heading(document, "附录 A 完整待确认项", 1)
    add_markdown(
        document,
        OPEN_QUESTIONS_SOURCE.read_text(encoding="utf-8"),
        skip_first_title=True,
    )

    document.add_section(WD_SECTION.NEW_PAGE)
    add_heading(document, "附录 B 需求与代码可追溯矩阵", 1)
    add_markdown(
        document,
        TRACEABILITY_SOURCE.read_text(encoding="utf-8"),
        skip_first_title=True,
    )

    for section in document.sections:
        section.page_width = Inches(8.5)
        section.page_height = Inches(11)
        section.top_margin = Inches(0.68)
        section.bottom_margin = Inches(0.68)
        section.left_margin = Inches(0.60)
        section.right_margin = Inches(0.60)
        section.footer_distance = Inches(0.30)

    # All sections intentionally share the first footer. Writing once avoids
    # duplicating content through Word's linked-section footer model.
    add_page_number(document.sections[0].footer.paragraphs[0])

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    document.save(OUTPUT_PATH)
    return OUTPUT_PATH


if __name__ == "__main__":
    try:
        print(build())
    except Exception as exc:  # pragma: no cover - build diagnostics
        print(f"PRD DOCX build failed: {exc}", file=sys.stderr)
        raise
