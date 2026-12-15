export type ShapeId =
  | "orb"
  | "resume"
  | "city"
  | "magnifier"
  | "match"
  | "gradcap"
  | "capitol"
  | "envelope";

export interface TourSection {
  /** Small upper line in the bottom timeline. */
  tick: string;
  /** Lower, bolder line in the bottom timeline. */
  label: string;
  /** Word set in 3D letters around the edge of the disc. Keep it under ~13 characters. */
  discWord: string;
  /** The stippled object standing on the disc. */
  shape: ShapeId;
  /** Dark sections invert the whole scene (used for the first and last screens). */
  dark?: boolean;
  title: string;
  kicker: string;
  lead: string;
  body?: string;
  listTitle?: string;
  list?: string[];
  meta?: string;
}

export const tourSections: TourSection[] = [
  {
    tick: "Hi",
    label: "Intro",
    discWord: "TALENTHUB AI",
    shape: "orb",
    dark: true,
    title: "TalentHub AI",
    kicker: "The AI employment platform",
    lead: "One place where job seekers, employers, recruiters, universities and government programs meet.",
    body: "Scroll through the platform one audience at a time. Each stop shows who it is for and what they get.",
  },
  {
    tick: "01",
    label: "Job seekers",
    discWord: "JOB SEEKERS",
    shape: "resume",
    title: "Job seekers",
    kicker: "Build a career, not just a resume",
    lead: "A profile that does the work: resumes, cover letters and applications in one place.",
    body: "Write your experience once. TalentHub turns it into a resume tuned for every role, tracks every application, and tells you when a matching job opens.",
    listTitle: "What you get",
    list: [
      "AI resume builder with ATS-ready versions per role",
      "Cover letters drafted from the job description",
      "Skill, education and project profile in one hub",
      "Saved jobs and smart job alerts",
      "Video resume and portfolio links",
    ],
    meta: "Resume · Cover letter · Alerts · Tracking",
  },
  {
    tick: "02",
    label: "Employers",
    discWord: "EMPLOYERS",
    shape: "city",
    title: "Employers",
    kicker: "Hire the right people, faster",
    lead: "Post a role, define your own pipeline, and see the best-fit candidates first.",
    body: "Company pages, verified profiles and a pipeline you shape yourself. Every stage, note and interview lives on the application, so the whole team sees the same picture.",
    listTitle: "What you get",
    list: [
      "Job posts with custom pipeline stages",
      "Verified company page and employer brand",
      "Team roles for hiring managers and HR",
      "Interviews, feedback and offers in one flow",
      "Billing and plans that scale with hiring",
    ],
    meta: "Jobs · Pipeline · Team · Offers",
  },
  {
    tick: "03",
    label: "Recruiters",
    discWord: "RECRUITERS",
    shape: "magnifier",
    title: "Recruiters",
    kicker: "Find and rank talent with AI",
    lead: "A full ATS with search that understands skills, not just keywords.",
    body: "Search the talent pool by what people can actually do. Tag, note, and move candidates between stages, and reach out with templates that keep your voice.",
    listTitle: "What you get",
    list: [
      "Semantic candidate search and ranking",
      "Talent pools, tags and private notes",
      "Email templates and bulk outreach",
      "Interview scheduling with feedback forms",
      "Real-time chat with candidates",
    ],
    meta: "ATS · Talent pools · Outreach · Chat",
  },
  {
    tick: "04",
    label: "AI tools",
    discWord: "AI MATCHING",
    shape: "match",
    title: "AI at the core",
    kicker: "Matching, coaching and insight",
    lead: "Every side of the platform is backed by AI that explains its suggestions.",
    body: "Jobs and people are matched on meaning, not exact words. Candidates practise with an interview coach; employers see where the pipeline slows down and why.",
    listTitle: "What it does",
    list: [
      "Semantic job ↔ candidate matching",
      "Resume parsing and scoring",
      "AI interview coach with feedback",
      "Hiring analytics: time to hire, drop-off, diversity",
      "Suggestions you can see the reasons for",
    ],
    meta: "Matching · Parsing · Coach · Analytics",
  },
  {
    tick: "05",
    label: "Universities",
    discWord: "UNIVERSITIES",
    shape: "gradcap",
    title: "Universities",
    kicker: "Connect graduates to real careers",
    lead: "Career offices get a direct line between their students and employers.",
    body: "Publish internships and graduate programs, follow where alumni land, and bring employers to career fairs without spreadsheets.",
    listTitle: "What you get",
    list: [
      "University profile with verified students",
      "Internships and graduate programs",
      "Placement tracking and outcome reports",
      "Career-fair and event pages",
    ],
    meta: "Students · Internships · Outcomes",
  },
  {
    tick: "06",
    label: "Government",
    discWord: "GOVERNMENT",
    shape: "capitol",
    title: "Government",
    kicker: "Workforce programs at scale",
    lead: "Public employment programs run on the same platform as the jobs they fill.",
    body: "Agencies publish programs, track participants and see regional labour data in one place, alongside the employers and training centers they work with.",
    listTitle: "What you get",
    list: [
      "Program pages and participant tracking",
      "Regional labour-market dashboards",
      "Partnerships with employers and training centers",
      "Exportable reports for public accountability",
    ],
    meta: "Programs · Dashboards · Reports",
  },
  {
    tick: "Now",
    label: "Get started",
    discWord: "JOIN TODAY",
    shape: "envelope",
    dark: true,
    title: "Get started",
    kicker: "TalentHub AI is in early access",
    lead: "Create your profile or bring your hiring team. It takes a few minutes.",
  },
];
