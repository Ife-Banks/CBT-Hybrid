import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicFrame } from '@/components/public/frame';
import { ExamExperience, WorkspacePicker } from '@/components/public/experience';
import {
  HeroStickyNote,
  OfflineStory,
  PermissionMatrix,
  ProductVignettes,
  QuestionImportPreview,
} from '@/components/public/interactive-stories';
import { faqs } from '@/lib/public-content';
import { publicMetadata } from '@/lib/public-metadata';
import { PRELAUNCH_NOTICE, PRODUCT_NAME, SITE_MODE } from '@/lib/site-config';

export const metadata = publicMetadata(
  'A clear plan for school exam day',
  'Prepare assessments, organise a school lab sitting, review results, and share them with families when ready.',
  '/',
);

export default function HomePage() {
  return (
    <PublicFrame>
      <main id="main-content" className="editorial-home">
        <section className="desk-hero public-container !mx-auto !grid !w-[calc(100%-clamp(40px,8vw,150px))] !max-w-[1600px] !min-h-[680px] !grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] !items-center !gap-[clamp(34px,4vw,72px)] !py-[104px] max-[1100px]:max-[901px]:!min-h-[610px] max-[1100px]:max-[901px]:!w-[calc(100%-64px)] max-[1100px]:max-[901px]:!grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] max-[1100px]:max-[901px]:!gap-[30px] max-[1100px]:max-[901px]:!py-20 max-[900px]:!w-[calc(100%-48px)] max-[900px]:!min-h-0 max-[900px]:!grid-cols-1 max-[900px]:!gap-8 max-[900px]:!py-16 max-[600px]:!w-[calc(100%-36px)] max-[600px]:!gap-[22px] max-[600px]:!py-[46px]">
          <div className="desk-hero-copy !max-w-[680px] max-[900px]:!max-w-[660px]">
            <p className="desk-kicker !mb-[30px] !text-[15px] !tracking-[0.13em] !text-[#496888] max-[600px]:!mb-5 max-[600px]:!text-xs">
              SCHOOL ASSESSMENTS, FROM START TO FINISH
            </p>
            <h1 className="!mb-7 !max-w-[700px] !font-serif !text-[clamp(58px,5.1vw,92px)] !font-normal !leading-[1.02] !tracking-[-0.055em] max-[1100px]:max-[901px]:!text-[clamp(54px,6vw,68px)] max-[900px]:!text-[clamp(54px,9vw,76px)] max-[600px]:!text-[clamp(46px,12.5vw,62px)] max-[600px]:!leading-[1.04] max-[360px]:!text-[40px]">
              <span className="hero-headline-line">A clear plan</span>
              <br />
              <span className="hero-headline-line">for exam day.</span>
              <br />
              <em className="!font-serif !font-normal !italic !text-[#245bdf]">
                <span className="hero-headline-line">For your school.</span>
              </em>
            </h1>
            <p className="desk-intro !mb-[30px] !max-w-[590px] !text-[clamp(18px,1.35vw,22px)] !leading-[1.65] !text-[#526b86] max-[600px]:!text-[17px] max-[600px]:!leading-[1.6]">
              Prepare assessments in the cloud, get the school lab ready, and bring results back for
              teacher review and family access.
            </p>
            <div className="public-actions">
              <Button asChild size="lg">
                <Link href="#workspaces">
                  Choose your workspace <ArrowUpRight size={18} />
                </Link>
              </Button>
              <Link className="public-text-link" href="#try-it">
                Explore the demo <ArrowRight size={17} />
              </Link>
            </div>
            <p className="desk-footnote !mt-[22px] !text-sm !text-[#536983]">
              For School Admins, teachers, invigilators, students, and parents.
            </p>
          </div>
          <div
            className="desk-composition !min-h-[620px] !w-full !px-[18px] !pt-[26px] !pb-[72px] !pr-[42px] max-[1100px]:max-[901px]:!min-h-[535px] max-[1100px]:max-[901px]:!pr-[25px] max-[900px]:!mx-auto max-[900px]:!max-w-[700px] max-[900px]:!min-h-[600px] max-[600px]:!min-h-[490px] max-[600px]:!px-1 max-[600px]:!pt-3 max-[600px]:!pb-[55px] max-[600px]:!pr-5"
            aria-label="Illustration of a prepared school assessment"
          >
            <span className="desk-margin-label !mb-[22px] !text-[13px] !tracking-[0.14em] !text-[#627a98] max-[600px]:!mb-[13px] max-[600px]:!text-xs">
              A LITTLE MORE ORDER. A LOT MORE FOCUS.
            </span>
            <div className="desk-paper !border-[#d5e1f1] !bg-white !p-[clamp(28px,3.2vw,52px)] !shadow-[8px_10px_0_#edf3fc,9px_11px_0_#d8e3f1,20px_25px_35px_#17365d12] !rotate-[-3.2deg] max-[1100px]:max-[901px]:!p-[27px] max-[600px]:!px-[19px] max-[600px]:!py-[22px]">
              <div className="paper-heading">
                <GraduationCap size={25} />
                <span>
                  {PRODUCT_NAME.toUpperCase()}
                  <br />
                  <small className="!text-xs !text-[#526b86]">THE ASSESSMENT NOTEBOOK</small>
                </span>
                <span className="paper-edition">No. 01</span>
              </div>
              <p className="paper-term !mt-[38px] !mb-4 !text-xs !text-[#627997] max-[600px]:!mt-[25px]">
                A SCHOOL ASSESSMENT WORKFLOW
              </p>
              <h2 className="paper-title !mb-[22px] !text-[clamp(42px,3.6vw,64px)] !leading-[1.08] max-[1100px]:max-[901px]:!text-[clamp(39px,4.2vw,48px)] max-[600px]:!text-[clamp(34px,9vw,44px)]">
                Ready for
                <br />
                the next chapter.
              </h2>
              <div className="paper-rule !border-[#245bdf]" />
              {[
                ['Prepare a good paper.', 'Questions worth asking.'],
                ['Give every answer space.', 'Objective questions and essays.'],
                ['See how they’re growing.', 'Reviewed results, shared with care.'],
              ].map(([title, copy], index) => (
                <div
                  className="paper-task !gap-[17px] !border-[#e5ebf3] !py-4 max-[600px]:!gap-[10px] max-[600px]:!py-[13px]"
                  key={title}
                >
                  <span>0{index + 1}</span>
                  <div>
                    <strong className="!text-base max-[600px]:!text-[13px]">{title}</strong>
                    <p className="!text-sm max-[600px]:!text-xs">{copy}</p>
                  </div>
                  <Check />
                </div>
              ))}
              <div className="paper-bottom !mt-5 !text-xs">
                PREPARE. TEACH. UNDERSTAND.<span>↗</span>
              </div>
            </div>
            <HeroStickyNote />
            <div className="desk-pencil" aria-hidden="true" />
            <a
              className="hero-scroll-cue"
              href="#workspaces"
              aria-label="Scroll to choose a workspace"
            >
              <span />
              Scroll to explore
            </a>
          </div>
        </section>
        {SITE_MODE === 'prelaunch' && (
          <p className="public-container prelaunch-notice" role="note">
            {PRELAUNCH_NOTICE}
          </p>
        )}

        <section id="workspaces" className="desk-workspaces">
          <div className="public-container">
            <div className="desk-workspace-heading">
              <p className="desk-kicker">CHOOSE YOUR WORKSPACE</p>
              <h2>
                Your school.
                <br />
                <em>Your place in it.</em>
              </h2>
              <p>
                Already part of the School CBT Platform? Choose your workspace.
                <br />
                New school accounts are set up through managed onboarding.
              </p>
            </div>
            <WorkspacePicker />
            <p className="desk-student-note">
              <GraduationCap size={20} /> Taking an exam? Use the local address provided by your
              school. <Link href="/use-cases#exam-day">Exam-day guide ↗</Link>
            </p>
          </div>
        </section>

        <section className="question-story public-container" id="prepare">
          <div className="question-story-heading">
            <p className="desk-kicker">01 / BEFORE THE BELL</p>
            <h2>
              A good exam starts
              <br />
              with <em>your teachers.</em>
            </h2>
            <p>
              Keep the questions you’ve worked hard to write. Build your next paper from an approved
              subject bank, set the instructions, and prepare it for the right classes.
            </p>
            <Link className="public-text-link" href="/features#question-bank">
              Explore question banks &amp; exam planning <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="question-story-preview">
            <QuestionImportPreview />
            <p className="margin-note">Check the preview before anything is added.</p>
          </div>
        </section>

        <section className="capability-showcase" aria-labelledby="capabilities-title">
          <div className="public-container">
            <div className="capability-showcase-heading">
              <p className="desk-kicker">THE WORK AROUND AN EXAM</p>
              <h2 id="capabilities-title">Every part has a place.</h2>
              <Link className="public-text-link" href="/features">
                See all platform features <ArrowRight size={16} />
              </Link>
            </div>
            <ProductVignettes />
          </div>
        </section>

        <OfflineStory />

        <section className="review-showcase" id="review">
          <div className="review-showcase-heading public-container">
            <p className="desk-kicker">03 / BEYOND THE SCORE</p>
            <h2>
              Every result
              <br />
              has <em>a story.</em>
            </h2>
            <p>
              Mark essay answers. Review the scores. Then release results for parents to see how
              their children are doing.
            </p>
            <p>
              Teachers work with their assigned courses. Families see their linked children’s
              released results.
            </p>
          </div>
          <div className="review-demo-wrap public-container" id="try-it">
            <ExamExperience />
          </div>
        </section>

        <div className="public-container">
          <PermissionMatrix />
        </div>

        <section id="questions" className="public-container public-section public-faq">
          <div>
            <p className="desk-kicker">THE PRACTICAL DETAILS</p>
            <h2>
              A few things
              <br />
              <em>you might ask.</em>
            </h2>
            <p>Clear answers before you get started.</p>
          </div>
          <div>
            {faqs.map((faq) => (
              <details key={faq.question}>
                <summary>
                  {faq.question}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
            <noscript>
              <div className="faq-noscript">
                <p>FAQ answers (JavaScript-free):</p>
                {faqs.map((faq) => (
                  <p key={faq.question}>
                    <strong>{faq.question}</strong>
                    <br />
                    {faq.answer}
                  </p>
                ))}
              </div>
            </noscript>
          </div>
        </section>

        <section className="closing-band">
          <div className="public-container closing-band-inner">
            <div className="closing-notebook" aria-hidden="true">
              <GraduationCap size={25} />
              <span>EXAM DAY, PLANNED.</span>
              <Check size={20} />
            </div>
            <div>
              <p className="desk-kicker">A PLACE FOR EVERY PART OF EXAM DAY</p>
              <h2>
                One school.
                <br />
                <em>A connected assessment journey.</em>
              </h2>
              <p>Already have an account? Choose your workspace and pick up where you left off.</p>
            </div>
            <div className="closing-actions">
              <Button asChild size="lg">
                <Link href="#workspaces">
                  Choose your workspace <ArrowUpRight size={18} />
                </Link>
              </Button>
              <Link className="public-text-link" href="/features">
                Explore all features <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </PublicFrame>
  );
}
