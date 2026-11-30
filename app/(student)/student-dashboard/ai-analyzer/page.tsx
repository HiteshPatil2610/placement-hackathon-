import { requireStudent } from '@/lib/auth';
import { getStudentProfile } from '@/features/students/queries/get-profile';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { ProfileAssistant, type SummarySentence } from '@/features/roadmap/components/profile-assistant';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'AI Analyzer — CampusHire' };

/**
 * Roadmap 3.8 preview: a profile summary "drafted by AI". In the preview the
 * draft is assembled from the student's real profile fields by a template,
 * so every sentence can cite the exact field it came from — which is the
 * contract the real AI provider will have to meet.
 */
export default async function AiAnalyzerPage() {
  const { student } = await requireStudent();
  const profile = await getStudentProfile(student.id);
  const technical = profile.skills.filter((skill) => skill.skillType === 'TECHNICAL').map((skill) => skill.skillName);
  const sentences: SummarySentence[] = [
    {
      text: `${profile.student.name} is a final-year ${profile.student.department.name} student${profile.academic?.currentCGPA != null ? ` with a CGPA of ${profile.academic.currentCGPA.toFixed(2)}` : ''}.`,
      sources: ['Profile › Personal', 'Profile › Academic'],
    },
  ];
  if (technical.length) {
    sentences.push({ text: `Works with ${technical.slice(0, 4).join(', ')}.`, sources: ['Profile › Skills'] });
  }
  if (profile.projects[0]) {
    sentences.push({
      text: `Built “${profile.projects[0].title}” using ${profile.projects[0].technologiesUsed}.`,
      sources: [`Profile › Projects › ${profile.projects[0].title}`],
    });
  }
  if (profile.experiences[0]) {
    sentences.push({
      text: `Interned as ${profile.experiences[0].role} at ${profile.experiences[0].companyName}.`,
      sources: [`Profile › Experience › ${profile.experiences[0].companyName}`],
    });
  }
  if (profile.certifications[0]) {
    sentences.push({
      text: `Holds the ${profile.certifications[0].certificationName} certification from ${profile.certifications[0].issuingOrganization}.`,
      sources: ['Profile › Certifications'],
    });
  }

  return (
    <PreviewPage
      roadmapId="3.8"
      title="AI Analyzer"
      description="An AI-drafted summary of your profile that you can use, edit or discard. Every sentence points to the profile data it came from, and nothing is used until you accept it."
    >
      <ProfileAssistant sentences={sentences} model="drafting assistant v0.2 · prompt r4 (preview: template)" />
    </PreviewPage>
  );
}
