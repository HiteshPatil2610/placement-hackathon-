import Link from 'next/link';
import { requireStudent } from '@/lib/auth';
import { getStudentProfile } from '@/features/students/queries/get-profile';
import { getInstitutionSettings } from '@/features/settings/queries/get-settings';
import { buildResume } from '@/features/resumes/domain/build-resume';
import { ResumeSheet } from '@/features/resumes/components/resume-sheet';
import { DownloadResumeButton } from '@/features/resumes/components/download-resume-button';

export const metadata = { title: 'Resume Builder — CampusHire' };
export const dynamic = 'force-dynamic';

/**
 * Resume Builder (roadmap 1.2): the student's own saved profile, laid out in
 * the placement-cell template. The student is resolved from the session, so
 * no one can open another student's resume. Generated on each visit; nothing
 * is stored.
 */
export default async function ResumeBuilderPage() {
  const { student } = await requireStudent();
  const [profile, settings] = await Promise.all([
    getStudentProfile(student.id),
    getInstitutionSettings(),
  ]);

  const resume = buildResume({
    // "CampusHire" is the unset default, not a college name.
    institutionName: settings.institutionName === 'CampusHire' ? null : settings.institutionName,
    student: profile.student,
    academic: profile.academic,
    skills: profile.skills,
    projects: profile.projects,
    experiences: profile.experiences,
    certifications: profile.certifications,
  });

  const fileName = `${resume.name.replace(/[^\p{L}\p{N}]+/gu, '_')}_Resume`;

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 500, letterSpacing: '-0.025em', margin: 0 }}>Resume Builder</h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '6px 0 0', maxWidth: 640 }}>
            Built from your saved profile in the placement cell&apos;s template. To change anything,{' '}
            <Link href="/student-dashboard/profile" style={{ color: 'var(--accent)' }}>edit your profile</Link>
            {' '}and come back. Click Download PDF, then choose &ldquo;Save as PDF&rdquo; in the print dialog.
          </p>
        </div>
        <DownloadResumeButton fileName={fileName} />
      </div>
      <div style={{ overflowX: 'auto', paddingBottom: 24 }}>
        <ResumeSheet resume={resume} />
      </div>
    </div>
  );
}
