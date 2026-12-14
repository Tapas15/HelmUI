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

---

## Specialized Profile: Elderly Independent Living (merged)

> Merged from former Domain Plan 16 (Elderly Independent Living). This is a specialized profile under Person & Family, not a separate domain.

### Purpose
Help older adults live more independently by coordinating everyday activities, family communication, appointments, reminders, essential services and emergency assistance through a voice-first personal AI agent.

The agent acts as a personal companion and coordination assistant while keeping the individual and their authorised family members in control.

### Workspace categories
- Personal Profile & Preferences
- Daily Routine & Check-ins
- Family & Caregiver Coordination
- Emergency & Safety Assistance
- Medication & Health Routine Reminders
- Medical Appointments & Records
- Household & Essential Services
- Communication & Social Connection
- Transport & Mobility Assistance
- Personal Documents & Information

### Workflows

#### EIL1. Personal Onboarding
1. Start a conversation with the individual.
2. Collect basic profile information and communication preferences.
3. Identify authorised family members and emergency contacts.
4. Record accessibility, language and voice preferences.
5. Configure daily routines and assistance preferences.
6. Record important contacts and essential information with consent.
7. Configure notification and privacy permissions.
8. Request confirmation of the personal assistance setup.

#### EIL2. Daily Safety Check-in
1. Trigger a scheduled check-in.
2. Contact the individual through voice or an approved communication channel.
3. Ask about their general well-being and whether assistance is needed.
4. Record their response.
5. Identify missed check-ins or requests for help.
6. Follow the configured escalation protocol.
7. Notify authorised family members when permitted.
8. Record the check-in and any follow-up actions.

#### EIL3. Emergency SOS & Assistance
1. Receive an explicit emergency request or configured emergency alert.
2. Identify the individual and retrieve their authorised emergency profile.
3. Determine the type of assistance requested.
4. Execute the pre-authorised emergency contact protocol.
5. Notify designated family members or caregivers.
6. Provide relevant location information only when available and authorised.
7. Assist with contacting local emergency services when requested or configured.
8. Record the event and communication history.

#### EIL4. Medication & Health Routine Reminders
1. Retrieve the individual's configured medication and routine schedule.
2. Trigger reminders at the scheduled times.
3. Notify the individual through their preferred channel.
4. Ask whether they have completed the reminder task.
5. Record their response.
6. Identify missed or unconfirmed reminders.
7. Notify an authorised caregiver according to configured permissions.
8. Generate a routine completion summary.

#### EIL5. Medical Appointment Coordination
1. Receive an appointment request.
2. Retrieve available doctor, clinic or hospital information.
3. Identify preferred dates and times.
4. Check available appointment options.
5. Prepare the appointment request.
6. Request confirmation before booking.
7. Send authorised booking or follow-up communication.
8. Record appointment details and notify the individual or authorised family member.

#### EIL6. Health Information & Document Management
1. Receive medical documents or health information.
2. Extract relevant document details.
3. Categorise prescriptions, reports, invoices and appointment records.
4. Organise documents by date and category.
5. Retrieve requested historical information.
6. Identify missing or unclear documents.
7. Share information only with authorised recipients.
8. Maintain a retrievable document history.

#### EIL7. Family Communication & Coordination
1. Receive a request to contact a family member.
2. Retrieve the authorised contact information.
3. Identify the communication purpose.
4. Prepare a message or call request.
5. Request confirmation before sending or calling.
6. Execute the authorised communication.
7. Record the communication outcome.
8. Update relevant family coordination tasks.

#### EIL8. Household & Essential Service Management
1. Receive a household assistance request.
2. Identify the service required.
3. Retrieve preferred providers or available service options.
4. Compare available information.
5. Prepare a booking or service request.
6. Request approval before confirming paid services.
7. Send the authorised request.
8. Track service completion and outstanding actions.

#### EIL9. Transport & Mobility Assistance
1. Receive a transport request.
2. Identify the destination and preferred travel time.
3. Retrieve available transport options.
4. Check accessibility requirements where supported.
5. Present suitable options.
6. Request confirmation before booking.
7. Share trip information with authorised contacts when permitted.
8. Track booking status and completion.

#### EIL10. Social Connection & Daily Companion
1. Receive a conversation or companionship request.
2. Retrieve permitted personal preferences and interests.
3. Start a voice or text conversation.
4. Assist with reminders about family calls and social activities.
5. Help coordinate participation in community activities.
6. Record requested follow-up activities.
7. Respect communication preferences and privacy.
8. Provide a daily activity summary when requested.

#### EIL11. Suspicious Communication & Fraud Assistance
1. Receive a suspicious message, call details or document.
2. Extract relevant communication information.
3. Identify suspicious requests, links or payment demands.
4. Explain potential warning signs.
5. Retrieve trusted contact information when available.
6. Prepare a verification request to a trusted person or institution.
7. Request approval before sharing information or taking action.
8. Record the incident and recommended follow-up.

### Important boundary
Helm provides assistance, reminders, communication and coordination. It does not diagnose medical conditions, prescribe medication, change treatment, independently determine whether a person is medically safe, or replace emergency services.

Missed check-ins are not proof of an emergency. Fall detection requires supported sensors or a validated external detection system; ordinary voice conversations cannot reliably detect falls. Emergency actions must follow explicitly configured permissions and escalation protocols. Payments, sensitive information sharing and medical decisions require appropriate human authorisation.
