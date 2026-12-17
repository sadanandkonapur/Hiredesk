# HireDesk — Master Product and Engineering Brief

> This is a condensed copy of the master brief received on 2026-12-10. It keeps the requirements that govern implementation. Where this file and a phase document differ, the phase document wins for that phase. Changes to product scope go here first, with a dated note.

## 1. Product overview

**Name:** HireDesk
**Category:** AI-powered career growth and talent discovery platform.
**Vision:** A unified professional ecosystem where individuals discover opportunities, demonstrate real skills, improve careers, and connect with recruiters, companies, mentors, and collaborators.
**Tagline:** "Discover opportunities. Prove your skills. Build your career. Connect with the right people."
**Users:** Students, freshers, working professionals, freelancers, job seekers, recruiters, startups, companies, mentors, professional communities.
**Market:** India first. Designed to scale globally.

HireDesk is more than a job portal. It combines professional identity, opportunity discovery, proof-of-work portfolios, AI career assistance, talent discovery, recruitment management, collaboration, and career development.

## 2. Core modules

### A. Professional identity
Personal information, profile picture, headline, about, education, work experience, technical and soft skills, projects, certifications, achievements, GitHub, portfolio website, career goals, preferred locations, work preferences, resume management, visibility controls, profile completion indicator, editable sections, public profile preview, shareable link, AI-assisted improvement (user-confirmed), skill evidence associations.

### B. Opportunity Radar
Categories: full-time, internships, part-time, freelance, remote, hackathons, technical challenges, mentorship, learning, startup collaborations, co-founder opportunities.
Features: global search, filters (location, experience, skills, category, remote/on-site), saved opportunities, application tracking, sharing, personalized recommendations, details, deadlines.

### C. Proof-of-Work Passport
Projects, live demos, GitHub repositories, work samples, certificates, completed challenges, contributions, achievements, experience evidence.
Each evidence record: title, description, related skills, URL or uploaded file, date, source, verification status, privacy setting.
Verified evidence must be clearly distinct from user-reported claims. Never invent verification.
Public, shareable portfolio page for recruiters.

### D. AI Career Twin
Understand the confirmed profile; identify skill gaps; recommend opportunities and career directions; generate learning roadmaps; analyze job descriptions; recommend portfolio improvements; improve resumes; prepare interview questions; give interview practice feedback; explain recommendations; track career progress.
Structured outputs, validated. Never invent qualifications. User stays in control of profile changes.

### E. Talent Discovery
Recruiter onboarding, company registration, organization profile, team invitations, role-based access, job create/edit/publish/manage, candidate discovery and search, skill filtering, portfolio review, resume viewing, shortlisting, recruiter notes, interview scheduling, candidate pipeline, recruitment analytics.
AI matching must explain itself. AI assists recruiters and never decides hiring or rejection.

### F. Team and community
Project collaborators, mentors, co-founders, project teams, communities, connection requests, accept/reject invitations, collaboration opportunities. Privacy settings, reporting, and moderation included.

## 3. Roles and permissions

Primary roles: Individual, Recruiter, Company Administrator, Platform Administrator.
Each role has its own dashboard, navigation, and permitted actions.
Requirements: server-side authorization, RBAC, organization-level isolation, protected routes, permission checks on sensitive operations, Supabase RLS. Never rely on frontend visibility.

## 4. Technology stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide React.
- **UI:** Recharts, Framer Motion when useful, React Hook Form, Zod.
- **Backend:** Next.js Route Handlers, Server Actions when appropriate, modular service layer.
- **Data:** Supabase PostgreSQL, Auth, Storage, Row Level Security.
- **AI:** LLM API behind a dedicated service layer, structured outputs, schema validation, background processing where required.
- **Testing:** Vitest, React Testing Library, Playwright.
- **Deployment:** GitHub, Vercel, Supabase.
- Python/FastAPI only if advanced document processing or a separate AI service is justified.
- Check existing dependencies, compatibility, and current versions before installing any package.

## 5. Architecture

Modular, with clear separation of concerns. Suggested layout is in `docs/ARCHITECTURE.md`. Adapt when necessary, avoid unnecessary abstraction, and do not place the whole application inside large components.

## 6. Database

Relational design with primary keys, foreign keys, unique constraints, timestamps, indexes, migrations, seed data, organization-level isolation, RLS, and defined deletion and retention behavior. Full entity design is in `docs/DATABASE_SCHEMA.md`.

