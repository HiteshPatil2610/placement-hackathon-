import type { ResumeDocument, ResumeEntry } from "../domain/build-resume";

/**
 * The placement-cell resume template: one A4 sheet with a fixed, plain layout
 * that prints well in black and white. Server component; all text is
 * escaped by React, and every link was already filtered to http(s) by
 * `buildResume`.
 *
 * Printing: `.resume-print-root` is the only thing that prints, so the app's
 * sidebar and toolbar never reach the PDF.
 */

const PRINT_CSS = `
.resume-sheet { width: 210mm; min-height: 297mm; padding: 16mm 16mm; margin: 0 auto; background: #fff; color: #111; box-sizing: border-box; font-family: Georgia, 'Times New Roman', serif; font-size: 10.5pt; line-height: 1.4; box-shadow: 0 2px 16px rgba(0,0,0,.18); overflow-wrap: anywhere; }
.resume-sheet h1 { font-size: 20pt; margin: 0 0 2pt; letter-spacing: .01em; }
.resume-sheet h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: .08em; border-bottom: 1px solid #333; padding-bottom: 2pt; margin: 12pt 0 6pt; break-after: avoid; }
.resume-sheet .muted { color: #444; }
.resume-sheet .row { display: flex; justify-content: space-between; gap: 12pt; }
.resume-sheet .entry { margin-bottom: 6pt; break-inside: avoid; }
.resume-sheet a { color: #111; }
.resume-sheet p { margin: 2pt 0 0; white-space: pre-line; }
@media screen and (max-width: 860px) { .resume-sheet { width: 100%; min-height: 0; padding: 20px; } }
@media print {
  @page { size: A4; margin: 0; }
  body * { visibility: hidden !important; }
  .resume-print-root, .resume-print-root * { visibility: visible !important; }
  .resume-print-root { position: absolute; left: 0; top: 0; width: 100%; }
  .resume-sheet { box-shadow: none; margin: 0; }
}
`;

function Entry({ entry }: { entry: ResumeEntry }) {
  return (
    <div className="entry">
      <div className="row">
        <strong>
          {entry.title}
          {entry.subtitle && <span className="muted" style={{ fontWeight: 400 }}> · {entry.subtitle}</span>}
        </strong>
        {entry.period && <span className="muted" style={{ whiteSpace: "nowrap" }}>{entry.period}</span>}
      </div>
      {entry.description && <p>{entry.description}</p>}
      {entry.url && (
        <div className="muted" style={{ fontSize: "9pt" }}>
          <a href={entry.url} target="_blank" rel="noopener noreferrer">{entry.url}</a>
        </div>
      )}
    </div>
  );
}

export function ResumeSheet({ resume }: { resume: ResumeDocument }) {
  return (
    <div className="resume-print-root">
      <style>{PRINT_CSS}</style>
      <article className="resume-sheet" aria-label="Resume preview">
        <header style={{ textAlign: "center", marginBottom: "6pt" }}>
          <h1>{resume.name}</h1>
          <div className="muted">{resume.headline}</div>
          <div style={{ fontSize: "9.5pt", marginTop: "3pt" }}>
            {[...resume.contact, ...resume.links.map((link) => link.url)].map((item, index) => (
              <span key={item}>
                {index > 0 && " | "}
                {item.startsWith("http") ? (
                  <a href={item} target="_blank" rel="noopener noreferrer">{item.replace(/^https?:\/\/(www\.)?/, "")}</a>
                ) : (
                  item
                )}
              </span>
            ))}
          </div>
        </header>

        {resume.education.length > 0 && (
          <section>
            <h2>Education</h2>
            {resume.education.map((education) => (
              <div className="entry" key={education.title}>
                <div className="row">
                  <strong>
                    {education.title}
                    {education.institution && <span className="muted" style={{ fontWeight: 400 }}> · {education.institution}</span>}
                  </strong>
                  <span className="muted" style={{ whiteSpace: "nowrap" }}>
                    {[education.score, education.period].filter(Boolean).join(" · ")}
                  </span>
                </div>
              </div>
            ))}
          </section>
        )}

        {(resume.technicalSkills.length > 0 || resume.softSkills.length > 0) && (
          <section>
            <h2>Skills</h2>
            {resume.technicalSkills.length > 0 && (
              <div><strong>Technical:</strong> {resume.technicalSkills.join(", ")}</div>
            )}
            {resume.softSkills.length > 0 && (
              <div><strong>Soft skills:</strong> {resume.softSkills.join(", ")}</div>
            )}
          </section>
        )}

        {resume.experience.length > 0 && (
          <section>
            <h2>Experience</h2>
            {resume.experience.map((entry, index) => <Entry key={`${entry.title}-${index}`} entry={entry} />)}
          </section>
        )}

        {resume.projects.length > 0 && (
          <section>
            <h2>Projects</h2>
            {resume.projects.map((entry, index) => <Entry key={`${entry.title}-${index}`} entry={entry} />)}
          </section>
        )}

        {resume.certifications.length > 0 && (
          <section>
            <h2>Certifications</h2>
            {resume.certifications.map((entry, index) => <Entry key={`${entry.title}-${index}`} entry={entry} />)}
          </section>
        )}
      </article>
    </div>
  );
}
