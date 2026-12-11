# Person & Family Workspace (one Helm agent)

## Purpose
Personal/family execution-oriented workspace for everyday assistance, family coordination, safety, health routines, and independent living. **One Helm agent** (one memory, one identity, connected tools) handles this workspace; not multiple specialized agents.

Primary interface is voice/audio conversation. Example intents: "Helm, call my son", "Remind me about my medicine", "I need help".

## Product boundary / safety
- Execution-oriented personal assistant, not a healthcare monitoring/diagnosis product.
- Emergency SOS uses pre-authorized rules to contact family/emergency services without waiting for LLM judgment.
- Sensor-based fall detection requires compatible hardware/integration. Audio alone cannot reliably prove a fall or medical safety.
- Sensitive actions (payments, sharing medical docs, external messages where configured) require explicit confirmation/authorization per policy.

## Architecture (same pattern as other Helm workspaces)
Voice/audio input -> Helm (single main agent: intent/context/memory/preferences) -> workflow selection & execution -> connected tools/apps -> execution result + audio response + activity history.

Each workflow defines:
- **Trigger:** voice request, schedule, or external signal.
- **Required context:** contacts, schedules, preferences, permissions.
- **Execution steps:** deterministic, resumable operations.
- **Approval policy:** automatic, user-confirmed, or family-authorized.
- **Failure handling:** retries, alternate channels, escalation.
- **Execution history:** timestamps, tool actions, results, evidence.

## Workspace sections (UI/navigation)
| Section | What it manages |
| --- | --- |
| Overview | Daily activities and important alerts |
| Emergency & Safety | SOS and emergency workflows |
| Health & Medication | Medication, health routines, appointments |
| Family & Communication | Calls, messages, family coordination |
| Daily Assistance | Shopping, transport, household help |
| Personal Companion | Voice interactions and daily activities |
| Home & Devices | Connected devices and home routines |
| Documents & Administration | Personal documents, bills, reminders |
| Workflows | All reusable workflows |
| Activity History | Completed tasks, calls, execution logs |
| Family Access | Authorized contacts and permissions |
| Identity | Personal preferences and agent identity |

## Reusable workflows

### A. Emergency & Safety
1. **Emergency SOS & Family Notification** (critical)
   - Trigger: voice emergency request or SOS button.
   - Steps: receive request -> assess urgency -> ask if immediate assistance needed (when possible) -> call primary family contact -> if unanswered call next contact -> contact emergency services for suspected life-threatening situation -> share authorized location/emergency info -> track responses and record incident.
2. **Fall Detection & Emergency Assistance**
   - Trigger: connected wearable/home sensor alert.
   - Steps: receive alert -> voice contact person -> ask if injured/needs assistance -> no response or serious injury activates emergency protocol -> call family/emergency services as appropriate -> share location/relevant info -> record incident/response.
3. **Daily Safety Check-in**
   - Trigger: scheduled check-in.
   - Steps: voice check-in -> ask how they feel -> confirm okay -> record outcome -> retry per schedule if unanswered -> notify family if still unreachable -> escalate if other emergency signals present.
4. **Emergency Contact & Doctor Calling**
   - Trigger: voice request.
   - Steps: identify requested contact -> retrieve saved contact info -> initiate call -> communicate request with permission -> record outcome.

### B. Health & Medication
5. **Medication Reminder & Tracking**
   - Trigger: approved medication schedule.
   - Steps: voice reminder at scheduled time -> ask if taken -> record confirmation -> reminder again per rules if unconfirmed -> notify authorized family member for important missed reminders -> maintain medication history.
6. **Doctor Appointment Scheduling**
   - Trigger: voice request.
   - Steps: identify doctor/date/time -> check available slots -> book after confirmation -> add to calendar -> notify family if requested -> send reminders -> coordinate transport if required.
7. **Health Information & Medical Records**
   - Trigger: medical document/report received or voice request.
   - Steps: receive/extract relevant info -> organize by date/type -> retrieve stored records on request -> summarize in simple language -> prepare doctor questions -> share authorized records with doctor/family.
