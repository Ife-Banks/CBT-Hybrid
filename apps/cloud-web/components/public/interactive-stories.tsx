'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Circle,
  Cloud,
  FileText,
  Laptop,
  LockKeyhole,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import Link from 'next/link';

const beats = [
  'Questions and a sitting are prepared in the cloud.',
  'The school team prepares the lab and local server.',
  'The invigilator checks the sitting in the local console.',
  'Students open the school-provided exam address.',
  'The student client presents the prepared questions.',
  'A connection interruption is shown in this simulation.',
  'The local exam example remains visible on screen.',
  'A sample answer changes to a submitted example state.',
  'Connectivity is restored in the simulation.',
  'The sync example waits for a real server response.',
  'The school team reviews results after they are available.',
];

export function HeroStickyNote() {
  const [open, setOpen] = useState(false);
  return (
    <div className={`desk-sticky ${open ? 'is-flipped' : ''}`}>
      <button
        type="button"
        className="sticky-flip"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <Check size={23} /> : <WifiOff size={23} />}
        <strong>
          {open ? (
            'Designed for the school network.'
          ) : (
            <>
              Internet taking
              <br />a break?
            </>
          )}
        </strong>
        <p>
          {open
            ? 'The school server, local network and power still need to be available. Full offline acceptance is not verified.'
            : 'Prepared sittings are designed for the school network.'}
        </p>
        <span>
          {open
            ? 'Illustrative explanation · tap to turn back'
            : 'Local network + power required · tap for details'}
        </span>
      </button>
      <Link href="#offline-story" className="sticky-story-link">
        See the illustrative walkthrough <ArrowRight size={15} />
      </Link>
      <noscript>
        <p className="sticky-noscript">
          The local network and power must be available in the lab; full offline acceptance is not
          verified.
        </p>
      </noscript>
    </div>
  );
}

export function QuestionImportPreview() {
  const [fixed, setFixed] = useState(false);
  const [replayed, setReplayed] = useState(0);
  return (
    <div className="import-preview" key={replayed}>
      <div className="import-preview-file">
        <FileText size={24} />
        <span>
          <strong>question-set.docx</strong>
          <small>Illustrative import preview</small>
        </span>
        <span className="import-file-drop">Drop zone</span>
      </div>
      <div className="import-preview-table" aria-label="Illustrative question import preview">
        <div>
          <span>01</span>
          <strong>Question text reviewed</strong>
          <Check size={16} />
        </div>
        <div className={fixed ? 'is-fixed' : 'is-warning'}>
          <span>02</span>
          <strong>{fixed ? 'Options checked' : 'Option needs a check'}</strong>
          <button type="button" onClick={() => setFixed((value) => !value)}>
            {fixed ? 'Undo' : 'Fix'} <Check size={15} />
          </button>
        </div>
        <div>
          <span>03</span>
          <strong>Mark value confirmed</strong>
          <Check size={16} />
        </div>
      </div>
      <div className="import-preview-bottom">
        <span>
          <strong>{fixed ? '40' : '39'}</strong> questions ready <small>Illustrative count</small>
        </span>
        <button
          type="button"
          onClick={() => {
            setFixed(false);
            setReplayed((value) => value + 1);
          }}
        >
          Replay
        </button>
      </div>
    </div>
  );
}

export function ProductVignettes() {
  const [packReady, setPackReady] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [child, setChild] = useState(0);
  return (
    <div className="product-vignettes">
      <article className="product-vignette vignette-lab">
        <div className="vignette-visual vignette-pack">
          <Laptop size={34} />
          <span className={`vignette-progress ${packReady ? 'is-ready' : ''}`} />
          <button
            type="button"
            aria-pressed={packReady}
            onClick={() => setPackReady((value) => !value)}
          >
            {packReady ? 'Pack example prepared' : 'Show pack example'}
          </button>
          {packReady && <span className="vignette-stamp">PACK EXAMPLE</span>}
        </div>
        <p className="desk-kicker">LOCAL DELIVERY</p>
        <h3>Prepared for the school network.</h3>
        <p>A school server and local network serve the prepared sitting in the lab.</p>
        <span className="vignette-label">
          Illustrative data · full offline acceptance not verified
        </span>
      </article>
      <article className="product-vignette vignette-review">
        <div className="vignette-visual vignette-results">
          <div>
            <span>Sample result</span>
            <b className="vignette-bar" />
          </div>
          <div>
            <span>Essay answer</span>
            <b className="vignette-bar short" />
          </div>
          <button
            type="button"
            aria-expanded={detailOpen}
            onClick={() => setDetailOpen((value) => !value)}
          >
            {detailOpen ? 'Close answer detail' : 'Open answer detail'}
          </button>
          {detailOpen && (
            <p className="vignette-detail">Teacher review · example answer · fictional score</p>
          )}
        </div>
        <p className="desk-kicker">TEACHER REVIEW</p>
        <h3>A score is only the start of the review.</h3>
        <p>Objective responses are scored; teachers manually mark essays for assigned courses.</p>
        <span className="vignette-label">Illustrative data · no student data</span>
      </article>
      <article className="product-vignette vignette-family">
        <div className="vignette-visual vignette-phone">
          <span>Linked child {child + 1}</span>
          <strong>Released result example</strong>
          <p>Subject progress · fictional view</p>
          <div className="vignette-child-switcher">
            {[0, 1].map((index) => (
              <button
                type="button"
                key={index}
                aria-pressed={child === index}
                onClick={() => setChild(index)}
              >
                Child {index + 1}
              </button>
            ))}
          </div>
        </div>
        <p className="desk-kicker">FAMILY ACCESS</p>
        <h3>Give families a clearer view of progress.</h3>
        <p>Parents see released results for linked children in their account.</p>
        <span className="vignette-label">Illustrative data · generic child labels</span>
      </article>
    </div>
  );
}

