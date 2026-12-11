# Privacy and data protection design

Mutuals is an adult-only MVP. This document records a proposed production approach and the controls available for evaluation. A qualified legal review must determine the obligations and commencement dates that apply to the intended operator and launch. India's Digital Personal Data Protection Act, 2023 and Digital Personal Data Protection Rules, 2025 use phased commencement. Review the published notices and applicable amendments before rollout. [Act and commencement materials](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) · [Gazetted DPDP Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)

## Separation and consent

- Mutuals never automatically creates dating profiles from eLitmus recruitment records. Signup, profile creation, and notices are separate and voluntary. The app has no integration with employer or recruitment portals, no candidate imports, and no employer-facing access to dating profiles. A future recruitment-data proposal would need a separate, explicit and purpose-specific opt-in and legal review.
- Collect email for account access, date of birth for the adult eligibility gate, and the limited profile and preference fields that support the service. Store coarse city or hometown. The app collects no Aadhaar, contact lists, precise member location, or payment credentials. Checkout is simulated.
- Optional Table overlap sharing and Gemini processing have separate settings. Settings records changes and withdrawals with notice versions. Withdrawal applies to future disclosure and provider use. Production should explain processor retention and limits on deleting already-processed information.

## Individual requests and retention

- Provide a clear, standalone notice in supported languages describing purposes, fields, recipients, and ways to exercise rights. Keep consent distinct from invitations, unrelated marketing, or reuse. Production should record the notice shown at each consent and make withdrawal as easy as acceptance.
- The owner can download a scoped JSON export and correct account profile data. A production access workflow should also handle processing and sharing summaries, grievances, correction, erasure, and nominee requests where applicable. Contact supplies the operator's route for requests outside the app export, including cases where a person cannot sign in.
- The MVP deletes account-linked rows and the stored profile photo through password-confirmed account deletion. This is a multi-service operation. Define production retention for backups, safety evidence and incident records, including lawful holds, timed deletion, restore handling, and an auditable deletion queue.

## Operational controls before a pilot

- Define the Data Fiduciary, privacy contact, escalation process, and response timelines. Appoint staff with documented decision rights for moderation and verify staff access regularly. Use MFA for operators and consider a separate moderation role with narrower permissions.
- Review processor agreements, international transfer restrictions and hosting regions for Supabase, Vercel and Google. Verify provider retention, incident response and access logging. Keep service credentials server-side and isolate the evaluator project from any customer environment.
- Define and test breach triage and required notifications, including affected-person communication and regulator reporting where applicable. Run a privacy impact and threat assessment before inviting real users. This MVP uses self-reported age and verified email access. Assess proportionate age assurance with legal review and avoid collecting identity documents by default.
