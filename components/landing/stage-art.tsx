import type { CSSProperties, ReactNode } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  Clock,
  EyeOff,
  FileText,
  GraduationCap,
  Lock,
  MapPin,
  Send,
  TrendingUp,
  UserRound,
  X,
} from 'lucide-react';

/**
 * Illustrations for the seven drive-lifecycle stages: small product panels
 * drawn in the Oxford design language (the app's own tokens, chips, tiles and
 * fields), each composed around the one point its stage makes. They are
 * pictures of the product, not screenshots — every name and number is
 * illustrative — so they are hidden from assistive tech and described by
 * `STAGE_ART_ALT` instead.
 *
 * Everything inside is sized in `em` off a container-width font size
 * (`.art` in landing.css), so a panel scales as one piece.
 */

export const STAGE_ART_ALT = [
  'Illustration: the placement cell posting a drive once, with company, role, package, dates and the departments it is open to.',
  'Illustration: a department setting the venue, coordinator and reporting time, and choosing which fields the application form shows.',
  'Illustration: one rule set checked against students, showing who is eligible and why one is not.',
  'Illustration: a published drive, the notification an eligible student receives, and a note that ineligible students do not see it.',
  'Illustration: an application with locked verified records, fields filled from the profile, and a submitted snapshot.',
  'Illustration: applicants moving through recruitment rounds, with counts per round and one applicant being advanced.',
  'Illustration: a selection recorded as a placement and the department placement rates updating.',
] as const;

const Chip = ({ tone, children }: { tone: 'green' | 'navy' | 'gold' | 'grey' | 'red' | 'violet'; children: ReactNode }) => (
  <span className={`art-chip art-chip-${tone}`}>{children}</span>
);

const Tile = ({ children }: { children: ReactNode }) => <span className="art-tile">{children}</span>;

const Field = ({ label, value, icon }: { label: string; value: ReactNode; icon?: ReactNode }) => (
  <span className="art-field">
    <em>{label}</em>
    <span>
      {icon}
      {value}
    </span>
  </span>
);

function Receive() {
  return (
    <div className="art-panel">
      <div className="art-head">
        <span className="art-title">Post drive</span>
        <Chip tone="gold">Placement cell</Chip>
      </div>
      <div className="art-row art-row-lead">
        <Tile>NWL</Tile>
        <span className="art-stack">
          <strong>Northwind Labs</strong>
          <span>Software Engineer</span>
        </span>
        <span className="art-figure">
          12 <small>LPA</small>
        </span>
      </div>
      <div className="art-grid-2">
        <Field label="Applications open" value="29 Sept 2026" icon={<CalendarDays />} />
        <Field label="Applications close" value="14 Oct 2026" icon={<CalendarDays />} />
      </div>
      <div className="art-block">
        <em>Open to departments</em>
        <span className="art-chips">
          <Chip tone="navy">COMP</Chip>
          <Chip tone="navy">IT</Chip>
          <Chip tone="navy">EXTC</Chip>
          <Chip tone="navy">MECH</Chip>
        </span>
      </div>
      <div className="art-foot">
        <span className="art-note">
          <Check /> Entered once, shared with 4 departments
        </span>
        <span className="art-button">
          Post drive <ArrowRight />
        </span>
      </div>
    </div>
  );
}

