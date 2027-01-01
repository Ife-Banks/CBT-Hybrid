'use client';
import { useState } from 'react';
import {
  BookOpen,
  Check,
  CircleCheck,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import SpotlightCard from '@/components/ui/spotlight-card';
import { PRODUCT_NAME } from '@/lib/site-config';
const views = [
  {
    id: 'prepare',
    label: '01  Prepare',
    title: 'Your next assessment, taking shape.',
    subtitle: 'Select approved questions and organise your paper.',
    stats: [
      ['Subject', 'Mathematics'],
      ['Duration', '45 min'],
      ['Questions', '20'],
    ],
    columns: ['QUESTION', 'TYPE', 'STATUS'],
    rows: [
      ['Solve a linear equation', 'Single choice', 'Approved'],
      ['Explain your working', 'Essay', 'Approved'],
      ['Compare two fractions', 'Single choice', 'Approved'],
    ],
    caption: 'Teachers build papers from their school’s approved question bank.',
  },
  {
    id: 'review',
    label: '02  Review',
    title: 'Make room for teacher judgement.',
    subtitle: 'Review answers and complete essay marking.',
    stats: [
      ['Class', 'JSS 2'],
      ['Subject', 'Mathematics'],
      ['Result', 'In review'],
    ],
    columns: ['ANSWER', 'MARKING', 'STATUS'],
    rows: [
      ['Question 1', 'Objective', 'Scored'],
      ['Question 2', 'Teacher review', 'Essay'],
      ['Question 3', 'Objective', 'Scored'],
    ],
    caption: 'Objective scoring and manual essay marking feed into the result review.',
  },
  {
    id: 'share',
    label: '03  Share',
    title: 'A clearer picture for families.',
    subtitle: 'View released results for a linked child.',
    stats: [
      ['Student', 'Demo learner'],
      ['Class', 'JSS 2'],
      ['View', 'Released'],
    ],
    columns: ['SUBJECT', 'SCORE', 'STATUS'],
    rows: [
      ['Mathematics', '32 / 40', 'Released'],
      ['English Language', '34 / 40', 'Released'],
      ['Basic Science', '30 / 40', 'Released'],
    ],
    caption: 'Parents see released results for their linked children, with subject progress.',
  },
] as const;
export function ProductPreview() {
  const [active, setActive] = useState(0);
  const view = views[active]!;
  return (
    <div className="product-preview">
      <div className="preview-view-buttons" role="group" aria-label="Product walkthrough">
        {views.map((item, index) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <SpotlightCard
        className="product-preview-spotlight !rounded-[20px] !p-0 !shadow-none"
        theme="light"
        spotlightColor="rgba(36, 91, 223, 0.42)"
        intensity={0.12}
        spotlightSize={300}
        borderGlow={0.16}
        flare={false}
        grain={0}
      >
        <div className="preview-window">
          <div className="preview-window-bar">
            <span className="preview-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>
              {PRODUCT_NAME} / {view.id === 'share' ? 'Parent workspace' : 'Teacher workspace'}
            </span>
            <Badge variant="secondary">Illustrative preview</Badge>
          </div>
          <div className="preview-app">
            <aside aria-hidden="true" className="preview-sidebar">
              <GraduationCap size={25} />
              <span className="preview-nav-icon">
                <LayoutDashboard size={17} />
              </span>
              <span className="preview-nav-icon selected">
                <BookOpen size={17} />
              </span>
              <span className="preview-nav-icon">
                <Users size={17} />
              </span>
              <span className="preview-nav-icon">
                <ListChecks size={17} />
              </span>
            </aside>
            <div className="preview-app-main" aria-live="polite">
              <div className="preview-app-heading">
                <div>
                  <p>DEMONSTRATION SCHOOL</p>
                  <h3>{view.title}</h3>
                  <span>{view.subtitle}</span>
                </div>
                <span className="preview-check">
                  <CircleCheck size={21} />
                </span>
              </div>
              <div className="preview-stats">
                {view.stats.map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className="preview-table-scroll">
                <table>
                  <thead>
                    <tr>
                      {view.columns.map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((row) => (
                      <tr key={row[0]}>
                        <td>
                          <span className="preview-row-check">
                            <Check size={12} />
                          </span>
                          {row[0]}
                        </td>
                        <td>{row[1]}</td>
                        <td>
                          <span className="preview-status">{row[2]}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="preview-caption">{view.caption}</p>
            </div>
          </div>
        </div>
      </SpotlightCard>
      <p className="preview-disclaimer">
        Simplified interface · fictional data · no live school records
      </p>
    </div>
  );
}
