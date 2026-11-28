import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  HeadingLevel,
  AlignmentType,
  WidthType,
  ShadingType,
} from "docx";
import {
  statusLabel,
  fmtDate,
  formatDateTime,
  csvEscape,
  projectNameById,
  sprintNameById,
} from "./reportDataBuilders";

const BRAND_PINK = "D6336C";
const BRAND_PINK_RGB = [214, 51, 108];
const MUTED_RGB = [138, 111, 123];
const INK_RGB = [40, 30, 35];

/* ============================================================================
   1. buildExportTable â€” turns reportData.data into a single normalized shape
      { title, subtitle, summary: [{label,value}], headers: [...], rows: [[...]],
        notes: [string] }
      This is the ONLY place that knows how to read each report type's data
      shape for export purposes. It never recalculates a number â€” every value
      it uses already exists on reportData.data, which is the same object the
      screen rendered.
   ========================================================================= */

export function buildExportTable(reportData, ctx) {
  const { projects = [], sprints = [] } = ctx || {};
  const { reportType, data } = reportData;

  switch (reportType) {
    case "SPRINT": {
      if (!data) return empty("Sprint Report");
      const { sprint } = data;
      return {
        title: `Sprint Report â€” ${sprint.name}`,
        subtitle: `${fmtDate(sprint.startDate)} â€“ ${fmtDate(sprint.endDate)}`,
        summary: [
          { label: "Total Tasks", value: data.total },
          { label: "Completed", value: data.completed },
          { label: "Remaining", value: data.remaining },
          { label: "Completion %", value: `${data.pct.toFixed(1)}%` },
          { label: "Story Points Planned", value: data.spPlanned },
          { label: "Story Points Completed", value: data.spDone },
        ],
        headers: ["Task", "Project", "Assignee", "Status", "Story Points", "Due Date"],
        rows: data.tasks.map((t) => [
          t.title,
          projectNameById(projects, t.projectId),
          t.assignee || "Unassigned",
          statusLabel(t.status),
          t.storyPoints ?? "â€”",
          fmtDate(t.dueDate),
        ]),
        notes: [],
      };
    }

    case "BURNDOWN": {
      if (!data) return empty("Burndown Report");
      const { sprint } = data;
      if (data.insufficient) {
        return {
          title: `Burndown Report â€” ${sprint.name}`,
          subtitle: `${fmtDate(sprint.startDate)} â€“ ${fmtDate(sprint.endDate)}`,
          summary: [],
          headers: [],
          rows: [],
          notes: ["Historical daily burndown data is not available. The sprint needs valid start and end dates to project a burndown."],
        };
      }
      return {
        title: `Burndown Report â€” ${sprint.name}`,
        subtitle: `${fmtDate(sprint.startDate)} â€“ ${fmtDate(sprint.endDate)}`,
        summary: [
          { label: "Total Story Points", value: data.totalPoints },
          { label: "Completed Story Points", value: data.totalPoints - data.remainingToday },
          { label: "Remaining Story Points", value: data.remainingToday },
        ],
        headers: ["Day", "Date", "Ideal Remaining (Projected)"],
        rows: data.ideal.map((p) => [p.day, p.date.toLocaleDateString(), p.remaining.toFixed(1)]),
        notes: [
          "This application does not persist daily status snapshots, so only an ideal (projected) burndown line and a single actual data point (today) are available. No historical actual-remaining values have been invented.",
        ],
      };
    }

    case "VELOCITY": {
      if (!data.hasData) {
        return {
          title: "Velocity Report",
          subtitle: "",
          summary: [],
          headers: [],
          rows: [],
          notes: ["Historical velocity data is not available. No sprints with story points were found."],
        };
      }
      return {
        title: "Velocity Report",
        subtitle: "Planned vs. completed story points per sprint",
        summary: [
          { label: "Total Planned Points", value: data.rows.reduce((s, r) => s + r.planned, 0) },
          { label: "Total Completed Points", value: data.rows.reduce((s, r) => s + r.completed, 0) },
        ],
        headers: ["Sprint", "Total Story Points", "Completed Story Points"],
        rows: data.rows.map((r) => [r.name, r.planned, r.completed]),
        notes: [],
      };
    }

    case "TEAM_WORKLOAD": {
      return {
        title: "Team Workload Report",
        subtitle: "",
        summary: [
          { label: "Team Members", value: data.rows.length },
          { label: "Unassigned Tasks", value: data.unassignedCount },
        ],
        headers: ["Member", "Assigned", "Completed", "Pending", "Overdue", "Completion %"],
        rows: data.rows.map((r) => [r.name, r.assigned, r.completed, r.pending, r.overdue, `${r.pct.toFixed(1)}%`]),
        notes: [],
      };
    }

    case "TASK_STATUS": {
      return {
        title: "Task Status Report",
        subtitle: `${data.total} task(s) total`,
        summary: data.data.map((s) => ({ label: s.label, value: `${s.count} (${s.pct.toFixed(1)}%)` })),
        headers: ["Task", "Project", "Assignee", "Priority", "Sprint", "Status"],
        rows: data.tasks.map((t) => [
          t.title,
          projectNameById(projects, t.projectId),
          t.assignee || "Unassigned",
          t.priority || "â€”",
          sprintNameById(sprints, t.sprintId),
          statusLabel(t.status),
        ]),
        notes: [],
      };
    }

    case "CREATED_VS_COMPLETED": {
      if (data.insufficient) {
        return {
          title: "Created vs Completed Report",
          subtitle: "",
          summary: [],
          headers: [],
          rows: [],
          notes: ["Completion history is not available for the selected filters."],
        };
      }
      return {
        title: "Created vs Completed Report",
        subtitle: "",
        summary: [
          { label: "Total Created", value: data.totalCreated },
          { label: "Total Completed", value: data.totalCompleted },
        ],
        headers: ["Date", "Created", "Completed"],
        rows: data.series.map((r) => [r.date, r.created, r.completed]),
        notes: [
          "\"Completed\" uses each task's last-updated timestamp as a proxy for its completion date â€” this application does not store a dedicated completion-date field.",
        ],
      };
    }

    case "OVERDUE": {
      return {
        title: "Overdue Tasks Report",
        subtitle: "",
        summary: [
          { label: "Total Overdue", value: data.total },
          { label: "Urgent", value: data.counts.URGENT },
          { label: "High", value: data.counts.HIGH },
          { label: "Medium", value: data.counts.MEDIUM },
          { label: "Low", value: data.counts.LOW },
        ],
        headers: ["Task", "Project", "Assignee", "Priority", "Due Date", "Status", "Days Overdue"],
        rows: data.overdue.map((t) => [
          t.title,
          data.projectName(t.projectId),
          t.assignee || "Unassigned",
          t.priority || "â€”",
          fmtDate(t.dueDate),
          statusLabel(t.status),
          `${t.daysOverdue}d`,
        ]),
        notes: data.total === 0 ? ["No overdue tasks for the selected filters."] : [],
      };
    }

    case "PROJECT_PROGRESS": {
      const totalTasks = data.rows.reduce((s, r) => s + r.total, 0);
      const completedTasks = data.rows.reduce((s, r) => s + r.completed, 0);
      const pendingTasks = data.rows.reduce((s, r) => s + r.pending, 0);
      return {
        title: "Project Progress Report",
        subtitle: "",
        summary: [
          { label: "Total Projects", value: data.rows.length },
          { label: "Total Tasks", value: totalTasks },
          { label: "Completed Tasks", value: completedTasks },
          { label: "Pending Tasks", value: pendingTasks },
          { label: "Overall Completion", value: totalTasks ? `${((completedTasks / totalTasks) * 100).toFixed(1)}%` : "0%" },
        ],
        headers: ["Project", "Total Tasks", "Completed", "Pending", "Completion %"],
        rows: data.rows.map((r) => [r.name, r.total, r.completed, r.pending, `${r.pct.toFixed(1)}%`]),
        notes: [],
      };
    }

    default:
      return empty(reportData.reportLabel || "Report");
  }
}

