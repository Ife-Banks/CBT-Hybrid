'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  RotateCcw,
  Wifi,
  WifiOff,
  BookOpen,
  LockKeyhole,
  Laptop,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { roles } from '@/lib/public-content';
import { PRODUCT_NAME } from '@/lib/site-config';
import {
  ArrowDown,
  BookOpenCheck,
  ClipboardList,
  ShieldCheck,
  Users,
} from 'lucide-react';

const sampleQuestions = [
  'Solve a simple equation',
  'Compare two fractions',
  'Explain your working',
];
const stages = ['Prepare', 'Try an exam', 'Review'];

export function ExamExperience() {
  const [stage, setStage] = useState(0);
  const [questions, setQuestions] = useState([true, true, false]);
  const [answer, setAnswer] = useState('');
  const [offline, setOffline] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [released, setReleased] = useState(false);
  const [layout, setLayout] = useState<'primary' | 'secondary'>('primary');
  const [timer, setTimer] = useState(12);
  const [showDetail, setShowDetail] = useState(false);
  const count = questions.filter(Boolean).length;
  useEffect(() => {
    if (stage !== 1 || timer <= 0) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setTimer((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, timer]);
  function reset() {
    setStage(0);
    setQuestions([true, true, false]);
    setAnswer('');
    setOffline(false);
    setSubmitted(false);
    setReleased(false);
    setLayout('primary');
    setTimer(12);
    setShowDetail(false);
  }
  return (
    <div className="experience">
      <div className="experience-top">
        <span className="experience-logo">
          <BookOpen size={17} /> {PRODUCT_NAME}
        </span>
        <span className="experience-demo">Interactive demo</span>
      </div>
      <div className="experience-tabs" role="tablist" aria-label="Explore the assessment workflow">
        {stages.map((label, index) => (
          <button
            type="button"
            key={label}
            role="tab"
            aria-selected={stage === index}
            aria-controls="experience-panel"
            id={`experience-tab-${index}`}
            tabIndex={stage === index ? 0 : -1}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                event.preventDefault();
                const next =
                  (stage + (event.key === 'ArrowRight' ? 1 : -1) + stages.length) % stages.length;
                setStage(next);
                document.getElementById(`experience-tab-${next}`)?.focus();
              }
            }}
            onClick={() => setStage(index)}
          >
            <span>0{index + 1}</span>
            {label}
          </button>
        ))}
      </div>
      <div
        className="experience-body"
        id="experience-panel"
        role="tabpanel"
        aria-labelledby={`experience-tab-${stage}`}
        key={stage}
      >
        {stage === 0 && (
          <>
            <div className="experience-label">
              TEACHER WORKSPACE <span>MATHEMATICS</span>
            </div>
            <h2>Start with a good question.</h2>
            <p>Select a few questions for your sample paper.</p>
            <fieldset className="experience-questions">
              <legend className="sr-only">Sample questions</legend>
              {sampleQuestions.map((question, index) => (
                <label key={question} className={questions[index] ? 'is-selected' : ''}>
                  <input
                    type="checkbox"
                    checked={questions[index]}
                    onChange={() =>
                      setQuestions((current) =>
                        current.map((checked, i) => (i === index ? !checked : checked)),
                      )
                    }
                  />
                  <span>
                    <strong>{question}</strong>
                    <small>
                      {index === 2 ? 'Essay · teacher marked' : 'Objective · automatically scored'}
                    </small>
                  </span>
                  <span className="experience-points">
                    {index === 2 ? '5' : '1'} mark{index === 2 ? 's' : ''}
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="experience-action">
              <span aria-live="polite">
                {count} question{count === 1 ? '' : 's'} selected
              </span>
              <Button disabled={!count} onClick={() => setStage(1)}>
                Try a sample question <ArrowRight size={16} />
              </Button>
            </div>
          </>
        )}
        {stage === 1 && (
          <>
            <div className="experience-label">
              STUDENT EXPERIENCE <span>SAMPLE QUESTION</span>
            </div>
            <h2>A little room to think.</h2>
            <p>
              Solve the equation: <strong>2x + 4 = 10</strong>
            </p>
            <div className="sample-exam-meta">
              <span aria-live="polite">Demo timer · 00:{String(timer).padStart(2, '0')}</span>
              <span className="sample-navigator">
                <i className="is-done" />
                <i className={answer ? 'is-done' : ''} />
                <i />
              </span>
              <span>{answer ? 'Answer selected · demo only' : 'Sample sitting'}</span>
            </div>
            <div className="sample-layout-switch" role="group" aria-label="Sample question layout">
              <button
                type="button"
                aria-pressed={layout === 'primary'}
                onClick={() => setLayout('primary')}
              >
                Primary
              </button>
              <button
                type="button"
                aria-pressed={layout === 'secondary'}
                onClick={() => setLayout('secondary')}
              >
                Secondary
              </button>
            </div>
            <fieldset className={`experience-answers is-${layout}`}>
              <legend className="sr-only">Choose the value of x</legend>
              {['2', '3', '5', '7'].map((value, index) => (
                <label key={value} className={answer === value ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="sample-answer"
                    value={value}
                    checked={answer === value}
                    onChange={() => {
                      setAnswer(value);
                      setSubmitted(false);
                      setReleased(false);
                    }}
                  />
                  <span>{String.fromCharCode(65 + index)}</span>
                  <strong>x = {value}</strong>
                  {answer === value && <Check size={16} />}
                </label>
              ))}
            </fieldset>
            <button
              type="button"
              className="experience-connection"
              aria-pressed={offline}
              onClick={() => setOffline(!offline)}
            >
              {offline ? <WifiOff size={17} /> : <Wifi size={17} />}
              <span>
                {offline
                  ? 'Connection interruption simulated.'
                  : 'Simulate a connection interruption.'}
                <small>
                  {offline
                    ? 'Demo state only · no server or network connection is made'
                    : 'This changes the demo display only; it does not test an exam server'}
                </small>
              </span>
              <span className={`experience-switch ${offline ? 'is-on' : ''}`} aria-hidden="true" />
            </button>
            <div className="experience-action">
              <span>{answer ? 'Answer selected' : 'Choose an answer'}</span>
              <Button
                disabled={!answer}
                onClick={() => {
                  setSubmitted(true);
                  setStage(2);
                }}
              >
                Submit demo answer <ArrowRight size={16} />
              </Button>
            </div>
          </>
        )}
        {stage === 2 && (
          <>
            <div className="experience-label">
              RESULT REVIEW <span>{released ? 'RELEASED' : 'PRIVATE DRAFT'}</span>
            </div>
            <h2>Review. Then share.</h2>
            <p>A result stays private until an authorised user releases it.</p>
            {submitted ? (
              <div className="experience-result">
                <span>Sample objective score</span>
                <strong>
                  {answer === '3' ? '1' : '0'} <small>/ 1</small>
                </strong>
                <div className="demo-score-bar">
                  <span style={{ width: answer === '3' ? '100%' : '0%' }} />
                </div>
                <button
                  className="demo-detail-toggle"
                  type="button"
                  aria-expanded={showDetail}
                  onClick={() => setShowDetail((value) => !value)}
                >
                  {showDetail ? 'Hide question detail' : 'Open question detail'}
                </button>
                {showDetail && (
                  <p className="demo-question-detail">
                    Sample question · objective answer · fictional result only.
                  </p>
                )}
                <p>
                  {answer === '3'
                    ? 'Correct. Subtract 4, then divide by 2: x = 3.'
                    : 'The correct answer is x = 3. Subtract 4, then divide by 2.'}
                </p>
              </div>
            ) : (
              <div className="experience-empty">
                <BookOpen size={26} />
                <p>Try the sample question first to see your result here.</p>
                <Button variant="outline" onClick={() => setStage(1)}>
                  Try the question <ArrowRight size={16} />
                </Button>
              </div>
            )}
            <div className="experience-release" aria-live="polite">
              {released ? <CheckCircle2 size={19} /> : <LockKeyhole size={19} />}
              <span>
                {released
                  ? 'Visible to the linked parent in this demo.'
                  : 'The parent view cannot see this draft.'}
              </span>
            </div>
            <div className="experience-action">
              <button type="button" className="experience-reset" onClick={reset}>
                <RotateCcw size={14} /> Start again
              </button>
              <Button disabled={!submitted || released} onClick={() => setReleased(true)}>
                {released ? 'Demo result released' : 'Release demo result'}
                {released ? <Check size={16} /> : <ArrowRight size={16} />}
              </Button>
            </div>
          </>
        )}
      </div>
      <div className="experience-footer">
        <span className="experience-dot" />
        Illustrative data · fictional answers · nothing saved or sent.
      </div>
      <noscript>
        <div className="experience-noscript">
          <p>The interactive demo needs JavaScript. Its stages are:</p>
          <ol>
            <li>Prepare a sample question set.</li>
            <li>Try an illustrative student question.</li>
            <li>Review a fictional result.</li>
          </ol>
        </div>
      </noscript>
    </div>
  );
}

export function WorkspacePicker() {
  const [active, setActive] = useState(0);
  const options = [
    ...roles.filter((role) => role.name !== 'Platform Owner').map((role) => ({
      name: role.name,
      task: role.task,
      description: role.description,
      steps: role.steps,
      href: role.route,
      cta: `Continue as ${role.name}`,
      note: 'Use the account provided for your role.',
    })),
    {
      name: 'Invigilator',
      task: 'Keep the sitting organised.',
      description: 'Use the school server console to prepare and supervise an exam sitting.',
      steps: [
        'Check the prepared sitting on the school server.',
        'Open and supervise the sitting in the lab.',
        'Use the local console to respond to session needs.',
      ],
      href: '/use-cases#exam-day',
      cta: 'See the exam-day workflow',
      note: 'Invigilator access is on the school server, not this cloud website.',
    },
    {
      name: 'Student',
      task: 'Focus on the questions.',
      description:
        'Use the exam address and sitting details supplied by your school in its computer lab.',
      steps: [
        'Open the local exam address at your assigned computer.',
        'Enter the student code and sitting key.',
        'Answer, review and submit the prepared exam.',
      ],
      href: '/use-cases#exam-day',
      cta: 'What to expect on exam day',
      note: 'Students use the local exam client; there is no student cloud portal.',
    },
  ];
  const role = options[active]!;
  const icons = [ShieldCheck, BookOpenCheck, Users, ClipboardList, Laptop];
  function moveTab(event: React.KeyboardEvent<HTMLButtonElement>, direction: -1 | 1) {
    event.preventDefault();
    const next = (active + direction + options.length) % options.length;
    setActive(next);
    document.getElementById(`workspace-tab-${next}`)?.focus();
  }
  return (
    <div className="workspace-picker">
      <div
        className="workspace-options"
        role="tablist"
        aria-label="Choose your workspace"
        aria-orientation="horizontal"
        style={{ '--active-index': active, '--workspace-tab-count': options.length } as React.CSSProperties}
      >
        <span className="workspace-tab-indicator" aria-hidden="true" />
        {options.map((item, index) => (
          <button
            type="button"
            key={item.name}
            role="tab"
            id={`workspace-tab-${index}`}
            aria-controls="workspace-panel"
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') moveTab(event, 1);
              if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') moveTab(event, -1);
              if (event.key === 'Home') {
                event.preventDefault();
                setActive(0);
                document.getElementById('workspace-tab-0')?.focus();
              }
              if (event.key === 'End') {
                event.preventDefault();
                setActive(options.length - 1);
                document.getElementById(`workspace-tab-${options.length - 1}`)?.focus();
              }
            }}
            onClick={() => setActive(index)}
          >
            {(() => {
              const Icon = icons[index];
              return Icon ? <Icon size={18} aria-hidden="true" /> : null;
            })()}
            {item.name}
          </button>
        ))}
      </div>
      <div
        className="workspace-detail"
        role="tabpanel"
        id="workspace-panel"
        aria-labelledby={`workspace-tab-${active}`}
        tabIndex={0}
        key={role.name}
      >
        <div className="workspace-detail-copy">
          <p className="desk-kicker">YOUR {role.name.toUpperCase()} WORKSPACE</p>
          <h3>{role.task}</h3>
          <p>{role.description}</p>
          <ul>
            {role.steps.map((step) => (
              <li key={step}>
                <Check size={17} />
                {step}
              </li>
            ))}
          </ul>
          <Button asChild size="lg">
            <Link href={role.href}>
              {role.cta} <ArrowUpRight size={17} />
            </Link>
          </Button>
          <small>{role.note}</small>
        </div>
        <div
          className={`workspace-mini-preview preview-${role.name.toLowerCase().replaceAll(' ', '-')}`}
          aria-label={`${role.name} illustrative workspace preview`}
        >
          <div className="mini-preview-top">
            <span />
            <span />
            <span />
          </div>
          <div className="mini-preview-title">
            <span>{role.name} workspace</span>
            <Check size={16} />
          </div>
          {role.name === 'School Admin' && (
            <div className="mini-preview-admin">
              <span>Classes</span>
              <strong>8</strong>
              <i />
              <i />
            </div>
          )}
          {role.name === 'Teacher' && (
            <div className="mini-preview-list">
              <b>Question bank</b>
              <span>Fractions and ratios</span>
              <span>Short response · 5 marks</span>
              <span>Ready to review</span>
            </div>
          )}
          {role.name === 'Parent' && (
            <div className="mini-preview-phone">
              <b>Linked child</b>
              <strong>Student profile</strong>
              <span>Released results · 3</span>
            </div>
          )}
          {role.name === 'Platform Owner' && (
            <div className="mini-preview-list">
              <b>School workspaces</b>
              <span>Active connection</span>
              <span>Invitation status</span>
              <span>Server overview</span>
            </div>
          )}
          {role.name === 'Invigilator' && (
            <div className="mini-preview-seats">
              {Array.from({ length: 8 }, (_, index) => (
                <span key={index}>{String(index + 1).padStart(2, '0')}</span>
              ))}
            </div>
          )}
          {role.name === 'Student' && (
            <div className="mini-preview-code">
              <b>School exam client</b>
              <span>Enter school-provided details</span>
              <span className="mini-code-block">••••••</span>
            </div>
          )}
          <span className="mini-preview-caption">Illustrative data</span>
        </div>
      </div>
      <noscript>
        <p className="workspace-noscript">
          Choose from the links below; each role page is available directly.
        </p>
        <ul className="workspace-noscript-links">
          {options.map((item) => (
            <li key={item.name}>
              <Link href={item.href}>{item.name}</Link>
            </li>
          ))}
        </ul>
      </noscript>
      <a className="workspace-scroll-cue" href="#prepare">
        <ArrowDown size={16} /> Follow the assessment story
      </a>
    </div>
  );
}
