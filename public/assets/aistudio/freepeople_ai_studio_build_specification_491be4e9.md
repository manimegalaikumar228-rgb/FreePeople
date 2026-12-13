# Product & Engineering Specification: FreePeople (Internal Case Management App)

## 1. Overview & Purpose
**FreePeople** is an internal operations and case management web application built for a digital user-rights organization that advocates on behalf of individuals experiencing account suspensions, safety violations, or moderation disputes against major Social Networking Services (SNS). 

This application is an **interactive portfolio demo prototype** built to replace a fragile no-code (Softr) prototype. It must run entirely client-side with rich, realistic pre-seeded mock data persisted in `localStorage` (with a subtle "Reset Demo Data" utility in settings/footer), zero external database dependencies, and native integration with the **Google Gemini API (`@google/genai`)** for live AI case summarization, outreach drafting, and natural-language case querying.

---

## 2. Visual Aesthetic & Design System
* **Theme:** High-Contrast Legal/Ops SaaS (inspired by Linear, Stripe, and modern legal-tech tools).
* **Surfaces & Borders:** Pure white (`#FFFFFF`) primary surfaces, ultra-light cool gray (`#F8FAFC` / `slate-50`) secondary backgrounds, and razor-thin `1px` borders (`#E2E8F0` / `slate-200`). Avoid heavy drop shadows, decorative stock gradients, or cluttered card headers.
* **Typography:** Clean geometric sans-serif (`Inter` or system sans) with monospace (`JetBrains Mono` / `font-mono`) for Case IDs (e.g., `UR-2026-0014`, `CR-2025-0008`), dates, and audit timestamps.
* **Color Palette:** Monochrome charcoal/slate (`#0F172A` primary text, `#475569` secondary text) paired with crisp semantic status badges (subtle tinted background + high-contrast text + 1px border):
  * `Under Review`: Slate / Neutral (`bg-slate-100 text-slate-700 border-slate-200`)
  * `Platform Response Pending`: Violet / Indigo (`bg-indigo-50 text-indigo-700 border-indigo-200`)
  * `In Mediation`: Amber (`bg-amber-50 text-amber-700 border-amber-200`)
  * `Escalated`: Rose / Crimson (`bg-rose-50 text-rose-700 border-rose-200`)
  * `Pending Admin Approval`: Sky / Cyan (`bg-sky-50 text-sky-700 border-sky-200`)
  * `Decision Issued - Upheld`: Emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`)
  * `Decision Issued - Overturned`: Orange (`bg-orange-50 text-orange-700 border-orange-200`)
  * `Closed - Resolved`: Teal / Green (`bg-teal-50 text-teal-800 border-teal-200`)

---

## 3. Users, Roles & Permissions (Instant Demo Role Switcher)
Because this is a portfolio prototype, there is **no login/logout screen** and **no public external user portal**. Instead, include an interactive **User / Role Switcher** pinned to the bottom of the left navigation sidebar so reviewers can test permissions in real time.

### Pre-configured Team Roster:
1. **Tariq Al-Mansoor** (`tariq.almansoor@freepeople.org`) — **Role: `Admin`** (Operations Lead)
2. **Jan de Jong** (`jan.dejong@freepeople.org`) — **Role: `Case Worker`** (Senior Advocate)
3. **Manimegalai Kumar** (`manimegalai.k@freepeople.org`) — **Role: `Case Worker`** (Platform Liaison)
4. **Elena Rostova** (`elena.rostova@freepeople.org`) — **Role: `Case Worker`** (Case Specialist)

### Role-Based Access Control (RBAC) Matrix:
| Capability / Action | Case Worker | Admin |
| :--- | :---: | :---: |
| View all cases (Tiles, Table, Kanban, Dashboard) & "My Cases" | Yes | Yes |
| Submit a new internal intake case | Yes | Yes |
| Reassign a case to another Case Worker | Yes | Yes |
| Add internal comments & draft outreach emails via Gemini | Yes | Yes |
| Enter Mediator Decision / Resolution Notes | Yes | Yes |
| Submit a finalized case for closure | Moves case to `Pending Admin Approval` | Can close directly (`Closed - Resolved`) |
| **Admin Approval Queue:** Approve & Close (`Closed - Resolved`) | No | **Yes** |
| **Admin Approval Queue:** Reject / Send Back to Case Worker (with required feedback note) | No | **Yes** |
| **Escalate Case** (marks priority `Escalated`, re-routes/locks high-priority flag) | No | **Yes** |
| **Data Management:** Bulk status override, edit core case metadata, delete/archive test records | No | **Yes** |

---

## 4. Hardcoded Domain Schema & Data Model
Do **not** include a "Complaint Category" taxonomy or allow adding custom platforms. Keep the data schema strict and clean:

* **Hardcoded SNS Platforms (exact list of 6):**
  1. `Instagram`
  2. `TikTok`
  3. `X`
  4. `YouTube`
  5. `WhatsApp`
  6. `Facebook`
* **Account Status options:** `Available`, `No information`, `Not available`
* **Case Status options:**
  * `Under Review`
  * `Platform Response Pending`
  * `In Mediation`
  * `Escalated`
  * `Pending Admin Approval`
  * `Decision Issued - Upheld`
  * `Decision Issued - Overturned`
  * `Closed - Resolved`

### Case Record Object Schema:
```typescript
interface CaseComment {
  id: string;
  authorName: string;
  authorRole: 'Admin' | 'Case Worker';
  timestamp: string;
  text: string;
  type?: 'comment' | 'approval_rejection' | 'escalation' | 'system';
}

