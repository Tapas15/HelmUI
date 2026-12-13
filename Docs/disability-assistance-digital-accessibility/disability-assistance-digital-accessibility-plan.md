# Domain Plan 18 — Disability Assistance & Digital Accessibility

## Purpose
Help people with disabilities access digital services, operate computers, communicate, manage everyday tasks and interact with applications through accessible voice, text and computer-control interfaces.

The agent should adapt its interaction to the individual's preferences and assistive technology requirements rather than expecting the individual to adapt to conventional interfaces.

## Workspace categories
- Accessibility Profile & Preferences
- Voice & Communication Assistance
- Computer & Application Control
- Web & Digital Service Navigation
- Document Reading & Understanding
- Writing & Communication Support
- Daily Task Assistance
- Education & Employment Access
- Appointment & Service Coordination
- Assistive Technology Integration
- Personal Task & Routine Management
- Accessibility Feedback & Reports

## Workflows

### 1. Accessibility Onboarding
1. Start a conversation with the individual.
2. Collect preferred communication and interaction methods.
3. Identify accessibility requirements voluntarily provided by the individual.
4. Configure voice, text, keyboard and pointer preferences.
5. Identify supported assistive technologies.
6. Configure computer and application permissions.
7. Set up accessible notifications and confirmation preferences.
8. Request confirmation of the accessibility workspace setup.

### 2. Voice-Based Computer Control
1. Receive a voice command.
2. Convert speech into text.
3. Interpret the intended computer action.
4. Identify the active application and available interface context.
5. Determine the required interaction sequence.
6. Validate that the action is permitted.
7. Execute the action through supported computer-control tools.
8. Report the result through the preferred communication method.

### 3. Accessible Web & Application Navigation
1. Receive a website or application navigation request.
2. Identify the target application.
3. Inspect available interface information.
4. Identify buttons, menus, forms and navigation elements.
5. Translate the requested goal into interface actions.
6. Execute supported actions using keyboard, pointer or accessibility APIs.
7. Confirm the resulting application state.
8. Provide an accessible description of the result.

### 4. Document Reading & Understanding
1. Receive a document or image.
2. Extract available text using supported document processing or OCR.
3. Identify headings, paragraphs, tables and important information.
4. Convert the content into a structured representation.
5. Read the requested content through text or speech.
6. Explain complex information in simpler language when requested.
7. Navigate to specific sections or requested information.
8. Preserve document references and source locations where available.

### 5. Writing & Communication Assistance
1. Receive a voice, text or communication request.
2. Identify the intended recipient and purpose.
3. Convert dictated speech into text where required.
4. Prepare a message, email or document draft.
5. Offer supported editing and accessibility assistance.
6. Present the draft in the preferred format.
7. Request approval before sending or publishing.
8. Record the completed communication.

### 6. Form Filling & Digital Service Access
1. Receive a request to complete an online form.
2. Identify the target website or service.
3. Inspect form fields and required information.
4. Retrieve relevant user-provided information with permission.
5. Populate supported fields.
6. Identify missing or invalid information.
7. Present the completed form for review.
8. Request explicit approval before final submission.

### 7. Pointer, Keyboard & GUI Assistance
1. Receive a computer interaction request.
2. Identify the active screen and application.
3. Inspect available UI elements using supported accessibility or visual recognition tools.
4. Identify the target element.
5. Plan the required pointer or keyboard interaction.
6. Execute the action using authorised OS-level controls.
7. Verify the resulting interface state.
8. Provide a clear confirmation or recovery option.

### 8. Education & Employment Accessibility
1. Receive an education or employment assistance request.
2. Identify the relevant task or opportunity.
3. Retrieve required documents and information.
4. Identify accessibility requirements and available accommodations.
5. Assist with accessible applications, forms and communication.
6. Organise deadlines and follow-up activities.
7. Request approval before external submissions.
8. Track completion and outstanding tasks.

### 9. Appointment & Service Coordination
1. Receive an appointment or service request.
2. Identify the destination and required service.
3. Retrieve available providers or service information.
4. Identify accessibility-related requirements.
5. Compare available options using verified information.
6. Prepare a booking or communication request.
7. Request confirmation before booking.
8. Record the appointment and follow-up actions.

### 10. Assistive Technology Integration
1. Identify the user's supported assistive technologies.
2. Retrieve the configured device and application capabilities.
3. Identify the requested interaction.
4. Check compatibility with the available integration.
5. Execute the permitted operation through the appropriate interface.
6. Verify the result.
7. Record integration errors or unsupported actions.
8. Suggest an accessible alternative when the requested operation cannot be performed.

### 11. Personal Routine & Task Assistance
1. Receive a daily task or reminder request.
2. Identify the task and preferred notification method.
3. Add it to the personal task schedule.
4. Trigger the reminder at the configured time.
5. Assist with completing supported digital tasks.
6. Record completion or outstanding actions.
7. Adapt future reminders according to user preferences.
8. Generate a daily task summary when requested.

### 12. Accessibility Feedback & Improvement
1. Receive user feedback about a website, application or workflow.
2. Identify the inaccessible or difficult interaction.
3. Record the affected application and task.
4. Categorise the accessibility barrier.
5. Suggest an alternative interaction where possible.
6. Prepare structured feedback for the relevant service provider.
7. Request approval before submitting feedback.
8. Track the feedback and any reported resolution.

## Important boundary
Helm is an accessibility and digital assistance agent, not a medical or disability assessment system. It must not infer or diagnose disabilities. It must respect the individual's autonomy, privacy and chosen interaction methods.

Computer actions must operate within explicitly granted permissions. High-impact actions, financial transactions, account changes, legal declarations and external submissions require user confirmation. The agent must provide a clear way for the individual to stop, correct or take over an action. Unsupported interfaces and uncertain computer-control actions must fail safely rather than pretending to have succeeded.
