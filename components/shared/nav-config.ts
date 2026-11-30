import {
  LayoutDashboard,
  Briefcase,
  Users,
  Bell,
  Megaphone,
  BarChart2,
  FileCheck,
  Target,
  FileText,
  Sparkles,
  PencilLine,
  Gauge,
  Globe,
  GraduationCap,
  Compass,
  Radio,
  Building2,
  UserCog,
  ScrollText,
  Tag,
  ShieldCheck,
  Lock,
  Scale,
  CalendarDays,
  ListChecks,
  LineChart,
  Inbox,
  Landmark,
  Award,
  Github,
  Network,
  Route,
  BookOpenCheck,
  HeartHandshake,
  Radar,
  TrendingUp,
  Mail,
  type LucideIcon,
} from 'lucide-react';

/**
 * The role navigation, shared by every navigation surface — the desktop
 * sidebar / dock and the phone navigation panel — so all of them always offer
 * exactly the same routes. Access is still enforced on the server; this is
 * only what each role is shown.
 */

export type ShellRole = 'student' | 'admin' | 'superadmin';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Shows the unread-notification count. */
  badge?: boolean;
}

/** A labelled run of links. An untitled group renders with no heading. */
export interface NavGroup {
  title?: string;
  items: NavItem[];
}

export const NAV_GROUPS: Record<ShellRole, NavGroup[]> = {
  student: [
    {
      items: [{ label: 'Dashboard', href: '/student-dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'Drives',
      items: [
        { label: 'Drives', href: '/student-dashboard/drives', icon: Briefcase },
        { label: 'Applications', href: '/student-dashboard/applications', icon: FileCheck },
      ],
    },
    {
      title: 'Student',
      items: [
        { label: 'Profile', href: '/student-dashboard/profile', icon: Target },
        { label: 'Resume Builder', href: '/student-dashboard/resume-builder', icon: FileText },
        { label: 'AI Analyzer', href: '/student-dashboard/ai-analyzer', icon: Sparkles },
        { label: 'Self Assessment', href: '/student-dashboard/self-assessment', icon: PencilLine },
        { label: 'Readiness', href: '/student-dashboard/readiness', icon: Gauge },
      ],
    },
    {
      // Roadmap Part 2 previews: sample data, nothing saved (features/roadmap).
      title: 'Roadmap preview',
      items: [
        { label: 'Skill Evidence', href: '/student-dashboard/skill-evidence', icon: ShieldCheck },
        { label: 'Eligibility Reviews', href: '/student-dashboard/appeals', icon: Scale },
        { label: 'Privacy & Consent', href: '/student-dashboard/privacy', icon: Lock },
        { label: 'Connected Accounts', href: '/student-dashboard/connected-accounts', icon: Github },
        { label: 'Skill Graph', href: '/student-dashboard/skill-graph', icon: Network },
        { label: 'Learning Path', href: '/student-dashboard/learning-path', icon: Route },
      ],
    },
    {
      items: [
        { label: 'Announcements', href: '/student-dashboard/announcements', icon: Megaphone },
        { label: 'Notifications', href: '/student-dashboard/notifications', icon: Bell, badge: true },
      ],
    },
  ],
  admin: [
    {
      items: [{ label: 'Dashboard', href: '/admin-dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'Placement',
      items: [
        { label: 'Drives', href: '/admin-dashboard/drives', icon: Briefcase },
        { label: 'Students', href: '/admin-dashboard/students', icon: Users },
        { label: 'Skill Review', href: '/admin-dashboard/skills', icon: Tag },
      ],
    },
    {
      title: 'Insights',
      items: [{ label: 'Reports', href: '/admin-dashboard/reports', icon: BarChart2 }],
    },
    {
      title: 'Roadmap preview',
      items: [
        { label: 'Skill Verification', href: '/admin-dashboard/skill-verification', icon: ShieldCheck },
        { label: 'Eligibility Appeals', href: '/admin-dashboard/appeals', icon: Scale },
        { label: 'Drive Calendar', href: '/admin-dashboard/calendar', icon: CalendarDays },
        { label: 'Approvals', href: '/admin-dashboard/approvals', icon: ListChecks },
        { label: 'Question Bank', href: '/admin-dashboard/question-bank', icon: BookOpenCheck },
        { label: 'Interventions', href: '/admin-dashboard/interventions', icon: HeartHandshake },
      ],
    },
    {
      items: [
        { label: 'Announcements', href: '/admin-dashboard/announcements', icon: Megaphone },
        { label: 'Notifications', href: '/admin-dashboard/notifications', icon: Bell, badge: true },
      ],
    },
  ],
  superadmin: [
    {
      items: [{ label: 'Institutional Overview', href: '/super-admin-dashboard', icon: Globe }],
    },
    {
      title: 'Placement',
      items: [
        { label: 'Campus Drives', href: '/super-admin-dashboard/drives', icon: Briefcase },
        { label: 'Pipeline Requests', href: '/super-admin-dashboard/pipeline-requests', icon: Compass },
        { label: 'Placements', href: '/super-admin-dashboard/placements', icon: GraduationCap },
        { label: 'All Students', href: '/super-admin-dashboard/students', icon: Users },
      ],
    },
    {
      title: 'Institution',
      items: [
        { label: 'Departments', href: '/super-admin-dashboard/departments', icon: Building2 },
        { label: 'Admin Accounts', href: '/super-admin-dashboard/admins', icon: UserCog },
      ],
    },
    {
      title: 'Insights',
      items: [
        { label: 'Global Reports', href: '/super-admin-dashboard/reports', icon: BarChart2 },
        { label: 'Audit Log', href: '/audit-logs', icon: ScrollText },
      ],
    },
    {
      title: 'Preview · Governance',
      items: [
        { label: 'Cohort Analytics', href: '/super-admin-dashboard/analytics', icon: LineChart },
        { label: 'Accreditation Packs', href: '/super-admin-dashboard/accreditation', icon: Award },
        { label: 'Data Requests', href: '/super-admin-dashboard/data-requests', icon: Inbox },
        { label: 'Institutions', href: '/super-admin-dashboard/institutions', icon: Landmark },
        { label: 'Fairness Monitoring', href: '/super-admin-dashboard/fairness', icon: Scale },
      ],
    },
    {
      title: 'Preview · Growth',
      items: [
        { label: 'Skill Demand', href: '/super-admin-dashboard/skill-demand', icon: Radar },
        { label: 'Placement Forecast', href: '/super-admin-dashboard/forecast', icon: TrendingUp },
        { label: 'Recruiters', href: '/super-admin-dashboard/recruiters', icon: Briefcase },
        { label: 'Company Outreach', href: '/super-admin-dashboard/outreach', icon: Mail },
      ],
    },
    {
      items: [
        { label: 'Announcements', href: '/super-admin-dashboard/announcements', icon: Megaphone },
        { label: 'Notifications', href: '/super-admin-dashboard/notifications', icon: Bell, badge: true },
        { label: 'Notification Deliveries', href: '/super-admin-dashboard/notification-deliveries', icon: Radio },
      ],
    },
  ],
};

export const SETTINGS_HREF: Record<ShellRole, string> = {
  student: '/student-dashboard/settings',
  admin: '/admin-dashboard/settings',
  superadmin: '/super-admin-dashboard/settings',
};

export const ROLE_LABELS: Record<ShellRole, string> = {
  student: 'Student Portal',
  admin: 'Dept Admin',
  superadmin: 'Super Admin / TPO',
};

export function navGroupsFor(role: ShellRole): NavGroup[] {
  return NAV_GROUPS[role] ?? NAV_GROUPS.student;
}

/** Whether `href` is the current page. Dashboard roots match exactly, never their subpages. */
export function isNavActive(pathname: string | null, href: string): boolean {
  if (pathname === href) return true;
  if (href.endsWith('dashboard')) return false;
  return pathname?.startsWith(href + '/') ?? false;
}

/** The nav items whose label contains `query` (case-insensitive), in nav order. */
export function searchNav(groups: NavGroup[], query: string): NavItem[] {
  const needle = query.trim().toLowerCase();
  const all = groups.flatMap((group) => group.items);
  return needle ? all.filter((item) => item.label.toLowerCase().includes(needle)) : all;
}