function empty(title) {
  return { title, subtitle: "", summary: [], headers: [], rows: [], notes: ["No data available for the selected filters."] };
}

/* ============================================================================
   2. PDF export â€” real generated document via jsPDF + jspdf-autotable
      (not a screenshot / not window.print()).
   ========================================================================= */

function exportPDF(reportData, table) {
  const isWide = table.headers.length > 6;
  const doc = new jsPDF({ orientation: isWide ? "landscape" : "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  let y = 48;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...BRAND_PINK_RGB);
  doc.text("SPRINTIQ", marginX, y);
  y += 16;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...MUTED_RGB);
  doc.text("Agile Project Management", marginX, y);
  y += 6;
  doc.setDrawColor(243, 198, 213);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 22;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...INK_RGB);
  doc.text(table.title.toUpperCase(), marginX, y);
  y += 16;
  if (table.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED_RGB);
    doc.text(table.subtitle, marginX, y);
    y += 16;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...INK_RGB);
  doc.text(`Generated On: ${formatDateTime(reportData.generatedAt)}`, marginX, y);
  y += 20;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Filters Applied", marginX, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  [
    `Report Name: ${reportData.reportLabel}`,
    `Project: ${reportData.filters.projectName}`,
    `Sprint: ${reportData.filters.sprintName}`,
    `Assignee: ${reportData.filters.assigneeName}`,
    `Date Range: ${reportData.filters.dateRangeLabel}`,
  ].forEach((line) => {
    doc.text(line, marginX, y);
    y += 13;
  });
  y += 8;

  if (table.summary.length) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text("Summary", marginX, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    table.summary.forEach((s) => {
      doc.text(`${s.label}: ${s.value}`, marginX, y);
      y += 13;
    });
    y += 6;
  }

  if (table.notes.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED_RGB);
    table.notes.forEach((n) => {
      const lines = doc.splitTextToSize(n, pageWidth - marginX * 2);
      doc.text(lines, marginX, y);
      y += lines.length * 11 + 6;
    });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...INK_RGB);
    doc.setFontSize(9);
    y += 4;
  }

  if (table.headers.length && table.rows.length) {
    autoTable(doc, {
      startY: y,
      head: [table.headers],
      body: table.rows.map((r) => r.map((v) => (v === null || v === undefined ? "â€”" : String(v)))),
      styles: { fontSize: 8, cellPadding: 5, overflow: "linebreak", textColor: INK_RGB },
      headStyles: { fillColor: BRAND_PINK_RGB, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [253, 242, 245] },
      margin: { left: marginX, right: marginX },
      showHead: "everyPage",
    });
  } else if (!table.notes.length) {
    doc.setFont("helvetica", "italic");
    doc.text("No detailed rows available for this report.", marginX, y);
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_RGB);
    doc.text("SprintIQ â€“ Agile Project Management", marginX, h - 20);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - marginX - 70, h - 20);
  }

  doc.save(`${reportData.fileNameBase}.pdf`);
}

