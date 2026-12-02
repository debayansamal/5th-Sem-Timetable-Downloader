'use client';

import React, { useState, useRef, useEffect } from 'react';
import timetableData from '../data/timetable_data.json';

interface ExportActionsProps {
  targetId: string;
  fileName: string;
  selectedCore: string;
  selectedPe1: string;
  selectedPe2: string;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9'];
const PERIOD_TIMES: Record<string, string> = {
  P1: '08:00 - 09:00', P2: '09:00 - 10:00', P3: '10:00 - 11:00',
  P4: '11:00 - 12:00', P5: '12:00 - 13:00', P6: '13:00 - 14:00',
  P7: '14:00 - 15:00', P8: '15:00 - 16:00', P9: '16:00 - 17:00',
  P10: '17:00 - 18:00',
};

// Unique, accessible, light-background subject colors (like a calendar)
// Lab subjects use the same hue as their theory counterpart with a lighter wash
const SUBJECT_COLORS: Record<string, { bg: string; border: string; softBorder: string; text: string; label: string }> = {
  // 6th Sem Core CSE
  'AI':    { bg: '#e8fdf0', border: '#10b981', softBorder: '#a7f3d0', text: '#064e3b', label: '#047857' },
  'AIL':   { bg: '#f0fdf4', border: '#34d399', softBorder: '#a7f3d0', text: '#065f46', label: '#059669' },
  'ML':    { bg: '#e8f4fd', border: '#3b82f6', softBorder: '#bfdbfe', text: '#1e3a8a', label: '#1d4ed8' },
  'UHV':   { bg: '#f3e8ff', border: '#8b5cf6', softBorder: '#ddd6fe', text: '#4c1d95', label: '#6d28d9' },
  'ADL':   { bg: '#e6fafd', border: '#06b6d4', softBorder: '#a5f3fc', text: '#164e63', label: '#0e7490' },
  // 6th Sem Elective 1 (PE-3)
  'CC':    { bg: '#fef7e6', border: '#f59e0b', softBorder: '#fde68a', text: '#78350f', label: '#b45309' },
  'NLP':   { bg: '#fde8ea', border: '#ef4444', softBorder: '#fecaca', text: '#7f1d1d', label: '#b91c1c' },
  'SPM':   { bg: '#e8edff', border: '#6366f1', softBorder: '#c7d2fe', text: '#312e81', label: '#4338ca' },
  'CV':    { bg: '#fde8f2', border: '#f43f5e', softBorder: '#fecdd3', text: '#881337', label: '#be123c' },
  'DMDW':  { bg: '#fdf0e6', border: '#fb923c', softBorder: '#fed7aa', text: '#7c2d12', label: '#c2410c' },
  'ASD':   { bg: '#fef9e3', border: '#eab308', softBorder: '#fef08a', text: '#713f12', label: '#a16207' },
  'PCRY':  { bg: '#f3e8fd', border: '#a855f7', softBorder: '#e9d5ff', text: '#581c87', label: '#7e22ce' },
  'RL':    { bg: '#e6fbf4', border: '#14b8a6', softBorder: '#99f6e4', text: '#134e4a', label: '#0f766e' },
  // 6th Sem CSCE / CSSE / IT
  'WMC':   { bg: '#ecf9e8', border: '#22c55e', softBorder: '#bbf7d0', text: '#14532d', label: '#15803d' },
  'WCNL':  { bg: '#f2fce8', border: '#84cc16', softBorder: '#d9f99d', text: '#365314', label: '#4d7c0f' },
  'APL':   { bg: '#e8fafe', border: '#22d3ee', softBorder: '#a5f3fc', text: '#164e63', label: '#0e7490' },
  'CD':    { bg: '#e8fdf4', border: '#14b8a6', softBorder: '#99f6e4', text: '#134e4a', label: '#0f766e' },
  'AAM':   { bg: '#fdf4e8', border: '#d97706', softBorder: '#fde68a', text: '#78350f', label: '#b45309' },
  'AAML':  { bg: '#fffbeb', border: '#fbbf24', softBorder: '#fde68a', text: '#78350f', label: '#b45309' },
  'DSA':   { bg: '#e8f4fd', border: '#0ea5e9', softBorder: '#bae6fd', text: '#0c4a6e', label: '#0369a1' },
  'DAL':   { bg: '#eff6ff', border: '#38bdf8', softBorder: '#bae6fd', text: '#0c4a6e', label: '#0284c7' },
};

const DEFAULT_COLOR = { bg: '#f1f5f9', border: '#64748b', softBorder: '#cbd5e1', text: '#1e293b', label: '#334155' };
const LAB_SUBJECTS = new Set(['AAML', 'ADL', 'AIL', 'APL', 'DAL', 'WCNL']);

function getSubjectColor(subject: string) {
  const keys = Object.keys(SUBJECT_COLORS).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (subject.toUpperCase().startsWith(key)) return SUBJECT_COLORS[key];
  }
  return DEFAULT_COLOR;
}

