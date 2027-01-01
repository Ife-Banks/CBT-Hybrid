import Link from 'next/link';
import { ArrowUpRight, Check, Laptop } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicCTA, PublicFrame } from '@/components/public/frame';
import { roles } from '@/lib/public-content';
import { publicMetadata } from '@/lib/public-metadata';
import { PRODUCT_NAME } from '@/lib/site-config';
export const metadata = publicMetadata(
  'A workspace for every school role',
  `See the intended workflows for School Admins, teachers, parents, invigilators, and Platform Owners using ${PRODUCT_NAME}.`,
  '/use-cases',
);
export default function UseCasesPage() {
  return (
    <PublicFrame>
      <main id="main-content">
        <section className="public-container public-inner-hero !mx-auto !w-full !max-w-[1200px] !px-6 !py-20 sm:!px-10 sm:!py-24 lg:!px-12">
          <p className="public-eyebrow">BUILT AROUND PEOPLE</p>
          <h1>
            Different days.
            <br />
            Shared progress.
          </h1>
          <p>
            Practical examples of how the school team and families use their workspaces. These are
            illustrative scenarios, not customer case studies.
          </p>
        </section>
        <div className="public-container public-use-cases !mx-auto !w-full !max-w-[1200px] !px-6 sm:!px-10 lg:!px-12">
          {roles.map((role, index) => (
            <section key={role.route} className="public-use-case !grid !grid-cols-1 !gap-8 !py-12 md:!grid-cols-2 md:!gap-12 md:!py-16">
              <div>
                <span className="role-number">
                  0{index + 1} / {role.name.toUpperCase()}
                </span>
                <h2>{role.task}</h2>
                <p>{role.description}</p>
                <Button asChild>
                  <Link href={role.route}>
                    Open {role.name} workspace <ArrowUpRight size={16} />
                  </Link>
                </Button>
              </div>
              <div>
                <p className="public-eyebrow">AN EVERYDAY SCENARIO</p>
                <h3>{role.scenario}</h3>
                <ul className="public-check-list">
                  {role.steps.map((step) => (
                    <li key={step}>
                      <Check size={17} />
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
        <section id="exam-day" className="public-container public-onboarding-note !mx-auto !my-12 !w-[calc(100%-3rem)] !max-w-[1200px] sm:!my-16 sm:!w-[calc(100%-5rem)] lg:!w-[calc(100%-6rem)]">
          <Laptop size={30} />
          <h2>In the lab: students and invigilators</h2>
          <p>
            The intended flow has the invigilator check readiness and open a sitting. Students use
            the school-provided exam address and key. The platform is designed for the school server
            to serve prepared sittings over the local network.
          </p>
          <p>
            Keep the school server, lab network, and power available throughout the exam. Students
            do not enter an exam through the cloud portal links above.
          </p>
        </section>
        <PublicCTA />
      </main>
    </PublicFrame>
  );
}