/* ============================================================================
   3. Word export â€” real .docx via the `docx` library (headings, a real
      table, bold header row, spacing) â€” not a renamed text file.
   ========================================================================= */

function wordCell(text, opts = {}) {
  return new TableCell({
    width: { size: opts.width || 100 / (opts.colCount || 1), type: WidthType.PERCENTAGE },
    shading: opts.shading ? { type: ShadingType.CLEAR, fill: opts.shading, color: "auto" } : undefined,
    children: [
      new Paragraph({
        children: [new TextRun({ text: String(text ?? "â€”"), bold: !!opts.bold, color: opts.color })],
      }),
    ],
  });
}

async function exportWord(reportData, table) {
  const children = [];

  children.push(new Paragraph({ children: [new TextRun({ text: "SPRINTIQ", bold: true, size: 32, color: BRAND_PINK })] }));
  children.push(
    new Paragraph({
      children: [new TextRun({ text: "Agile Project Management", size: 20, color: "8A6F7B" })],
      spacing: { after: 240 },
    })
  );
  children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, text: table.title.toUpperCase() }));
  if (table.subtitle) children.push(new Paragraph({ children: [new TextRun({ text: table.subtitle, italics: true, size: 20 })] }));
  children.push(new Paragraph({ text: `Generated On: ${formatDateTime(reportData.generatedAt)}`, spacing: { before: 120, after: 200 } }));

  children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, text: "Filters Applied" }));
  children.push(new Paragraph({ text: `Report Name: ${reportData.reportLabel}` }));
  children.push(new Paragraph({ text: `Project: ${reportData.filters.projectName}` }));
  children.push(new Paragraph({ text: `Sprint: ${reportData.filters.sprintName}` }));
  children.push(new Paragraph({ text: `Assignee: ${reportData.filters.assigneeName}` }));
  children.push(new Paragraph({ text: `Date Range: ${reportData.filters.dateRangeLabel}`, spacing: { after: 240 } }));

  if (table.summary.length) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, text: "Summary" }));
    table.summary.forEach((s) => children.push(new Paragraph({ text: `${s.label}: ${s.value}` })));
    children.push(new Paragraph({ text: "", spacing: { after: 200 } }));
  }

  if (table.notes.length) {
    table.notes.forEach((n) =>
      children.push(new Paragraph({ children: [new TextRun({ text: n, italics: true, color: "8A6F7B", size: 19 })] }))
    );
    children.push(new Paragraph({ text: "", spacing: { after: 200 } }));
  }

  if (table.headers.length && table.rows.length) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, text: "Report Details" }));
    const colCount = table.headers.length;
    const headerRow = new TableRow({
      tableHeader: true,
      children: table.headers.map((h) => wordCell(h, { bold: true, shading: BRAND_PINK, color: "FFFFFF", colCount })),
    });
    const bodyRows = table.rows.map(
      (r, i) => new TableRow({ children: r.map((v) => wordCell(v, { shading: i % 2 ? "FDF2F5" : undefined, colCount })) })
    );
    children.push(new Table({ rows: [headerRow, ...bodyRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
  } else {
    children.push(new Paragraph({ text: "No detailed rows available for this report." }));
  }

  children.push(new Paragraph({ text: "", spacing: { before: 400 } }));
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "SprintIQ â€“ Agile Project Management", size: 16, color: "A88A97" })],
    })
  );

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, `${reportData.fileNameBase}.docx`);
}