## 7. UI/UX

Premium SaaS feel. Inspiration: Linear, Stripe, Notion, Vercel, modern enterprise software. Do not copy their branding or layouts.
Brand: deep navy, white, soft neutrals, electric blue accent, emerald success, amber warning, red error. Inter or Geist. Minimal, whitespace, subtle borders, restrained shadows, consistent radii, clean cards and tables. Full standards in `docs/DESIGN_SYSTEM.md`.

Public navigation: Home, Opportunities, Talent, Companies, About, Login, Get Started.
Individual navigation: Overview, My Profile, My Passport, Opportunities, Applications, AI Career Twin, Challenges, Teams, Notifications, Settings.
Recruiter navigation: Overview, Jobs, Discover Talent, Applications, Candidate Pipeline, Interviews, Analytics, Team Management, Settings.

Every page: clear heading, short explanation, obvious primary action, helpful empty states, loading and skeleton states, error states, success messages, responsive layout, accessible controls. Destructive actions require confirmation.

## 8. Dashboards and analytics

Individual: profile completion, recommended opportunities, applications, upcoming interviews, portfolio activity, career roadmap, recommended skills.
Recruiter: active jobs, applicants, shortlisted, interviews, offers, hires, hiring funnel, applications over time, job performance, recruiter workload.
Actual database data only. Charts support date filters and empty datasets. Sample data is labeled.

## 9. AI engineering

Features: resume extraction, skill extraction, job description generation, candidate-job matching, career recommendations, skill gap analysis, interview preparation, roadmap generation.
Requirements: structured JSON, Zod validation, error handling, timeouts, retry where appropriate, secure keys, processing status, duplicate-processing prevention, safe logging, user confirmation for important changes.
Resumes and external content are untrusted. Protect against prompt injection. No sensitive attributes in scoring. No automated hiring or rejection. Explain recommendations and limitations.

## 10. Security and privacy

Secure authentication, server-side authorization, RLS, RBAC, organization isolation, input validation, secure uploads (size limits, MIME validation), rate limiting where appropriate, environment variable protection, audit logs, privacy controls, account deletion, data export.
Never expose service-role or private API keys in frontend code. Never let one user read another user's private data without authorization.
Details in `docs/SECURITY.md`.

## 11. Performance and accessibility

Desktop, laptop, tablet, mobile. Optimize queries, API response times, rendering, images, navigation, bundle size, large datasets. Pagination and caching. Accessible HTML, keyboard navigation, readable contrast.

## 12. Roadmap

Ten phases, built in order: see `docs/PROJECT_PLAN.md`. Do not build all phases at once. Do not skip phases.

## 13. Phase execution rules

See `docs/DEVELOPMENT_RULES.md`. Summary: one phase at a time, detailed report at the end of each, explicit approval before the next phase.

## 14. Cursor rules and efficiency

Persistent rules: `.cursor/rules/hiredesk.mdc`. Prefer small focused changes. Inspect existing components before creating new ones. Keep business logic out of presentation components. Avoid unnecessary packages and duplicated code.

## 15. Testing and quality

Workflows to test:
- Individual: registration → profile creation → resume upload → confirm resume details → create portfolio → discover opportunity → apply → track application.
- Recruiter: registration → organization creation → job creation → publish → receive application → review candidate → shortlist → schedule interview → update status.
- Security: user A cannot read user B's private records; recruiters cannot access unauthorized organizations; candidates cannot read other candidates' private resumes; unauthorized users cannot reach admin routes; API endpoints enforce permissions.
- Responsive testing at mobile, tablet, and desktop widths.
- Critical errors fixed before a phase is marked complete.

## 16. Final acceptance criteria

The project is complete only when:
- Authentication works.
- Role-based permissions work.
- User profiles persist correctly.
- Resume uploads work.
- Opportunity discovery works.
- Applications persist correctly.
- Recruiters can manage vacancies.
- Candidate pipeline works.
- AI features return validated responses.
- Dashboards display actual data.
- Privacy controls work.
- The interface is responsive.
- Major workflows are tested.
- Security policies are verified.
- Production build succeeds.
- Deployment instructions exist.
- Documentation is complete.

Not acceptable: a visually attractive app with non-functional buttons, a large set of disconnected pages, or a fake AI demonstration.

## 17. Operating principle

Treat HireDesk as a real international SaaS product that real users and companies could trust. One phase at a time. Test everything. Document everything. Never skip a step.