interface ClassSlot {
  period: string; time: string; subject: string;
  teacher: string; room: string; type: 'core' | 'pe1' | 'pe2';
}

function buildMergedTimetable(selectedCore: string, selectedPe1: string, selectedPe2: string) {
  const timetable: Record<string, Record<string, ClassSlot[]>> = {};
  DAYS.forEach(day => { timetable[day] = {}; PERIODS.forEach(p => { timetable[day][p] = []; }); });

  const addSlots = (scheduleMap: any, type: 'core' | 'pe1' | 'pe2') => {
    if (!scheduleMap) return;
    DAYS.forEach(day => {
      (scheduleMap[day] || []).forEach((slot: any) => {
        if (timetable[day] && timetable[day][slot.period]) {
          timetable[day][slot.period].push({ ...slot, type });
        }
      });
    });
  };

  if (selectedCore) addSlots((timetableData.core as any)[selectedCore], 'core');
  if (selectedPe1) {
    for (const cat in timetableData.pe1) {
      if ((timetableData.pe1 as any)[cat][selectedPe1]) {
        addSlots((timetableData.pe1 as any)[cat][selectedPe1], 'pe1'); break;
      }
    }
  }
  if (selectedPe2) {
    for (const cat in timetableData.pe2) {
      if ((timetableData.pe2 as any)[cat][selectedPe2]) {
        addSlots((timetableData.pe2 as any)[cat][selectedPe2], 'pe2'); break;
      }
    }
  }
  return timetable;
}

