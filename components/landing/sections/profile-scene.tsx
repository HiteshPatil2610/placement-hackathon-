import type { CSSProperties } from 'react';
import ProductShot from '../product-shot';
import { PROFILE_OUTPUTS, PROFILE_SECTIONS, SCREENS } from '../landing-content';
import { Aurora, ChapterMark } from '../chapter-art';

/**
 * Section 04 — pinned. The real profile page stays put while the story moves
 * on: build it once, every section structured, then the one profile feeding
 * everything downstream.
 */
export default function ProfileScene() {
  return (
    <section
      className="lp-scene lp-profile"
      data-scene
      data-steps="3"
      aria-labelledby="profile-title"
    >
      <div className="lp-sticky lp-split lp-art-host">
        <Aurora tone="gold" />
        <ChapterMark number="02" label="Students" />
        <div className="lp-split-copy">
          <p className="lp-eyebrow">For students</p>
          <h2 id="profile-title" className="lp-h2">
            One student.
            <br />
            One verified profile.
          </h2>
          <ol className="lp-steps-text lp-steps-list">
            <li data-at="0">
              <strong>Build once.</strong> Personal details, academics from
              10th to your latest semester, skills, projects, experience,
              certifications and preferences.
            </li>
            <li data-at="1">
              <strong>Keep everything structured.</strong> Seven sections and
              one completion figure — no scattered documents to re-send.
            </li>
            <li data-at="2">
              <strong>Use it everywhere.</strong> The same verified profile
              decides eligibility and fills every application form.
            </li>
          </ol>
        </div>

        <div className="lp-split-visual">
          <ProductShot screen={SCREENS.studentProfile} />

          <ul className="lp-profile-sections" aria-label="Profile sections">
            {PROFILE_SECTIONS.map((section, index) => (
              <li key={section} style={{ '--i': index } as CSSProperties}>
                <i aria-hidden />
                {section}
              </li>
            ))}
          </ul>

          <div className="lp-profile-outputs">
            <span className="lp-output-root">Profile</span>
            {PROFILE_OUTPUTS.map((output, index) => (
              <span key={output} className="lp-output" style={{ '--i': index } as CSSProperties}>
                {output}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
