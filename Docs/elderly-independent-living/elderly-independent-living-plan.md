# Domain Plan 16 — Elderly Independent Living

## Purpose
Help older adults live more independently by coordinating everyday activities, family communication, appointments, reminders, essential services and emergency assistance through a voice-first personal AI agent.

The agent acts as a personal companion and coordination assistant while keeping the individual and their authorised family members in control.

## Workspace categories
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

## Workflows

### 1. Personal Onboarding
1. Start a conversation with the individual.
2. Collect basic profile information and communication preferences.
3. Identify authorised family members and emergency contacts.
4. Record accessibility, language and voice preferences.
5. Configure daily routines and assistance preferences.
6. Record important contacts and essential information with consent.
7. Configure notification and privacy permissions.
8. Request confirmation of the personal assistance setup.

### 2. Daily Safety Check-in
1. Trigger a scheduled check-in.
2. Contact the individual through voice or an approved communication channel.
3. Ask about their general well-being and whether assistance is needed.
4. Record their response.
5. Identify missed check-ins or requests for help.
6. Follow the configured escalation protocol.
7. Notify authorised family members when permitted.
8. Record the check-in and any follow-up actions.

### 3. Emergency SOS & Assistance
1. Receive an explicit emergency request or configured emergency alert.
2. Identify the individual and retrieve their authorised emergency profile.
3. Determine the type of assistance requested.
4. Execute the pre-authorised emergency contact protocol.
5. Notify designated family members or caregivers.
6. Provide relevant location information only when available and authorised.
7. Assist with contacting local emergency services when requested or configured.
8. Record the event and communication history.

### 4. Medication & Health Routine Reminders
1. Retrieve the individual's configured medication and routine schedule.
2. Trigger reminders at the scheduled times.
3. Notify the individual through their preferred channel.
4. Ask whether they have completed the reminder task.
5. Record their response.
6. Identify missed or unconfirmed reminders.
7. Notify an authorised caregiver according to configured permissions.
8. Generate a routine completion summary.

### 5. Medical Appointment Coordination
1. Receive an appointment request.
2. Retrieve available doctor, clinic or hospital information.
3. Identify preferred dates and times.
4. Check available appointment options.
5. Prepare the appointment request.
6. Request confirmation before booking.
7. Send authorised booking or follow-up communication.
8. Record appointment details and notify the individual or authorised family member.

### 6. Health Information & Document Management
1. Receive medical documents or health information.
2. Extract relevant document details.
3. Categorise prescriptions, reports, invoices and appointment records.
4. Organise documents by date and category.
5. Retrieve requested historical information.
6. Identify missing or unclear documents.
7. Share information only with authorised recipients.
8. Maintain a retrievable document history.

### 7. Family Communication & Coordination
1. Receive a request to contact a family member.
2. Retrieve the authorised contact information.
3. Identify the communication purpose.
4. Prepare a message or call request.
5. Request confirmation before sending or calling.
6. Execute the authorised communication.
7. Record the communication outcome.
8. Update relevant family coordination tasks.

### 8. Household & Essential Service Management
1. Receive a household assistance request.
2. Identify the service required.
3. Retrieve preferred providers or available service options.
4. Compare available information.
5. Prepare a booking or service request.
6. Request approval before confirming paid services.
7. Send the authorised request.
8. Track service completion and outstanding actions.

### 9. Transport & Mobility Assistance
1. Receive a transport request.
2. Identify the destination and preferred travel time.
3. Retrieve available transport options.
4. Check accessibility requirements where supported.
5. Present suitable options.
6. Request confirmation before booking.
7. Share trip information with authorised contacts when permitted.
8. Track booking status and completion.

### 10. Social Connection & Daily Companion
1. Receive a conversation or companionship request.
2. Retrieve permitted personal preferences and interests.
3. Start a voice or text conversation.
4. Assist with reminders about family calls and social activities.
5. Help coordinate participation in community activities.
6. Record requested follow-up activities.
7. Respect communication preferences and privacy.
8. Provide a daily activity summary when requested.

### 11. Suspicious Communication & Fraud Assistance
1. Receive a suspicious message, call details or document.
2. Extract relevant communication information.
3. Identify suspicious requests, links or payment demands.
4. Explain potential warning signs.
5. Retrieve trusted contact information when available.
6. Prepare a verification request to a trusted person or institution.
7. Request approval before sharing information or taking action.
8. Record the incident and recommended follow-up.

## Important boundary
Helm provides assistance, reminders, communication and coordination. It does not diagnose medical conditions, prescribe medication, change treatment, independently determine whether a person is medically safe, or replace emergency services.

Missed check-ins are not proof of an emergency. Fall detection requires supported sensors or a validated external detection system; ordinary voice conversations cannot reliably detect falls. Emergency actions must follow explicitly configured permissions and escalation protocols. Payments, sensitive information sharing and medical decisions require appropriate human authorisation.
