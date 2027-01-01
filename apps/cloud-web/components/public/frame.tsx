import Link from 'next/link';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicNavigation } from './navigation';
import { roles } from '@/lib/public-content';
import { PRODUCT_NAME } from '@/lib/site-config';
import { MotionRuntime } from './motion-runtime';
import './public.css';
export function PublicFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site">
      <a className="public-skip" href="#main-content">
        Skip to content
      </a>
      <MotionRuntime />
      <PublicNavigation />
      {children}
      <footer className="public-footer">
        <div className="public-container public-footer-grid">
          <div>
            <Link className="public-brand" href="/">
              <span>
                <GraduationCap size={22} />
              </span>
              {PRODUCT_NAME}
            </Link>
            <p>
              Prepared in the cloud.
              <br />
              Delivered in your school.
              <br />
              Understood by families.
            </p>
          </div>
          <div>
            <h2>Explore</h2>
            <Link href="/features">Features</Link>
            <Link href="/how-it-works">How it works</Link>
            <Link href="/use-cases">Who it’s for</Link>
            <Link href="/#questions">Common questions</Link>
          </div>
          <div>
            <h2>Your workspace</h2>
            {roles.map((role) => (
              <Link href={role.route} key={role.route}>
                {role.name}
              </Link>
            ))}
          </div>
          <div>
            <h2>Taking an exam?</h2>
            <p>Use the school lab address provided by your invigilator.</p>
            <Link href="/how-it-works#step-4">
              See the exam-day workflow <ArrowRight size={14} />
            </Link>
          </div>
        </div>
        <div className="public-container public-footer-bottom">
          <span>
            © {new Date().getFullYear()} {PRODUCT_NAME}
          </span>
          <span>School assessment, from preparation to progress.</span>
        </div>
      </footer>
    </div>
  );
}
export function PublicCTA() {
  return (
    <section className="public-container public-cta">
      <div>
        <p className="public-eyebrow">A PLACE FOR EVERY PART OF EXAM DAY</p>
        <h2>One school. A more connected assessment journey.</h2>
        <p>Already have an account? Choose your workspace and pick up where you left off.</p>
      </div>
      <Button asChild size="lg">
        <Link href="/#workspaces">
          Find your workspace <ArrowRight size={17} />
        </Link>
      </Button>
    </section>
  );
}