interface CaseRecord {
  id: string; // e.g., "UR-2026-0014" or "CR-2025-0008"
  complainantName: string;
  complainantEmail: string;
  platform: 'Instagram' | 'TikTok' | 'X' | 'YouTube' | 'WhatsApp' | 'Facebook';
  accountStatus: 'Available' | 'No information' | 'Not available';
  requestDate: string; // ISO date string
  complaintDetails: string;
  evidenceFileName?: string;
  assignedToId: string; // References team member ID
  status: CaseStatus;
  isEscalated: boolean;
  aiSummary?: string;
  mediatorDecision?: {
    outcome: 'Upheld' | 'Overturned' | 'Settled / Resolved';
    notes: string;
    decidedBy: string;
    decidedAt: string;
  };
  adminReviewNote?: string;
  comments: CaseComment[];
}
```
*Seed the app with 12–15 realistic, varied cases across all 6 platforms and statuses (including at least 2 cases in `Pending Admin Approval` and 1 in `Escalated` so the Admin workflows are immediately visible upon switching to Tariq Al-Mansoor).*

---

## 5. Information Architecture & Views

### Left Navigation Sidebar (Persistent)
* Brand Header: **FreePeople** wordmark + clean geometric icon.
* Navigation Links:
  1. **Home** (Operational overview & quick stats)
  2. **Cases** (Analytics chart + Tiles / Table / My Cases switcher + Filters)
  3. **Kanban Board** (Interactive drag-and-drop or status-move pipeline)
  4. **Submit Case** (Internal intake form)
  5. **Admin Governance** *(Badge showing count of `Pending Admin Approval` cases; visible to all for transparency, interactive controls active when logged in as `Admin`)*
* Bottom Utility:
  * **AI Case Assistant** trigger button (opens slide-over drawer from anywhere in the app).
  * **Active User / Role Switcher** dropdown showing current user avatar, name, email, and an `ADMIN` or `CASE WORKER` pill.

### View 1: Home Dashboard
* Personalized greeting header (*"Welcome back, [First Name]"*) with role context badge.
* **KPI Summary Row (4 crisp 1px-bordered stat cards):** Active Cases, Pending Platform Response, Pending Admin Approval, Escalated Cases.
* **Quick Navigation Cards:** Clean monochrome action cards to jump into *All Cases*, *Kanban Board*, *Submit New Case*, or *Review Pending Approvals* (if Admin).
* **Recent Activity Feed:** Live stream of recent comments, status changes, and admin approvals across the team.

### View 2: Cases Directory & Analytics
* **Top Analytics Card:** Clean interactive donut/pie chart showing **Cases by Status** (using the exact semantic color palette) alongside a compact breakdown by **SNS Platform**.
* **Sub-navigation Tabs:** `Table` (default high-density ops view), `Tiles` (clean minimalist cards without stock gradient images—displaying Case ID, Status Pill, Platform badge, Complainant Name, Assigned Worker, and quick "View Case" action), and `My Cases` (filtered to current active user).
* **Filter & Search Bar:** Instant text search (by Case ID, Complainant Name, or details) + dropdown filters for **Platform** (the 6 hardcoded options) and **Case Status**, plus an **"Ask AI"** button that opens the AI Case Assistant.

### View 3: Kanban Board
* Columns organized by workflow stage:
  1. `Under Review`
  2. `Platform Response Pending`
  3. `In Mediation`
  4. `Escalated`
  5. `Pending Admin Approval`
  6. `Closed / Decided` (groups `Decision Issued - Upheld`, `Decision Issued - Overturned`, and `Closed - Resolved`)
* Cards show Case ID, Platform pill, Complainant Name, Assigned Worker initials, and an escalation flag if applicable.
* **Governance Rule on Drag/Move:** If a `Case Worker` moves a card to `Closed / Decided`, intercept the action, automatically set status to `Pending Admin Approval`, and show a toast notification: *"Case submitted for Admin approval before final closure."* Only an `Admin` can move a card directly into `Closed / Decided` or `Escalated`.

### View 4: Submit a New Case (Internal Intake)
* Clean single-column form matching the internal intake workflow:
  * **Complainant Name** (required)
  * **Email** (required)
  * **Platform** (segmented selector or dropdown of the 6 hardcoded SNS platforms, required)
  * **Account Status** (`Available`, `No information`, `Not available`, required)
  * **Request Date** (date picker, defaults to today)
  * **Complaint Details** (textarea, required)
  * **Evidence File** (simulated file dropzone storing filename, e.g., `Screenshot_Appeal_2026.pdf`)
  * **Assigned To** (dropdown of team members)
  * **Initial Case Status** (defaults to `Under Review`)

### View 5: Case Details View (Clicking any Case ID)
* **Header Bar:**
  * Case ID (`CR-2025-0008`), current Status Pill, and Escalation badge if active.
  * **Action Buttons:**
    * `Reassign` (Opens modal to reassign to any team member; available to both Admins and Case Workers).
    * `Request Evidence` (Opens Gemini-powered modal to draft an evidence request email to the complainant).
    * `Contact [Platform]` (Dynamic button label e.g., `Contact WhatsApp`, `Contact TikTok`; opens Gemini-powered modal to draft a formal user-rights escalation/mediation notice to that specific SNS platform).
    * **Admin-Only Action Bar (highlighted subtly when active user is `Admin`):**
      * `Escalate Case` (toggles `Escalated` status & logs audit trail).
      * `Edit Case Data` (inline edit mode for Admin data handling).
      * When case is `Pending Admin Approval`: prominent **`Approve & Close`** button and **`Reject / Send Back`** button (opens modal requiring rejection notes for the Case Worker, moving status back to `Under Review` and posting a highlighted rejection banner/comment).
* **AI Case Summary Card:**
  * Displays existing summary or a **"Generate AI Summary"** / **"Regenerate"** button powered by Gemini that synthesizes the complaint details, current status, and comment history into a concise 3-sentence legal/ops brief.
* **Metadata Grid:** Complainant, Email, Platform, Account Status, Submission Date, Assigned To, and clickable Evidence File preview modal.
* **Mediator Decision & Closure Section:**
  * Displays any Admin rejection feedback banner if the case was sent back.
  * Form to record **Mediator Decision** (Outcome selector + Decision Rationale).
  * Submit button adapts dynamically to the active role:
    * If **Case Worker**: Button reads **"Save Decision & Submit for Admin Approval"** -> sets status to `Pending Admin Approval`.
    * If **Admin**: Button reads **"Issue Decision & Close Case"** -> sets status to `Closed - Resolved`.
* **Internal Comments & Audit Thread:**
  * Chronological feed of team comments and system audit events (reassignments, escalations, admin rejections).
  * Comment composer automatically attributes the post to the currently selected user in the Role Switcher.

---

## 6. Gemini AI Integration Specifications (`@google/genai`)
Use the official `@google/genai` SDK (`gemini-2.5-flash`) with clean fallback handling if an API key is not present in the environment. Implement three concrete AI features:

1. **Dynamic Case Summary (`Case Details`):**
   * **Input:** Full JSON context of the selected case (complainant, platform, complaint details, evidence filename, and comment thread).
   * **Prompt instruction:** Act as a senior user-rights case analyst. Produce a crisp, objective 2–3 sentence summary covering the core violation/dispute, current procedural posture, and recommended next action.
2. **Outreach Drafting Modal (`Request Evidence` & `Contact [Platform]`):**
   * **UI:** Opens a clean modal displaying **To** (pre-filled with complainant email or official platform trust & safety alias like `escalations@support.whatsapp.com`), **Subject**, **Tone Selector** (*Formal Legal*, *Urgent Escalation*, *Empathetic Complainant Support*), and an editable **Email Body**.
   * **AI Action:** Automatically generates a tailored draft using Gemini upon opening (with a "Regenerate" button). Clicking **"Log & Send"** appends a system audit note to the case's comment thread and updates status to `Platform Response Pending` (if contacting the SNS).
3. **Global AI Case Assistant (Slide-over Drawer):**
   * Accessible via the **"Ask AI"** button on the Cases/Kanban views or sidebar.
   * Passes the current state of all cases in memory as structured context to Gemini so the user can ask operational questions such as:
     * *"Summarize all escalated or pending approval cases."*
     * *"Which platform has the most unresolved complaints right now?"*
     * *"Draft a weekly status update for Tariq based on Jan's active caseload."*
   * Include 3 clickable starter prompt chips for instant one-click testing.