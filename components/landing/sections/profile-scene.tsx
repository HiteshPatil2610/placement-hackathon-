import { PROFILE_SECTIONS } from '../landing-content';
import { ChapterMark } from '../chapter-art';

/**
 * The profile builds as the pinned chapter advances through three scroll
 * beats. Where the layout stacks and cannot pin, the beats follow the profile
 * card coming into view (`data-scene-pass`).
 */
export default function ProfileScene() {
  return (
    <section
      className="lp-scene lp-profile lp-profile-film"
      data-scene
      data-steps="3"
      data-scene-pass=".lp-profile-film-interface"
      aria-labelledby="profile-title"
    >
      <div className="lp-sticky lp-profile-film-stage">
        <ChapterMark number="02" label="Students" />

        <div className="lp-profile-film-copy">
          <p className="lp-profile-film-eyebrow">For students</p>
          <h2 id="profile-title">
            <span className="lp-profile-film-line-1">One profile.</span>
            <br />
            <span className="lp-profile-film-line-2">Seven sections.</span>
            <br />
            <span className="lp-profile-film-ready">Ready to apply.</span>
          </h2>
          <div className="lp-profile-film-narrative">
            <p data-at="0">Start with the essentials. Your story has one home from day one.</p>
            <p data-at="1">Add academics, skills and work. Watch your profile take shape.</p>
            <p data-at="2">When it is ready, the same profile moves with every application.</p>
          </div>
          <div className="lp-profile-film-meter" aria-hidden="true">
            <span className="lp-profile-film-meter-line" />
            <span className="lp-profile-film-meter-count lp-profile-film-count-0">01 / 03</span>
            <span className="lp-profile-film-meter-count lp-profile-film-count-1">02 / 03</span>
            <span className="lp-profile-film-meter-count lp-profile-film-count-2">03 / 03</span>
          </div>
        </div>

        <div className="lp-profile-film-visual" aria-label="Illustration of a student profile filling across seven sections">
          <span className="lp-profile-film-backword" aria-hidden="true">PROFILE</span>
          <span className="lp-profile-film-orbit" aria-hidden="true" />
          <div className="lp-profile-film-interface">
            <div className="lp-profile-film-rail">
              <span className="lp-profile-film-rail-title">MY PROFILE</span>
              <ol aria-label="Profile sections">
                {PROFILE_SECTIONS.map((section, index) => (
                  <li key={section} className={`lp-profile-film-section lp-profile-film-section-${index}`}>
                    <span className="lp-profile-film-section-dot" aria-hidden="true" />
                    <span>{section}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="lp-profile-film-page">
              <div className="lp-profile-film-page-head">
                <span className="lp-profile-film-avatar" aria-hidden="true">AS</span>
                <div>
                  <strong>Aditi Sharma</strong>
                  <span>Computer Engineering · 4th year</span>
                </div>
                <span className="lp-profile-film-page-symbol" aria-hidden="true">✦</span>
              </div>

              <div className="lp-profile-film-page-body">
                <div className="lp-profile-film-fields">
                  <div className="lp-profile-film-field">
                    <span>ACADEMICS</span>
                    <strong>Computer Engineering</strong>
                    <small>Class of 2027 · CGPA 8.4</small>
                  </div>
                  <div className="lp-profile-film-field lp-profile-film-reveal-1">
                    <span>SKILLS</span>
                    <strong>Python · React · SQL</strong>
                  </div>
                  <div className="lp-profile-film-field lp-profile-film-reveal-2">
                    <span>PROJECTS</span>
                    <strong>Campus event app · Sales forecasting</strong>
                  </div>
                </div>

                <div className="lp-profile-film-progress" aria-hidden="true">
                  <svg viewBox="0 0 120 120" focusable="false">
                    <circle className="lp-profile-film-ring-track" cx="60" cy="60" r="48" />
                    <circle className="lp-profile-film-ring-fill" cx="60" cy="60" r="48" />
                  </svg>
                  <div className="lp-profile-film-progress-number">
                    <strong className="lp-profile-film-percent-0">0<span>%</span></strong>
                    <strong className="lp-profile-film-percent-1">64<span>%</span></strong>
                    <strong className="lp-profile-film-percent-2">100<span>%</span></strong>
                    <small>PROFILE COMPLETION</small>
                  </div>
                </div>
              </div>

              <div className="lp-profile-film-page-foot">
                <span className="lp-profile-film-status lp-profile-film-status-0">Your profile starts here</span>
                <span className="lp-profile-film-status lp-profile-film-status-1">Looking good. Keep going.</span>
                <span className="lp-profile-film-status lp-profile-film-status-2">✓ Ready to apply</span>
                <span>ONE PROFILE · EVERY OPPORTUNITY</span>
              </div>
            </div>
          </div>
          <span className="lp-profile-film-visual-note">A visual story of building a CampusHire profile</span>
        </div>
      </div>
    </section>
  );
}
