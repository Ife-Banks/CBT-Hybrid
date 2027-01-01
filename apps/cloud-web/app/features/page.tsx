import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PublicCTA, PublicFrame } from '@/components/public/frame';
import { ProductPreview } from '@/components/public/product-preview';
import { features } from '@/lib/public-content';
import { publicMetadata } from '@/lib/public-metadata';
import { PRELAUNCH_NOTICE, PRODUCT_NAME, SITE_MODE } from '@/lib/site-config';
export const metadata = publicMetadata(
  'Assessment tools for your whole school',
  `Explore question banks, exam planning, local delivery, essay marking, parent results, and school administration in ${PRODUCT_NAME}.`,
  '/features',
);
export default function FeaturesPage() {
  return (
    <PublicFrame>
      <main id="main-content">
        <section className="public-container public-inner-hero !mx-auto !w-full !max-w-[1200px] !px-6 !py-20 sm:!px-10 sm:!py-24 lg:!px-12">
          <p className="public-eyebrow">EXPLORE THE TOOLKIT</p>
          <h1>
            From a well-written question
            <br />
            to a well-understood result.
          </h1>
          <p>
            Connected tools for the people preparing, supervising, reviewing, and following school
            assessments.
          </p>
          {SITE_MODE === 'prelaunch' && (
            <p className="prelaunch-notice" role="note">
              {PRELAUNCH_NOTICE}
            </p>
          )}
        </section>
        <nav className="public-container public-category-nav !mx-auto !w-full !max-w-[1200px] !px-6 sm:!px-10 lg:!px-12" aria-label="Feature categories">
          {features.map((feature) => (
            <Link href={`#${feature.id}`} key={feature.id}>
              {feature.label}
            </Link>
          ))}
        </nav>
        <div className="public-container public-feature-details !mx-auto !w-full !max-w-[1200px] !px-6 sm:!px-10 lg:!px-12">
          {features.map((feature, index) => (
            <section id={feature.id} className="public-detail-row !grid !grid-cols-1 !items-start !gap-8 !py-12 md:!grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] md:!gap-14 md:!py-16" key={feature.id}>
              <div>
                <p className="public-eyebrow">
                  0{index + 1} / {feature.label.toUpperCase()}
                </p>
                <h2>{feature.title}</h2>
                <p>{feature.description}</p>
                <p className="public-maturity" aria-label={`Maturity: ${feature.maturity}`}>
                  {feature.maturity}
                </p>
                {feature.id === 'question-bank' && (
                  <p className="public-detail-note">
                    Current import code handles Word `.docx` and Excel `.xlsx` files, with row
                    review before valid questions are confirmed.
                  </p>
                )}
                <Link href="/how-it-works" className="public-text-link">
                  See it in the workflow <ArrowRight size={16} />
                </Link>
              </div>
              <div className="public-detail-panel">
                <p className="public-eyebrow">FOR {feature.role.toUpperCase()}</p>
                <ul className="public-check-list">
                  {feature.details.map((detail) => (
                    <li key={detail}>
                      <Check size={17} />
                      {detail}
                    </li>
                  ))}
                </ul>
                <div className="public-outcome">
                  <strong>What changes for your school</strong>
                  <p>{feature.benefit}</p>
                </div>
              </div>
            </section>
          ))}
        </div>
        <section className="public-container public-section public-feature-demo !mx-auto !grid !w-full !max-w-[1200px] !grid-cols-1 !gap-8 !px-6 !py-16 sm:!px-10 md:!grid-cols-2 lg:!px-12">
          <div>
            <p className="public-eyebrow">A CLOSER LOOK</p>
            <h2>
              Follow an assessment
              <br />
              through the workspaces.
            </h2>
            <p>
              Switch between preparation, marking, and parent results in this simplified, fictional
              example.
            </p>
          </div>
          <ProductPreview />
        </section>
        <PublicCTA />
      </main>
    </PublicFrame>
  );
}
