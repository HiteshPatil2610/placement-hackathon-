'use client';

import { useRef } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Briefcase,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import CountUp from './count-up';
import { useLandingMotion } from './use-landing-motion';

interface LandingPageProps {
  isAuthenticated: boolean;
  dashboardHref: string;
}

/**
 * Where each administrator role lands after signing in.
 *
 * Clerk exposes one sign-in page; `redirect_url` takes precedence over the
 * `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` fallback, which is the
 * same mechanism `middleware.ts` uses when it bounces an unauthenticated
 * request. An account without the matching role is redirected home by the
 * middleware, so these links grant nothing on their own.
 */
const ADMIN_SIGN_IN = {
  dept: '/sign-in?redirect_url=%2Fadmin-dashboard',
  superAdmin: '/sign-in?redirect_url=%2Fsuper-admin-dashboard',
} as const;

const MODULES = [
  {
    num: '01',
    title: 'Verified Profile',
    desc: 'One structured, college-verified profile for every application.',
    href: '/sign-up',
  },
  {
    num: '02',
    title: 'Resume Builder',
    desc: 'Auto-generate a clean, ATS-friendly resume from your profile.',
    href: '/sign-up',
  },
  {
    num: '03',
    title: 'AI Analyzer',
    desc: 'Get an ATS score and targeted suggestions before you apply.',
    href: '/sign-up',
  },
  {
    num: '04',
    title: 'Readiness Score',
    desc: 'Know where you stand against real placement criteria.',
    href: '/sign-up',
  },
];

const STEPS = [
  {
    num: '1',
    title: 'Create Profile',
    desc: 'Fill in academic credentials, semester scores, and projects for department review.',
  },
  {
    num: '2',
    title: 'Browse Drives',
    desc: 'See only the drives you qualify for based on CGPA, backlogs, and branch.',
  },
  {
    num: '3',
    title: 'Apply to Companies',
    desc: 'Submit a single application per drive with your verified profile snapshot.',
  },
  {
    num: '4',
    title: 'Track Applications',
    desc: 'Monitor submitted applications and upcoming deadlines from your dashboard.',
  },
];