export function OfflineStory() {
  const [beat, setBeat] = useState(0);
  const [disconnected, setDisconnected] = useState(false);
  const [restarted, setRestarted] = useState(false);
  const [answer, setAnswer] = useState(false);
  const beatRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setBeat(Number((visible.target as HTMLElement).dataset.beat ?? 0));
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: [0, 0.25, 0.6] },
    );
    beatRefs.current.forEach((element) => element && observer.observe(element));
    return () => observer.disconnect();
  }, []);

  function disconnect() {
    setDisconnected(true);
    setRestarted(false);
  }
  function powerBlip() {
    setDisconnected(true);
    setRestarted(true);
  }
  function reconnect() {
    setDisconnected(false);
    setRestarted(false);
  }
  function reset() {
    setDisconnected(false);
    setRestarted(false);
    setAnswer(false);
    setBeat(0);
  }
  function goToBeat(next: number) {
    const safeIndex = Math.max(0, Math.min(beats.length - 1, next));
    setBeat(safeIndex);
    beatRefs.current[safeIndex]?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'center',
    });
  }

  return (
    <section className="offline-story" id="offline-story" aria-labelledby="offline-title">
      <div className="offline-story-heading">
        <p className="desk-kicker">A CLOSER LOOK AT EXAM DAY</p>
        <h2 id="offline-title">Cloud to prepare. Local for the sitting.</h2>
        <p>
          This is an illustrative walkthrough of the designed school-network workflow. Full offline
          acceptance and recovery have not been verified end to end.
        </p>
        <span className="illustrative-chip">Illustrative data · simulation only</span>
      </div>
      <div className="offline-story-layout">
        <ol className="offline-beats" aria-label="Exam-day sequence">
          {beats.map((text, index) => (
            <li
              key={text}
              id={`offline-beat-${index}`}
              ref={(element) => {
                beatRefs.current[index] = element;
              }}
              data-beat={index}
              className={beat === index ? 'is-current' : ''}
            >
              <span className="offline-beat-node" aria-hidden="true">
                {beat > index ? <Check size={16} /> : String(index + 1).padStart(2, '0')}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <aside className="offline-stage" aria-label="Illustrative local exam state">
          <div className="offline-stage-top">
            <span>
              <Laptop size={17} /> SCHOOL LAB · PC 12 · STEP {String(beat + 1).padStart(2, '0')}
            </span>
            <span className="illustrative-chip">DEMO</span>
          </div>
          <div className="offline-stage-screen">
            <div className="offline-stage-status">
              {disconnected ? <WifiOff size={17} /> : <Cloud size={17} />}
              <span>
                {disconnected ? 'Connection unavailable (simulated)' : 'Connected (simulated)'}
              </span>
            </div>
            <p className="offline-stage-question">Sample question 04</p>
            <strong>Which step would you take first?</strong>
            <button
              type="button"
              className={`offline-answer ${answer ? 'is-selected' : ''}`}
              onClick={() => setAnswer((value) => !value)}
              aria-pressed={answer}
            >
              {answer ? <Check size={17} /> : <Circle size={17} />} Select a sample response
            </button>
            <div className="offline-stage-status" aria-live="polite">
              {restarted ? <RotateCcw size={16} /> : <LockKeyhole size={16} />}
              <span>
                {restarted
                  ? 'Resume state shown (demo only)'
                  : answer
                    ? 'Sample response selected'
                    : 'No real exam data is used'}
              </span>
            </div>
          </div>
          <strong className="offline-controls-title">Pull the plug · simulation only</strong>
          <div className="offline-beat-controls" aria-label="Exam-day story controls">
            <button type="button" disabled={beat === 0} onClick={() => goToBeat(beat - 1)}>
              Previous step
            </button>
            <button
              type="button"
              disabled={beat === beats.length - 1}
              onClick={() => goToBeat(beat + 1)}
            >
              Next step
            </button>
            <a href="#review">Skip to result review</a>
          </div>
          <div className="offline-controls" aria-label="Connection simulation controls">
            <button type="button" onClick={disconnect} aria-pressed={disconnected}>
              Disconnect school internet
            </button>
            <button type="button" onClick={powerBlip}>
              Power blip on PC 12
            </button>
            <button type="button" onClick={reconnect} aria-pressed={!disconnected}>
              Reconnect
            </button>
            <button type="button" className="offline-reset" onClick={reset}>
              Reset demo
            </button>
          </div>
          <p className="offline-live" aria-live="polite">
            {disconnected
              ? restarted
                ? 'Simulation: connection unavailable; a resume example is displayed. No server is contacted.'
                : 'Simulation: connection unavailable. This does not verify that a real sitting continues.'
              : 'Simulation: connection available. No results are transmitted or synced.'}
          </p>
          <noscript>
            <p className="offline-noscript">
              This simulation needs JavaScript. The complete designed workflow and its verification
              boundary are listed beside this panel.
            </p>
          </noscript>
        </aside>
      </div>
    </section>
  );
}

const permissionColumns = ['School Admin', 'Teacher', 'Invigilator', 'Student', 'Parent'] as const;
const permissionRows = [
  {
    action: 'Build questions',
    reason: 'Teachers work within their assigned school courses.',
    cells: ['Can', 'Assigned only', 'Cannot', 'Cannot', 'Cannot'],
  },
  {
    action: 'Open a sitting',
    reason: 'Invigilators use the school-server console; cloud roles are separately scoped.',
    cells: ['Can', 'Assigned only', 'Local console', 'Cannot', 'Cannot'],
  },
  {
    action: 'See answer detail',
    reason:
      'Teacher result access is checked against assignment; parents receive released result views.',
    cells: ['Can', 'Assigned only', 'Cannot', 'Own sitting', 'Released summary only'],
  },
  {
    action: 'Release results',
    reason: 'Teachers are subject to school release policy and assignment checks.',
    cells: ['Can', 'Policy-limited', 'Cannot', 'Cannot', 'Cannot'],
  },
  {
    action: 'View a child’s result',
    reason:
      'Parent views require a linked child, permission on the guardianship, and released status.',
    cells: ['Can', 'Assigned only', 'Cannot', 'Cannot', 'Linked and released'],
  },
] as const;

export function PermissionMatrix() {
  const [viewAs, setViewAs] = useState<string>('Teacher');
  const [hoverRow, setHoverRow] = useState(0);
  const matrixRef = useRef<HTMLDivElement>(null);
  return (
    <section className="permission-section" aria-labelledby="permission-title">
      <div className="permission-heading">
        <div>
          <p className="desk-kicker">CLEAR ROLES. CONTROLLED RESULTS.</p>
          <h2 id="permission-title">Know who can see what.</h2>
          <p>
            Access depends on role, school assignment, linked-child permission, and result status.
          </p>
        </div>
        <fieldset className="permission-view">
          <legend>View as</legend>
          {['Teacher', 'Parent', 'Invigilator'].map((role) => (
            <button
              key={role}
              type="button"
              aria-pressed={viewAs === role}
              onClick={() => setViewAs(role)}
            >
              {role}
            </button>
          ))}
        </fieldset>
      </div>
      <p className="permission-note" aria-live="polite">
        {permissionRows[hoverRow]?.reason}
      </p>
      <div className="permission-table-wrap" ref={matrixRef}>
        <table className="permission-table">
          <thead>
            <tr>
              <th scope="col">Action</th>
              {permissionColumns.map((role) => (
                <th
                  scope="col"
                  key={role}
                  className={role === viewAs ? 'is-viewed-role' : ''}
                  onMouseEnter={() => setViewAs(role)}
                >
                  <button
                    type="button"
                    aria-pressed={role === viewAs}
                    onFocus={() => setViewAs(role)}
                    onClick={() => setViewAs(role)}
                  >
                    {role}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissionRows.map((row, rowIndex) => (
              <tr
                key={row.action}
                tabIndex={0}
                onMouseEnter={() => setHoverRow(rowIndex)}
                onFocus={() => setHoverRow(rowIndex)}
              >
                <th scope="row">{row.action}</th>
                {row.cells.map((permission, index) => (
                  <td
                    key={permissionColumns[index]}
                    className={permissionColumns[index] === viewAs ? 'is-viewed-role' : ''}
                    onMouseEnter={() => setViewAs(permissionColumns[index]!)}
                  >
                    <span
                      className={`permission-value ${permission === 'Cannot' ? 'is-no' : 'is-yes'}`}
                    >
                      {permission === 'Cannot' ? <LockKeyhole size={16} /> : <Check size={16} />}
                      {permission}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="permission-source">
        Based on `ROLE_ABILITIES`, results authorization, parent guardianship checks, and the
        school-server console. Teacher release is policy-limited.
      </p>
      <noscript>
        <p className="permission-noscript">
          The “View as” control requires JavaScript; every role’s permissions remain listed in the
          table or role cards.
        </p>
      </noscript>
      <div className="permission-mobile">
        {permissionColumns.map((role) => (
          <article className={viewAs === role ? 'is-viewed-role' : ''} key={role}>
            <h3>{role}</h3>
            <ul>
              {permissionRows.map((row) => (
                <li key={row.action}>
                  <span>{row.action}</span>
                  <strong>{row.cells[permissionColumns.indexOf(role)]}</strong>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
