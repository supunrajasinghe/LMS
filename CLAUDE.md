# Project Specification: Sri Lankan Tuition & Online Class LMS

## 1. Project Overview & Architecture
Build a modern, single-application **Learning Management System (LMS)** tailored for Sri Lankan tuition classes (e.g., A/L classes) using **Next.js (App Router, TypeScript)**.
- **Single App, Role-Based Routing:** Both `STUDENT` and `ADMIN` (Teacher) use the same Next.js app. After authentication, users are routed based on their `role` (`STUDENT` -> `/dashboard`, `ADMIN` -> `/admin`).
- **UI/UX Direction:** Clean, modern, high-trust educational aesthetic (EdTech 2026/2027 style). Ensure crisp typography that renders both English and Sinhala Unicode cleanly (`Inter` + `Noto Sans Sinhala`). Mobile-first responsive design (crucial since most students access via mobile phones).

---

## 2. Tech Stack & Conventions
- **Framework:** Next.js 15+ (App Router, Server Actions, TypeScript)
- **Styling & UI:** Tailwind CSS + `shadcn/ui` + `lucide-react` icons
- **Database:** MongoDB with Mongoose (or native MongoDB driver with clean repository/model pattern)
- **Authentication:** **Better Auth** (Email/Password & Phone/OTP ready, custom user fields for `role`, `school`, `district`, `examYear`, `studentCode`)
- **Storage:** **Cloudflare R2** (S3-compatible SDK `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`)
  - **Public Bucket (`R2_PUBLIC_BUCKET`):** Public/free learning materials, past papers, blog/home resources, thumbnails.
  - **Private Bucket (`R2_PRIVATE_BUCKET`):** Paid Tutes (PDFs), Paid Papers, Student bank slips, Student uploaded answer sheets (photos), and Teacher marked answer sheets.
- **Deployment Target:** Self-hosted VPS via Dokploy (Node.js runtime, standard environment variables, no Vercel-specific proprietary APIs).

---

## 3. Core User Roles & Routing Structure

### Public Routes (No Login Required)
- `/` — **Landing & Free Learning Hub:** Hero section introducing the teacher/institute, class schedules, and a **Public Learning Materials** showcase (Free Past Papers, Model Papers, Notes, Free YouTube Seminar links) filterable by category/year.
- `/materials` — Full searchable archive of free/public PDFs and resources.
- `/login` & `/register` — Unified auth pages powered by Better Auth. Students register with Name, Email/Phone, Password, School, District, and Exam Year (auto-generate a unique `studentCode` like `STU-2026-001`).

### Student Routes (`/dashboard/*` - Protected: `role === 'STUDENT'`)
- `/dashboard` — Overview of enrolled batches, active/expired monthly cards, upcoming exams, and recent grades.
- `/dashboard/classes` — View batches and monthly modules. Shows lock/unlock status per month based on active `StudentCard`.
- `/dashboard/classes/[batchId]/[month]` — Unlocked content viewer:
  - Embedded lessons (YouTube Unlisted / Video player).
  - **Paid Tutes & Papers:** Download/view via short-lived (5-min) R2 Presigned URLs (prevents link sharing).
  - **Online MCQ Exams:** Timed exam interface with auto-grading, instant score, answer review, and teacher explanations.
  - **Essay / Structured Papers:** Download question PDF + **Multi-Photo Answer Uploader** (captures directly from mobile camera or gallery, performs **client-side image compression** via `browser-image-compression` before uploading to R2 Private Bucket). View graded marks, teacher feedback, and annotated images once marked.
- `/dashboard/payments` — View monthly card history (`ACTIVE`, `PENDING`, `EXPIRED`). Submit manual bank deposit slip (image upload to R2) for a specific batch & month. (Architecture must keep a clean `paymentMethod` hook ready for **PayHere** checkout & webhook integration).

### Admin Routes (`/admin/*` - Protected: `role === 'ADMIN'`)
- `/admin` — Analytics summary (total students, active cards this month, pending slip approvals, ungraded essay submissions, monthly revenue).
- `/admin/batches` — Create/manage Batches (e.g., "2026 A/L Theory", "2026 Revision") and monthly fee amounts.
- `/admin/materials` — Upload Tutes, Notes, Past Papers, and Video lessons.
  - Toggle visibility: **`PUBLIC` (Free on Home Page)** vs **`PAID` (Locked to specific Batch + Month)**.
- `/admin/exams` — Create MCQ Exams (rich question builder with optional image per question, 4-5 options, correct option, explanation, timer duration) and Essay Papers. Toggle `PUBLIC` vs `PAID` (Batch + Month).
- `/admin/submissions` — **Paper Marking Interface:** Filter ungraded Essay/Structured submissions, view student-uploaded photos with zoom/rotate controls, enter marks, write feedback comments, and optionally upload corrected/annotated images.
- `/admin/payments` — **Card & Payment Management:**
  - **Slip Approval Queue:** View uploaded bank slips and click **Approve** (automatically activates `StudentCard` for that student/batch/month) or **Reject** with reason.
  - **Manual Cash Card Marking:** Search student by name, email, phone, or `studentCode`, select Batch & Month, and mark Card as `PAID (CASH)` in one click.

---

## 4. Database Schema Design (MongoDB / Mongoose)