function buildExportHTML(
  timetable: Record<string, Record<string, ClassSlot[]>>,
  selectedCore: string, selectedPe1: string, selectedPe2: string
): string {
  const typeLabel: Record<string, string> = { core: 'Core', pe1: 'Elective 1', pe2: 'Elective 2' };

  const rows = DAYS.map(day => {
    const cells = PERIODS.map(period => {
      const classes = timetable[day]?.[period] || [];
      if (classes.length === 0) return `<td style="padding:0;border:1px solid #e2e8f0;background:#f8fafc;width:0;"></td>`;
      const cards = classes.map((cls, idx) => {
        const col = getSubjectColor(cls.subject);
        const subjUpper = cls.subject.trim().toUpperCase();
        const isLab = LAB_SUBJECTS.has(subjUpper) || /\(L\)/i.test(cls.room || '');
        const labTag = isLab
          ? `<td style="text-align:right;vertical-align:middle;padding:0 0 0 6px;white-space:nowrap;"><span style="font-size:8px;font-weight:800;color:${col.label};letter-spacing:0.06em;">LAB</span></td>`
          : '';
        const teacherHtml = cls.teacher
          ? `<div style="font-size:9px;color:#475569;margin-top:2px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:105px;">${cls.teacher.split('\n')[0]}</div>`
          : '';
        return `
          <div style="
            background:${col.bg};
            border:1px solid ${col.softBorder};
            border-left:4px solid ${col.border};
            border-radius:7px;
            padding:7px 9px;
            margin-top:${idx > 0 ? '6px' : '0'};
          ">
            <table style="width:100%;border-collapse:collapse;">
              <tr>
                <td style="text-align:left;vertical-align:middle;padding:0;font-weight:800;font-size:12px;color:${col.text};line-height:1.25;">${cls.subject}</td>
                ${labTag}
              </tr>
            </table>
            ${teacherHtml}
            <table style="width:100%;border-collapse:collapse;margin-top:6px;">
              <tr>
                <td style="text-align:left;vertical-align:middle;padding:0;font-size:9.5px;font-weight:700;color:${col.label};white-space:nowrap;">${cls.room}</td>
                <td style="text-align:right;vertical-align:middle;padding:0 0 0 6px;font-size:8.5px;font-weight:600;color:#64748b;white-space:nowrap;">${typeLabel[cls.type]}</td>
              </tr>
            </table>
          </div>`;
      }).join('');
      return `<td style="padding:7px; border:1px solid #e2e8f0; background:#ffffff; vertical-align:middle; min-width:116px;">${cards}</td>`;
    }).join('');
    return `
      <tr>
        <td style="padding:12px;border:1px solid #e2e8f0;background:#f1f5f9;font-weight:700;font-size:12px;color:#1e293b;white-space:normal;text-align:center;width:90px;min-width:90px;vertical-align:middle;">${day}</td>
        ${cells}
      </tr>`;
  }).join('');

  const headerCells = PERIODS.map(p => `
    <th style="padding:10px 6px;background:#163E32;color:#DAF1DE;font-size:10px;font-weight:700;text-align:center;border:1px solid #235E47;white-space:nowrap;">
      ${p}<br><span style="font-weight:400;font-size:8px;color:#8EB399;">${PERIOD_TIMES[p]}</span>
    </th>`).join('');


  return `
    <div style="font-family:'Segoe UI',Arial,sans-serif;background:#ffffff;padding:20px;width:1160px;">
      <div style="margin-bottom:14px;">
        <h1 style="font-size:16px;font-weight:800;color:#051F20;margin:0 0 4px 0;letter-spacing:-0.03em;">6TH SEM TIMETABLE</h1>
        <p style="font-size:10px;color:#235E47;margin:0;">
          Core: <strong>${selectedCore}</strong> &nbsp;•&nbsp;
          Elective 1: <strong>${selectedPe1 || 'None'}</strong> &nbsp;•&nbsp;
          Elective 2: <strong>${selectedPe2 || 'Yet to come'}</strong>
        </p>
      </div>
      <div style="overflow:visible;">
        <table style="border-collapse:collapse;width:100%;table-layout:auto;">
          <thead>
            <tr>
              <th style="padding:8px 10px;background:#051F20;color:#DAF1DE;font-size:10px;font-weight:700;border:1px solid #163E32;width:80px;min-width:80px;">DAY</th>
              ${headerCells}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

export default function ExportActions({ targetId, fileName, selectedCore, selectedPe1, selectedPe2 }: ExportActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const generateCanvas = async () => {
    const html2canvas = (await import('html2canvas')).default;
    const timetable = buildMergedTimetable(selectedCore, selectedPe1, selectedPe2);
    const html = buildExportHTML(timetable, selectedCore, selectedPe1, selectedPe2);

    // Create a hidden off-screen container
    const container = document.createElement('div');
    container.innerHTML = html;
    container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;z-index:-1;';
    document.body.appendChild(container);

    const innerEl = container.firstElementChild as HTMLElement;
    const captureWidth = Math.max(1160, innerEl.scrollWidth);
    const canvas = await html2canvas(innerEl, {
      backgroundColor: '#ffffff',
      scale: 3,
      useCORS: true,
      logging: false,
      width: captureWidth,
      height: innerEl.scrollHeight,
    });

    document.body.removeChild(container);
    return canvas;
  };

  const downloadImage = async () => {
    setIsOpen(false);
    setIsExporting(true);
    try {
      const canvas = await generateCanvas();
      const link = document.createElement('a');
      link.download = `${fileName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error(e);
      alert('Failed to export image. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadPDF = async () => {
    setIsOpen(false);
    setIsExporting(true);
    try {
      const canvas = await generateCanvas();
      const { jsPDF } = await import('jspdf');
      const imgData = canvas.toDataURL('image/png');
      const aspect = canvas.width / canvas.height;

      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pW = pdf.internal.pageSize.getWidth();
      const pH = pdf.internal.pageSize.getHeight();

      let iW = pW, iH = pW / aspect;
      if (iH > pH) { iH = pH; iW = pH * aspect; }
      const xOff = (pW - iW) / 2, yOff = 0;

      pdf.addImage(imgData, 'PNG', xOff, yOff, iW, iH, undefined, 'FAST');
      pdf.save(`${fileName}.pdf`);
    } catch (e) {
      console.error(e);
      alert('Failed to export PDF. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setIsOpen(o => !o)}
        disabled={isExporting}
        className="btn btn-primary"
        style={{ gap: '0.6rem', minWidth: '260px', padding: '0.85rem 1.75rem' }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        {isExporting ? 'Exporting...' : 'Download Weekly Timetable'}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', marginLeft: 'auto' }}>
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: '100%',
          padding: '0.5rem', zIndex: 100, display: 'flex', flexDirection: 'column', gap: '0.4rem',
          background: 'rgba(11, 43, 38, 0.97)', border: '1px solid rgba(142,179,153,0.3)',
          borderRadius: 'var(--border-radius-md)', boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
        }}>
          <button onClick={downloadImage} className="btn btn-secondary"
            style={{ padding: '0.65rem 1rem', width: '100%', justifyContent: 'flex-start', fontSize: '0.9rem', background: 'transparent', border: 'none' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              style={{ marginRight: '0.6rem', color: '#8EB399' }}>
              <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
            PNG Image
          </button>
          <button onClick={downloadPDF} className="btn btn-secondary"
            style={{ padding: '0.65rem 1rem', width: '100%', justifyContent: 'flex-start', fontSize: '0.9rem', background: 'transparent', border: 'none' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              style={{ marginRight: '0.6rem', color: '#DAF1DE' }}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
            PDF Document
          </button>
        </div>
      )}
    </div>
  );
}