8. **Health Routine & Follow-up**
   - Trigger: approved routine/schedule.
   - Steps: remind scheduled activities -> ask about self-reported symptoms/concerns -> record responses -> identify missed appointments/follow-ups -> help arrange professional consultation when needed -> prepare weekly summary.

### C. Family & Communication
9. **Family Voice & Video Calling**
   - Trigger: voice request.
   - Steps: identify family member from saved contacts -> ask audio or video -> start call via connected service -> notify when connected/failed -> offer message if unanswered.
10. **Family Message & Notification**
    - Trigger: voice message.
    - Steps: convert speech to text -> identify recipient -> prepare message -> read back for confirmation when appropriate -> send via selected channel -> confirm delivery status where available.
11. **Family Event & Visit Coordination**
    - Trigger: voice request.
    - Steps: identify participants -> check connected calendars if authorized -> suggest times -> coordinate confirmations -> create event -> send reminders.
12. **Family Daily Updates**
    - Trigger: schedule or request.
    - Steps: collect approved daily activity info -> organize completed/upcoming activities -> identify pending tasks needing family attention -> prepare concise summary -> share with authorized family members.

### D. Daily Living & Personal Assistance
13. **Grocery & Essential Shopping**
    - Trigger: voice request.
    - Steps: understand items/quantities -> prepare list -> check connected grocery services -> prepare order -> confirm items/pricing/delivery -> place order after authorization -> track delivery/notify.
14. **Transportation & Travel Assistance**
    - Trigger: voice request.
    - Steps: identify pickup/destination/time -> check transport services -> prepare booking -> confirm fare/driver -> book after authorization -> share trip details with family if authorized -> confirm arrival.
15. **Household Service Booking**
    - Trigger: voice request.
    - Steps: understand service needed -> identify provider type -> search connected platforms/saved contacts -> compare providers/pricing -> schedule after confirmation -> notify family if requested -> track completion.
16. **Bills & Payment Reminders**
    - Trigger: schedule or authorized bill source.
    - Steps: retrieve upcoming bills -> identify amount/due date -> remind by voice -> explain simply -> prepare payment when requested -> explicit authorization before payment -> save/retrieve receipts.

### E. Personal Companion & Administration
17. **Personal Voice Companion**
    - Trigger: conversation/routine.
    - Steps: initiate per preferred routine -> understand questions/requests -> answer by voice -> read books/news/messages aloud -> discuss hobbies/interests/daily activities -> remember preferences/relevant context -> offer assistance when requested.
18. **Daily Routine & Activity Management**
    - Trigger: schedule/request.
    - Steps: retrieve daily schedule -> announce upcoming activities -> remind planned tasks -> ask if completed -> update status -> reschedule when requested -> end-of-day summary.
19. **Document & Personal Information Retrieval**
    - Trigger: voice request.
    - Steps: search authorized personal document storage -> retrieve relevant document -> read/summarize contents -> send to authorized recipient when requested -> record important expiry dates -> remind about renewals.
20. **Fraud & Suspicious Communication Protection**
    - Trigger: suspicious message/call/transaction report.
    - Steps: examine available info -> identify common fraud indicators -> explain risk by voice -> advise against sharing OTP/password/banking credentials -> offer to contact trusted family member -> help report suspected fraud with authorization.

## First-release priority
1. Emergency SOS and family calling
2. Daily safety check-in
3. Medication reminders
4. Family voice calling
5. Doctor appointment coordination
6. Daily routine management
7. Grocery and transport assistance
8. Family notifications

## Implementation notes (for later steps)
- Use one shared Helm identity/memory/preferences + per-workflow tool permissions.
- Voice-first UX, but every workflow must also be inspectable in activity/history UI.
- Deterministic/resumable workflow state; explicit approval gates for money, external sharing, and emergency escalations per policy.
- Integrations needed over time: telephony/SMS/WhatsApp, calendar, contacts, documents, payments/bills, maps/transport, grocery/service providers, smart-home/sensors.