1. **`User` (Extended Better Auth User)**
   - `name`, `email`, `phone`, `role`: `'STUDENT' | 'ADMIN'` (default `'STUDENT'`)
   - `studentCode`: String (unique auto-generated ID, e.g., `ST-1001`)
   - `school`: String, `district`: String, `examYear`: String

2. **`Batch`**
   - `title`: String (e.g., `"2026 A/L Political Science Theory"`)
   - `description`: String, `examYear`: String, `monthlyFee`: Number, `isActive`: Boolean

3. **`StudentCard` (Monthly Access Control)**
   - `studentId`: ObjectId (ref `User`)
   - `batchId`: ObjectId (ref `Batch`)
   - `month`: String (format `"YYYY-MM"`, e.g., `"2026-12"`)
   - `status`: `'ACTIVE' | 'PENDING' | 'EXPIRED'`
   - `paymentId`: ObjectId (ref `Payment`)
   - *Compound Unique Index:* `{ studentId: 1, batchId: 1, month: 1 }`

4. **`Payment`**
   - `studentId`: ObjectId, `batchId`: ObjectId, `month`: String, `amount`: Number
   - `method`: `'BANK_SLIP' | 'CASH' | 'PAYHERE'`
   - `status`: `'PENDING' | 'COMPLETED' | 'REJECTED'`
   - `slipR2Key`: String (optional, for `BANK_SLIP`)
   - `payhereOrderId`: String (optional, reserved for Phase 4 PayHere webhook)
   - `verifiedBy`: ObjectId (ref `User` - Admin who approved/marked), `notes`: String

5. **`Material` (Tutes, Past Papers, Videos)**
   - `title`: String, `description`: String
   - `type`: `'TUTE' | 'PAST_PAPER' | 'MODEL_PAPER' | 'SYLLABUS' | 'VIDEO'`
   - `visibility`: `'PUBLIC' | 'PAID'`
   - `batchId`: ObjectId (required if `PAID`), `month`: String (required if `PAID`)
   - `r2Key`: String (stored in Public R2 if `PUBLIC`, Private R2 if `PAID`)
   - `videoUrl`: String (optional YouTube/Embed URL)

6. **`Exam` (MCQ & Essay Papers)**
   - `title`: String, `type`: `'MCQ' | 'ESSAY'`
   - `visibility`: `'PUBLIC' | 'PAID'`
   - `batchId`: ObjectId (optional), `month`: String (optional)
   - `durationMinutes`: Number
   - `paperR2Key`: String (for `ESSAY` PDF)
   - `questions`: Array of `{ questionText, questionImageR2Key, options: string[], correctOptionIndex: number, explanation: string }`

7. **`Submission`**
   - `examId`: ObjectId, `studentId`: ObjectId, `submittedAt`: Date
   - `mcqAnswers`: Array of `{ questionIndex: number, selectedOptionIndex: number }`
   - `score`: Number, `totalMarks`: Number
   - `essayImageR2Keys`: Array of Strings (student uploaded answer photos)
   - `status`: `'SUBMITTED' | 'GRADED'`
   - `teacherFeedback`: String, `correctedImageR2Keys`: Array of Strings

---

## 5. Security & Access Control Rules
- **Middleware & Server Guards:** Protect `/dashboard/*` and `/admin/*` via Next.js middleware + server-side session checks (`auth.api.getSession`). Never rely solely on client-side redirects.
- **Paid Content Gate:** Before generating a Cloudflare R2 Presigned URL for any `PAID` Material or Exam, the server MUST query `StudentCard` where `{ studentId, batchId, month, status: 'ACTIVE' }`. If not found, return `403 Forbidden`.
- **Client-Side Image Compression:** Enforce client-side compression (`maxWidthOrHeight: 1600`, `maxSizeMB: 0.8`) on student essay answer photos and bank slips before uploading to R2 to keep mobile data usage low and storage fast.

---

## 6. Phased Implementation Plan
Build this step-by-step. Complete and verify each phase before moving to the next:

- **Phase 1: Project Setup, Auth & Role-Based Layouts**
  - Initialize Next.js (TypeScript, Tailwind, shadcn/ui), MongoDB connection, and Better Auth with custom user fields (`role`, `studentCode`, `school`, `district`, `examYear`).
  - Build polished Public Home Page (`/`) with Free Materials section, `/login`, `/register`, and role-based layouts for `/dashboard` (Student) and `/admin` (Admin).
- **Phase 2: Batches, Materials (Public & Paid) & Card Payment System**
  - Configure Cloudflare R2 utility (Public upload + Private upload + Presigned URL generator).
  - Build Admin Batch creation, Material uploader (`PUBLIC` vs `PAID`), Slip Approval queue, and Manual Cash Card Marking.
  - Build Student Bank Slip uploader and Paid Content access gate.
- **Phase 3: Online MCQ Engine & Photo Essay Marking System**
  - Build Admin MCQ Builder & Essay Paper creator.
  - Build Student timed MCQ player with instant auto-grading & review screen.
  - Build Student multi-photo Essay uploader (with client-side compression) and Admin zoomable photo grading interface.
- **Phase 4: PayHere Integration & Final Polish**
  - Add PayHere checkout initiation endpoint and `/api/webhooks/payhere` handler (`md5sig` verification) to auto-activate `StudentCard` upon `status_code === 2`.