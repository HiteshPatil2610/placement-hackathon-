'use client';

import { useMemo, useRef, useState } from 'react';
import { useUnsavedChangesGuard } from '@/components/shared/use-unsaved-changes-guard';
import ProfileHeaderStrip from './profile-header-strip';
import { ProfileSaveProvider, ProfileSectionProvider } from './profile-save-context';
import TabPersonalInfo from './tab-personal-info';
import TabAcademicInfo from './tab-academic-info';
import TabSkillsLinks from './tab-skills-links';
import TabProjects from './tab-projects';
import TabExperience from './tab-experience';
import TabCertifications from './tab-certifications';
import TabPreferences from './tab-preferences';
import type {
  CompleteProfile,
  ProfileCompletion,
} from '@/features/students/queries/profile-completion';

const TABS = [
  'Personal Info',
  'Academic Info',
  'Skills & Links',
  'Projects',
  'Internships & Experience',
  'Certifications',
  'Preferences',
] as const;

type TabName = (typeof TABS)[number];

export interface StudentProfileClientProps {
  profile: CompleteProfile;
  completion: ProfileCompletion;
}

/** Stable id fragment for a section ("Skills & Links" → "skills-links"). */
function sectionId(tab: TabName): string {
  return tab.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function renderTab(tab: TabName, profile: CompleteProfile) {
  switch (tab) {
    case 'Personal Info':
      return <TabPersonalInfo profile={profile} />;
    case 'Academic Info':
      return <TabAcademicInfo profile={profile} />;
    case 'Skills & Links':
      return <TabSkillsLinks profile={profile} />;
    case 'Projects':
      return <TabProjects profile={profile} />;
    case 'Internships & Experience':
      return <TabExperience profile={profile} />;
    case 'Certifications':
      return <TabCertifications profile={profile} />;
    case 'Preferences':
      return <TabPreferences profile={profile} />;
    default:
      return null;
  }
}

export default function StudentProfileClient({
  profile,
  completion,
}: StudentProfileClientProps) {
  const [activeTab, setActiveTab] = useState<TabName>('Personal Info');
  // Sections the student has opened. Each stays mounted (hidden) once opened,
  // so its draft survives switching sections (UI audit F08).
  const [opened, setOpened] = useState<ReadonlySet<TabName>>(
    () => new Set<TabName>(['Personal Info'])
  );
  const [dirty, setDirty] = useState<Partial<Record<TabName, boolean>>>({});
  // A clean, hidden section is re-created from fresh data when opened again,
  // so it never shows values older than the last save elsewhere.
  const [versions, setVersions] = useState<Partial<Record<TabName, number>>>({});
  const loadedWith = useRef<Partial<Record<TabName, CompleteProfile>>>({
    'Personal Info': profile,
  });

  const dirtySetters = useMemo(() => {
    const setters = {} as Record<TabName, (value: boolean) => void>;
    for (const tab of TABS) {
      setters[tab] = (value: boolean) =>
        setDirty((previous) =>
          Boolean(previous[tab]) === value ? previous : { ...previous, [tab]: value }
        );
    }
    return setters;
  }, []);

  const anyDirty = TABS.some((tab) => dirty[tab]);
  useUnsavedChangesGuard(anyDirty);

  function openTab(tab: TabName) {
    if (tab === activeTab) return;
    if (opened.has(tab) && !dirty[tab] && loadedWith.current[tab] !== profile) {
      setVersions((previous) => ({ ...previous, [tab]: (previous[tab] ?? 0) + 1 }));
    }
    if (!opened.has(tab) || !dirty[tab]) loadedWith.current[tab] = profile;
    setOpened((previous) => (previous.has(tab) ? previous : new Set(previous).add(tab)));
    setActiveTab(tab);
  }

  return (
    <ProfileSaveProvider>
      <div className="profile-page">
        <h1 className="page-title" style={{ marginBottom: 16 }}>
          Student Profile
        </h1>

        <ProfileHeaderStrip profile={profile} completion={completion} />

        <div className="profile-layout">
          {/* Phones and narrow tablets: a labelled selector above the form. */}
          <div className="profile-section-picker field">
            <label htmlFor="profile-section-select">Profile section</label>
            <select
              id="profile-section-select"
              value={activeTab}
              onChange={(event) => openTab(event.target.value as TabName)}
            >
              {TABS.map((tab) => (
                <option key={tab} value={tab}>
                  {dirty[tab] ? `${tab} — unsaved changes` : tab}
                </option>
              ))}
            </select>
          </div>

          {/* Wider screens: the section menu beside the form. */}
          <nav className="profile-tabs" aria-label="Profile sections">
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                className={`profile-tab ${activeTab === tab ? 'active' : ''}`}
                aria-current={activeTab === tab ? 'true' : undefined}
                aria-controls={`profile-panel-${sectionId(tab)}`}
                onClick={() => openTab(tab)}
              >
                <span>{tab}</span>
                {dirty[tab] && (
                  <span className="profile-tab-dirty">
                    <span aria-hidden="true">●</span>
                    <span className="sr-only">(unsaved changes)</span>
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="profile-panels">
            {TABS.filter((tab) => opened.has(tab)).map((tab) => (
              <section
                key={tab}
                id={`profile-panel-${sectionId(tab)}`}
                aria-label={tab}
                className="card profile-panel"
                hidden={tab !== activeTab}
              >
                {dirty[tab] && (
                  <p className="profile-unsaved-note" role="status">
                    Unsaved changes in this section. Save them before leaving the page.
                  </p>
                )}
                <ProfileSectionProvider
                  active={tab === activeTab}
                  setDirty={dirtySetters[tab]}
                >
                  <div key={versions[tab] ?? 0}>{renderTab(tab, profile)}</div>
                </ProfileSectionProvider>
              </section>
            ))}
          </div>
        </div>
      </div>
    </ProfileSaveProvider>
  );
}