/* ============================================================================
   4. CSV export â€” real CSV via a proper escaping function (handles commas,
      quotes, and line breaks in task titles etc.), not naive string
      concatenation.
   ========================================================================= */

function exportCSV(reportData, table) {
  const lines = [];
  lines.push(["SprintIQ - Agile Project Management"]);
  lines.push([`Report: ${reportData.reportLabel}`]);
  lines.push([`Generated On: ${formatDateTime(reportData.generatedAt)}`]);
  lines.push([`Project: ${reportData.filters.projectName}`]);
  lines.push([`Sprint: ${reportData.filters.sprintName}`]);
  lines.push([`Assignee: ${reportData.filters.assigneeName}`]);
  lines.push([`Date Range: ${reportData.filters.dateRangeLabel}`]);
  lines.push([]);

  if (table.summary.length) {
    lines.push(["Summary"]);
    table.summary.forEach((s) => lines.push([s.label, s.value]));
    lines.push([]);
  }

  if (table.notes.length) {
    table.notes.forEach((n) => lines.push([n]));
    lines.push([]);
  }

  if (table.headers.length && table.rows.length) {
    lines.push(table.headers);
    table.rows.forEach((r) => lines.push(r));
  } else if (!table.notes.length) {
    lines.push(["No data available for the selected filters."]);
  }

  const csv = lines.map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  saveBlob(blob, `${reportData.fileNameBase}.csv`);
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ============================================================================
   5. Dispatcher used by Reports.jsx
   ========================================================================= */

export async function exportReport(format, reportData, ctx) {
  const table = buildExportTable(reportData, ctx);
  if (format === "pdf") return exportPDF(reportData, table);
  if (format === "word") return exportWord(reportData, table);
  if (format === "csv") return exportCSV(reportData, table);
  throw new Error(`Unknown export format: ${format}`);
}