function Configure() {
  const toggles: [string, string, boolean][] = [
    ['Resume', 'Required', true],
    ['CGPA', 'From verified record', true],
    ['Portfolio link', 'Optional', true],
    ['Cover note', 'Hidden', false],
  ];
  return (
    <div className="art-panel">
      <div className="art-head">
        <span className="art-title">Department setup</span>
        <Chip tone="navy">COMP</Chip>
      </div>
      <div className="art-grid-3">
        <Field label="Venue" value="Seminar Hall A" icon={<MapPin />} />
        <Field label="Reporting" value="09:00 am" icon={<Clock />} />
        <Field label="Coordinator" value="Prof. A. Kulkarni" icon={<UserRound />} />
      </div>
      <div className="art-block">
        <em>Application form</em>
        <div className="art-list">
          {toggles.map(([name, note, on]) => (
            <span key={name} className="art-line">
              <FileText />
              <strong>{name}</strong>
              <span>{note}</span>
              <i className="art-switch" data-on={on || undefined} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Eligibility() {
  const students: [string, string, boolean, string][] = [
    ['Aditi Sharma', 'COMP · 8.4', true, 'Eligible'],
    ['Rohan Mehta', 'IT · 8.1', true, 'Eligible'],
    ['Kabir Shah', 'COMP · 6.2', false, 'CGPA below 7'],
  ];
  return (
    <div className="art-panel art-split art-lg">
      <div className="art-side">
        <span className="art-title">Rule set</span>
        {[
          ['CGPA', '≥ 7.0'],
          ['Backlogs', '0'],
          ['Branch', 'COMP, IT'],
          ['Batch', '2023–27'],
        ].map(([k, v]) => (
          <span key={k} className="art-rule">
            <Check />
            <span>{k}</span>
            <strong>{v}</strong>
          </span>
        ))}
      </div>
      <div className="art-main">
        <div className="art-funnel">
          <span>
            <strong>312</strong> students
          </span>
          <ArrowRight />
          <span className="is-on">
            <strong>184</strong> eligible
          </span>
        </div>
        <div className="art-list">
          {students.map(([name, meta, ok, why]) => (
            <span key={name} className="art-line art-line-person" data-ok={ok || undefined}>
              <i className="art-mark">{ok ? <Check /> : <X />}</i>
              <span className="art-stack">
                <strong>{name}</strong>
                <span>{meta}</span>
              </span>
              <Chip tone={ok ? 'green' : 'red'}>{why}</Chip>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Publish() {
  return (
    <div className="art-panel art-lg">
      <div className="art-row art-row-lead">
        <Tile>NWL</Tile>
        <span className="art-stack">
          <strong>Northwind Labs</strong>
          <span>Software Engineer · COMP drive</span>
        </span>
        <Chip tone="green">
          <Check /> Published
        </Chip>
      </div>
      <div className="art-flow">
        <Send />
        <span>
          <strong>184</strong> eligible students notified
        </span>
      </div>
      <div className="art-notify">
        <i className="art-bell">
          <Bell />
        </i>
        <span className="art-stack">
          <strong>New eligible drive</strong>
          <span>Northwind Labs · Software Engineer · 12 LPA</span>
        </span>
        <span className="art-time">now</span>
      </div>
      <div className="art-quiet">
        <EyeOff /> Not shown to the 128 students who do not meet the rules
      </div>
    </div>
  );
}

function Apply() {
  return (
    <div className="art-panel">
      <div className="art-head">
        <span className="art-title">Application review</span>
        <Chip tone="green">
          <Check /> Eligible to apply
        </Chip>
      </div>
      <div className="art-block">
        <em>
          <Lock /> Verified records · locked
        </em>
        <div className="art-grid-3">
          <Field label="Roll no." value="55" icon={<Lock />} />
          <Field label="CGPA" value="8.4 / 10" icon={<Lock />} />
          <Field label="Backlogs" value="None" icon={<Lock />} />
        </div>
      </div>
      <div className="art-block">
        <em>Filled from your profile</em>
        <div className="art-grid-2">
          <Field label="Full name" value="Aditi Sharma" />
          <Field label="Resume" value="Aditi_Sharma.pdf" icon={<FileText />} />
        </div>
      </div>
      <div className="art-foot">
        <span className="art-note">
          <Check /> Snapshot saved · final
        </span>
        <span className="art-button art-button-done">
          <Check /> Applied
        </span>
      </div>
    </div>
  );
}

function Track() {
  const rounds: [string, number, 'done' | 'now' | 'next'][] = [
    ['Applied', 38, 'done'],
    ['Shortlisted', 21, 'done'],
    ['Technical', 12, 'now'],
    ['HR', 6, 'next'],
    ['Offer', 3, 'next'],
  ];
  return (
    <div className="art-panel">
      <div className="art-head">
        <span className="art-title">Recruitment rounds</span>
        <Chip tone="grey">38 applicants</Chip>
      </div>
      <div className="art-rounds">
        {rounds.map(([name, count, state]) => (
          <span key={name} className="art-round" data-state={state}>
            <strong>{count}</strong>
            <span>{name}</span>
          </span>
        ))}
      </div>
      <div className="art-list">
        <span className="art-line art-line-person art-line-focus">
          <Tile>AS</Tile>
          <span className="art-stack">
            <strong>Aditi Sharma</strong>
            <span>COMP · 8.4</span>
          </span>
          <Chip tone="violet">Technical</Chip>
          <ArrowRight className="art-arrow" />
          <Chip tone="navy">HR round</Chip>
        </span>
        <span className="art-line art-line-person">
          <Tile>RM</Tile>
          <span className="art-stack">
            <strong>Rohan Mehta</strong>
            <span>IT · 8.1</span>
          </span>
          <Chip tone="gold">Shortlisted</Chip>
        </span>
      </div>
      <div className="art-quiet">
        <Clock /> Every move is kept in the stage history
      </div>
    </div>
  );
}

function Select() {
  const bars: [string, number, boolean][] = [
    ['COMP', 90, true],
    ['IT', 80, false],
    ['EXTC', 77, false],
  ];
  return (
    <div className="art-panel">
      <div className="art-row art-row-lead art-row-win">
        <i className="art-bell art-bell-win">
          <GraduationCap />
        </i>
        <span className="art-stack">
          <strong>Arjun Nair · placed</strong>
          <span>Northwind Labs · Software Engineer · 12 LPA</span>
        </span>
        <Chip tone="green">
          <Check /> Recorded
        </Chip>
      </div>
      <div className="art-grid-2">
        <span className="art-stat">
          <em>Students placed</em>
          <strong>863</strong>
          <span className="art-up">
            <TrendingUp /> +1 just now
          </span>
        </span>
        <span className="art-stat">
          <em>Open to new drives</em>
          <strong>
            <Building2 /> Excluded
          </strong>
          <span>A placed student is not offered more</span>
        </span>
      </div>
      <div className="art-block">
        <em>Placement rate by department</em>
        <div className="art-bars">
          {bars.map(([dept, pct, up]) => (
            <span key={dept} className="art-bar">
              <strong>{dept}</strong>
              <i style={{ '--w': pct } as CSSProperties} data-up={up || undefined} />
              <span>{pct}%</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const PANELS = [Receive, Configure, Eligibility, Publish, Apply, Track, Select];

export default function StageArt({ index }: { index: number }) {
  const Panel = PANELS[index] ?? Receive;
  return (
    <div className="art" role="img" aria-label={STAGE_ART_ALT[index]}>
      <div className="art-scale" aria-hidden>
        <Panel />
      </div>
    </div>
  );
}