export default function LandingPage({
  isAuthenticated,
  dashboardHref,
}: LandingPageProps) {
  const { toast } = useToast();
  const rootRef = useRef<HTMLDivElement>(null);
  useLandingMotion(rootRef);

  function scrollToSection(id: string, e: React.MouseEvent) {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleContactCell() {
    toast({
      title: 'Placement Cell',
      description:
        'placement@college.edu · Ext. 402 (Admin Block 2nd Floor)',
    });
  }

  return (
    <div ref={rootRef} className="landing-page-wrapper">
      <div className="landing-progress" aria-hidden />
      <nav
        className="public-navbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backdropFilter: 'blur(8px)',
          background: 'rgba(255,255,255,0.92)',
        }}
      >
        <Link href="/" className="brand-mark">
          <span className="brand-dot" />
          <span>CampusHire</span>
        </Link>

        <div
          className="landing-nav-links"
          style={{ display: 'flex', gap: 24, alignItems: 'center' }}
        >
          <a
            href="#features"
            onClick={(e) => scrollToSection('features', e)}
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              textDecoration: 'none',
            }}
          >
            Features
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => scrollToSection('how-it-works', e)}
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              textDecoration: 'none',
            }}
          >
            How it works
          </a>
          <a
            href="#for-admins"
            onClick={(e) => scrollToSection('for-admins', e)}
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              textDecoration: 'none',
            }}
          >
            For admins
          </a>
          <button
            type="button"
            onClick={handleContactCell}
            style={{
              background: 'none',
              border: 'none',
              fontSize: 13,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            Contact
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {isAuthenticated ? (
            <Link href={dashboardHref} className="btn btn-primary btn-sm">
              Go to Dashboard
            </Link>
          ) : (
            <Link href="/sign-in" className="btn btn-primary btn-sm">
              Student login
            </Link>
          )}
        </div>
      </nav>

      <section
        className="landing-hero"
        style={{
          padding: '72px 24px 48px',
          maxWidth: 1040,
          margin: '0 auto',
          textAlign: 'center',
        }}
      >
        <div
          className="hero-in hero-drift"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 12px',
            background: 'var(--gold-light)',
            color: 'var(--gold-dark)',
            border: '1px solid rgba(195,154,103,0.35)',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            fontStyle: 'italic',
            marginBottom: 22,
          }}
        >
          <Sparkles size={14} />
          + Placement Season 2026 Live
        </div>
        <h1
          className="page-title hero-in hero-drift"
          style={{
            fontSize: 'clamp(40px, 5.6vw, 68px)',
            lineHeight: 1.04,
            letterSpacing: '-0.035em',
            maxWidth: 860,
            margin: '0 auto 20px',
          }}
        >
          Get placement ready, one step at a time
        </h1>
        <p
          className="hero-in hero-drift-slow"
          style={{
            color: 'var(--text-secondary)',
            maxWidth: 600,
            margin: '0 auto 32px',
            fontSize: 16,
            lineHeight: 1.6,
          }}
        >
          CampusHire connects verified student credentials, AI resume
          optimization, and campus recruitment drives in one streamlined platform.
        </p>

        <div
          className="hero-in hero-drift-slow"
          style={{
            display: 'flex',
            gap: 12,
            justifyContent: 'center',
            marginBottom: 56,
            flexWrap: 'wrap',
          }}
        >
          {isAuthenticated ? (
            <Link
              href={dashboardHref}
              className="btn btn-primary"
              style={{ padding: '12px 24px', fontSize: 14 }}
            >
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/sign-up"
                className="btn btn-primary"
                style={{ padding: '12px 24px', fontSize: 14 }}
              >
                Get started
              </Link>
              <a
                href="#how-it-works"
                className="btn btn-outline"
                style={{ padding: '12px 24px', fontSize: 14 }}
                onClick={(e) => scrollToSection('how-it-works', e)}
              >
                See how it works
              </a>
            </>
          )}
        </div>

        <div
          className="card hero-in hero-rise"
          style={{
            maxWidth: 640,
            margin: '0 auto',
            textAlign: 'left',
            borderRadius: 18,
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-shell)',
            padding: 26,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid var(--border)',
              paddingBottom: 12,
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                className="sid-avatar"
                style={{ width: 44, height: 44, fontSize: 15 }}
              >
                AS
              </div>
              <div>
                <div style={{ fontWeight: 500, fontSize: 16, letterSpacing: '-0.015em' }}>Aditi Sharma</div>
                <div className="text-secondary" style={{ fontSize: 12 }}>
                  CSE · 4th Year · 8.4 CGPA
                </div>
              </div>
            </div>
            <span
              className="badge badge-green"
              style={{ fontSize: 11, padding: '4px 8px' }}
            >
              Tier 1 Eligible
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 12,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                background: 'var(--surface-0)',
                border: '1px solid var(--border)',
                padding: '14px 10px',
                borderRadius: 12,
              }}
            >
              <div
                className="text-muted"
                style={{ fontSize: 11, marginBottom: 4 }}
              >
                Readiness Score
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 500,
                  letterSpacing: '-0.03em',
                  color: 'var(--teal)',
                }}
              >
                78
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 400,
                    color: 'var(--text-muted)',
                  }}
                >
                  /100
                </span>
              </div>
            </div>
            <div
              style={{
                background: 'var(--surface-0)',
                border: '1px solid var(--border)',
                padding: '14px 10px',
                borderRadius: 12,
              }}
            >
              <div
                className="text-muted"
                style={{ fontSize: 11, marginBottom: 4 }}
              >
                Resume Score
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 500,
                  letterSpacing: '-0.03em',
                  color: 'var(--accent-dark)',
                }}
              >
                64
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 400,
                    color: 'var(--text-muted)',
                  }}
                >
                  /100
                </span>
              </div>
            </div>
            <div
              style={{
                background: 'var(--surface-0)',
                border: '1px solid var(--border)',
                padding: '14px 10px',
                borderRadius: 12,
              }}
            >
              <div
                className="text-muted"
                style={{ fontSize: 11, marginBottom: 4 }}
              >
                Profile Complete
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 500,
                  letterSpacing: '-0.03em',
                  color: 'var(--text-primary)',
                }}
              >
                72%
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        style={{ padding: '88px 24px', maxWidth: 1080, margin: '0 auto' }}
      >
        <div data-reveal style={{ textAlign: 'center', marginBottom: 44 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 400,
              fontStyle: 'italic',
              color: 'var(--gold-dark)',
              marginBottom: 10,
            }}
          >
            Architecture
          </div>
          <h2 className="section-title" style={{ fontSize: 38, letterSpacing: '-0.028em', lineHeight: 1.1, marginBottom: 10 }}>
            Four Integrated Modules
          </h2>
          <p className="text-secondary" style={{ fontSize: 14 }}>
            Designed specifically for how placement cells and engineering
            colleges operate.
          </p>
        </div>

        <div
          className="reveal-stagger"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 18,
          }}
        >
          {MODULES.map((module) => (
            <Link
              key={module.num}
              href={module.href}
              data-reveal
              className="card landing-module"
              style={{
                borderRadius: 14,
                cursor: 'pointer',
                border: '1px solid var(--border)',
                display: 'block',
                padding: 24,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 400,
                    fontStyle: 'italic',
                    color: 'var(--gold-dark)',
                  }}
                >
                  Module {module.num}
                </span>
                <span
                  className="icon-tile accent"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ArrowUpRight size={14} />
                </span>
              </div>
              <div
                style={{
                  fontWeight: 500,
                  fontSize: 19,
                  letterSpacing: '-0.02em',
                  marginTop: 28,
                  marginBottom: 8,
                  color: 'var(--text-primary)',
                }}
              >
                {module.title}
              </div>
              <div
                className="text-secondary"
                style={{ fontSize: 13, lineHeight: 1.5 }}
              >
                {module.desc}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section
        id="how-it-works"
        style={{ padding: '88px 24px', background: 'var(--ink-900)', color: '#fff' }}
      >
        <div style={{ maxWidth: 1040, margin: '0 auto' }}>
          <div data-reveal style={{ textAlign: 'center', marginBottom: 40 }}>
            <span
              className="badge"
              style={{
                marginBottom: 14,
                display: 'inline-block',
                background: 'rgba(195,154,103,0.12)',
                color: 'var(--gold)',
                fontStyle: 'italic',
                fontWeight: 400,
                padding: '4px 12px',
              }}
            >
              100% Verified Credentials
            </span>
            <h2 className="section-title" style={{ fontSize: 38, letterSpacing: '-0.028em', lineHeight: 1.1, color: '#fff', marginBottom: 10 }}>
              A Clear 4-Step Placement Journey
            </h2>
            <p className="text-secondary" style={{ fontSize: 14, color: '#8f8f8f' }}>
              Everything you need to go from enrollment to offer letter.
            </p>
          </div>

          <div
            className="reveal-stagger"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 20,
              marginBottom: 36,
            }}
          >
            {STEPS.map((step) => (
              <div
                key={step.num}
                data-reveal
                className="card landing-step"
                style={{
                  background: 'var(--ink-800)',
                  border: '1px solid var(--border-inverse)',
                  borderRadius: 14,
                  padding: 24,
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    background: 'transparent',
                    border: '1px solid rgba(195,154,103,0.45)',
                    color: 'var(--gold)',
                    fontWeight: 500,
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 40,
                  }}
                >
                  {step.num}
                </div>
                <div
                  style={{
                    fontWeight: 500,
                    fontSize: 17,
                    letterSpacing: '-0.015em',
                    color: '#fff',
                    marginBottom: 8,
                  }}
                >
                  {step.title}
                </div>
                <div
                  className="text-secondary"
                  style={{ fontSize: 13, lineHeight: 1.55, color: '#8f8f8f' }}
                >
                  {step.desc}
                </div>
              </div>
            ))}
          </div>

          <div data-reveal style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <Link
              href="/sign-up"
              className="btn btn-primary"
              style={{ background: '#fff', color: 'var(--ink-900)', borderColor: '#fff', boxShadow: 'none' }}
            >
              Get started
            </Link>
            <Link
              href="/sign-in"
              className="btn btn-outline"
              style={{ background: 'transparent', color: '#fff', borderColor: 'var(--border-inverse)', boxShadow: 'none' }}
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <section
        id="for-admins"
        style={{ padding: '88px 24px', maxWidth: 1040, margin: '0 auto' }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1.2fr',
            gap: 36,
            alignItems: 'center',
          }}
        >
          <div data-reveal="left">
            <div
              style={{
                fontSize: 13,
                fontWeight: 400,
                fontStyle: 'italic',
                color: 'var(--gold-dark)',
                marginBottom: 10,
              }}
            >
              Department Coordination
            </div>
            <h2
              className="section-title"
              style={{ fontSize: 38, letterSpacing: '-0.028em', lineHeight: 1.1, marginBottom: 14 }}
            >
              Built for Placement Admins & TPOs
            </h2>
            <p
              className="text-secondary"
              style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}
            >
              Say goodbye to scattered spreadsheets and email chains. Oversee
              department-level readiness, post campus drives with automated
              eligibility criteria, and export instant rosters.
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <Link href="/sign-in" className="btn btn-outline">
                Admin sign in
              </Link>
              <Link href="/sign-in" className="btn btn-ghost">
                Excel bulk upload
              </Link>
            </div>
          </div>

          <div className="reveal-stagger" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              data-reveal
              className="card"
              style={{ display: 'flex', gap: 16, alignItems: 'flex-start', padding: 20 }}
            >
              <div className="icon-tile accent">
                <Zap size={16} />
              </div>
              <div>
                <strong style={{ fontSize: 14 }}>
                  Batch Onboarding via Excel / CSV
                </strong>
                <div
                  className="text-secondary"
                  style={{ fontSize: 13, marginTop: 2 }}
                >
                  Import hundreds of student records with automated format
                  validation and duplicate checks.
                </div>
              </div>
            </div>
            <div
              data-reveal
              className="card"
              style={{ display: 'flex', gap: 16, alignItems: 'flex-start', padding: 20 }}
            >
              <div className="icon-tile teal">
                <Target size={16} />
              </div>
              <div>
                <strong style={{ fontSize: 14 }}>
                  Drive Posting & Smart Eligibility
                </strong>
                <div
                  className="text-secondary"
                  style={{ fontSize: 13, marginTop: 2 }}
                >
                  Set CGPA cutoffs, backlog tolerances, and branch filters. Only
                  eligible students can submit.
                </div>
              </div>
            </div>
            <div
              data-reveal
              className="card"
              style={{ display: 'flex', gap: 16, alignItems: 'flex-start', padding: 20 }}
            >
              <div className="icon-tile amber">
                <Briefcase size={16} />
              </div>
              <div>
                <strong style={{ fontSize: 14 }}>
                  Live Institutional Analytics
                </strong>
                <div
                  className="text-secondary"
                  style={{ fontSize: 13, marginTop: 2 }}
                >
                  Real-time department comparison, CTC brackets, and one-click
                  student roster exports.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        style={{
          padding: '64px 24px',
          background: 'var(--surface-0)',
          borderTop: '1px solid var(--border)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            maxWidth: 840,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 24,
            textAlign: 'center',
          }}
          className="reveal-stagger"
        >
          <div data-reveal>
            <div
              style={{
                fontSize: 56,
                fontWeight: 500,
                letterSpacing: '-0.035em',
                color: 'var(--text-primary)',
                lineHeight: 1,
              }}
            >
              <CountUp value="92%" />
            </div>
            <div className="text-secondary" style={{ fontSize: 13, marginTop: 12, fontStyle: 'italic', color: 'var(--gold-dark)' }}>
              Profile completion rate
            </div>
          </div>
          <div data-reveal>
            <div
              style={{
                fontSize: 56,
                fontWeight: 500,
                letterSpacing: '-0.035em',
                color: 'var(--text-primary)',
                lineHeight: 1,
              }}
            >
              <CountUp value="04" />
            </div>
            <div className="text-secondary" style={{ fontSize: 13, marginTop: 12, fontStyle: 'italic', color: 'var(--gold-dark)' }}>
              Departments onboarded
            </div>
          </div>
          <div data-reveal>
            <div
              style={{
                fontSize: 56,
                fontWeight: 500,
                letterSpacing: '-0.035em',
                color: 'var(--text-primary)',
                lineHeight: 1,
              }}
            >
              <CountUp value="78" />
            </div>
            <div className="text-secondary" style={{ fontSize: 13, marginTop: 12, fontStyle: 'italic', color: 'var(--gold-dark)' }}>
              Average readiness score
            </div>
          </div>
        </div>
      </section>

      <section
        style={{
          padding: '96px 24px',
          maxWidth: 800,
          margin: '0 auto',
          textAlign: 'center',
        }}
      >
        <h2 data-reveal className="section-title" style={{ fontSize: 44, letterSpacing: '-0.03em', lineHeight: 1.08, marginBottom: 14 }}>
          Ready to get placement ready?
        </h2>
        <p
          className="text-secondary"
          style={{ fontSize: 15, maxWidth: 540, margin: '0 auto 24px' }}
        >
          Join students, faculty coordinators, and placement officers on
          CampusHire for the upcoming 2026 drive cycle.
        </p>
        <div
          style={{
            display: 'flex',
            gap: 12,
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <Link
            href="/sign-up"
            className="btn btn-primary"
            style={{ padding: '12px 24px', fontSize: 14 }}
          >
            Create student account
          </Link>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '12px 24px', fontSize: 14 }}
            onClick={handleContactCell}
          >
            Contact placement cell
          </button>
        </div>
      </section>

      <footer
        style={{
          padding: '56px 24px 32px',
          background: 'var(--ink-900)',
          color: '#fff',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            maxWidth: 1040,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr',
            gap: 32,
            marginBottom: 28,
          }}
        >
          <div>
            <div className="brand-mark" style={{ marginBottom: 12, color: '#fff' }}>
              <span className="brand-dot" style={{ background: 'var(--gold)', borderRadius: 999 }} />
              <span style={{ fontWeight: 700 }}>CampusHire</span>
            </div>
            <p
              className="text-secondary"
              style={{ fontSize: 13, maxWidth: 360, lineHeight: 1.6, color: '#8f8f8f' }}
            >
              The unified placement readiness platform connecting students,
              departments, and recruiters for structured recruitment.
            </p>
          </div>
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 400,
                fontStyle: 'italic',
                color: 'var(--gold)',
                marginBottom: 14,
              }}
            >
              Platform
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 13,
              }}
            >
              <Link
                href="/sign-in"
                style={{ color: '#bdbdbd' }}
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                style={{ color: '#bdbdbd' }}
              >
                Sign Up
              </Link>
              <Link
                href={ADMIN_SIGN_IN.dept}
                style={{ color: '#bdbdbd' }}
              >
                Department Admin
              </Link>
            </div>
          </div>
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 400,
                fontStyle: 'italic',
                color: 'var(--gold)',
                marginBottom: 14,
              }}
            >
              Resources
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 13,
              }}
            >
              <button
                type="button"
                onClick={handleContactCell}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: '#bdbdbd',
                  fontSize: 13,
                }}
              >
                Placement Cell Desk
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            maxWidth: 1040,
            margin: '0 auto',
            paddingTop: 20,
            borderTop: '1px solid var(--border-inverse)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12,
            color: '#6e6e6e',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div>
            All rights reserved © 2026 CampusHire. Built for campus placement
            cells.
          </div>

          {/*
            Administrator entry points. Clerk has a single sign-in flow and the
            role comes from the account, so these are not separate logins —
            each carries the dashboard to land on after signing in, and
            middleware still enforces that the account actually holds the role.
            Hidden when already signed in, where the nav shows "Go to
            Dashboard" instead.
          */}
          {!isAuthenticated && (
            <div
              style={{
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <Link href={ADMIN_SIGN_IN.dept} className="btn btn-outline btn-sm" style={{ background: 'transparent', color: '#fff', borderColor: 'var(--border-inverse)', boxShadow: 'none' }}>
                Department Admin Login
              </Link>
              <Link
                href={ADMIN_SIGN_IN.superAdmin}
                className="btn btn-outline btn-sm"
                style={{ background: 'transparent', color: '#fff', borderColor: 'var(--border-inverse)', boxShadow: 'none' }}
              >
                Super Admin Login
              </Link>
            </div>
          )}
        </div>

        {/* Oxford footer wordmark: giant silver type bleeding off the edges. */}
        <div className="landing-wordmark" data-parallax="-0.12" aria-hidden>
          CampusHire
        </div>
      </footer>
    </div>
  );
}
