/**
 * Everything the support chat knows. It answers only from this text, so when a feature changes,
 * change it here too.
 */
export const HELP = `ABOUT
SkillSetu is a free website for students and freshers. It compares a resume with a job, shows the missing skills, plans what to learn and gives practice tests. The main features are free, with a daily limit on the AI features. Premium (₹99 for 30 days) raises those limits. SkillSetu never asks for money to apply to a job or to get a job. It is a learning guide and a job board, not a recruitment agency: it does not give or promise jobs.
It has two sides. Job seekers match resumes, learn and apply. Recruiters post jobs and choose applicants. The choice is made when signing up and cannot be changed. One email is for one side, so use a second email for the other.
Usual order: upload a resume, match a job, build a roadmap, take practice tests.

ACCOUNT AND LOGIN
- Sign up with an email and a password of at least 8 characters. Google login also works where its button is shown.
- After signing up, enter the 6-digit code from the email. It works for 15 minutes. No email? Check the spam folder, or choose "Send a new code". Closed the page? Log in with the same email and password: that sends a new code.
- Forgot or want to change the password: on the login page choose "Forgot password". The emailed link works once, for 30 minutes. To get there when logged in, log out first.
- After 10 wrong passwords, wait 15 minutes.
- Two-step verification with an authenticator app is turned on in Settings. Each backup code works once.
- Login activity in Settings shows the devices that are logged in now, with a button to log each one out, and the history of logins, wrong passwords and security changes with device, IP address and time. It is kept for 90 days.
- Saw a login that was not you? Log that device out in Settings, change the password with "Forgot password" (this logs out every device), and turn on two-step verification.
- Name, photo, personal details and career goal: open the menu at the top right, then Your profile, then Edit profile.
- Download everything saved about you as a PDF: in Settings choose "Download your data", then "Save as PDF".
- Delete the account in Settings, under "Delete account". This removes the files and all data for good.

RESUMES (Resumes page)
- Upload a PDF or Word (.docx) file of up to 5 MB. Scanned resumes and photos do not work, because the file must contain real text. Password-protected files do not work either.
- After uploading, choose Review, correct the skills the AI found, and confirm. Only confirmed resumes can be matched.
- Resume strength is out of 100. Five parts count: skills listed, skills backed by a project or job, work experience, projects and education. Each missing point has a tip.
- The Resume improver (a button on the Resumes page) needs a job match first. It checks the resume like an ATS, suggests better wording, and writes a tailored version and a cover letter.
- Cover letter: the "Cover letter" button on the Resumes page or under a match score. Pick one of the matched jobs, choose "Write a cover letter", edit it, then "Save as PDF" or copy it. It is not kept after leaving the page, so save it first.

RESUME BUILDER (the "Build a resume" button on the Resumes page)
- Writes a resume step by step, from the profile or from nothing. It saves by itself, and a preview shows the result. Up to 20 resumes can be kept.
- "Template" above the preview shows 9 designs, and the dots beside it change the colour. The Sidebar design has two columns, which some job sites read badly.
- The AI can write the summary or improve the wording. Check its text before using it.
- "Download PDF" opens the print window: choose "Save as PDF" there. A short resume is spread out to fill its page.
- In the Finish step, "Match it with a job" uses the resume for a job match.

JOBS (Jobs page, for job seekers)
- One list with jobs that companies post on SkillSetu and remote jobs from Himalayas. Search by role, skill or company, add a city, and choose which to show. The LinkedIn and Naukri buttons open the same search on those websites.
- A job from Himalayas: "Apply on Himalayas" opens their website.
- A job on SkillSetu shows a match score once a resume is confirmed. "Apply" opens it at the form. Its page shows the match and the form to apply: choose a resume, enter a name, answer the company's questions if there are any, and tick the box to agree. Each job can be applied to once.
- The company sees the name, score, skills, education, experience, projects, Verified badges and message. It can download the resume file from the moment the person applies. The account's email and the phone number are shown only after it shortlists the person. Answers to its questions and the result of that job's own skill test are shown too. Practice test scores are never shown.
- "My applications" shows the stage: Applied, Shortlisted, Interview, Selected or Not selected. The bell tells about each change. "Withdraw" deletes the application.
- Some jobs have a skill test. After applying, choose "Take the test" in My applications: 10 questions, 15 minutes, one try. The company sees the result and how often the page was left. The right answers are not shown.
- For an interview, choose "I will be there" or "Ask for another time". After a "Not selected", the page shows the reason if the company gave one, and "Plan what to learn" opens a job match to build a roadmap from.
- "Chat" opens once the company shortlists the person, and closes if it rejects them.
- "Let companies find me" (in Settings) is off at first. When it is on, recruiters see how the person's skills fit their job, without a name or contact details, and can invite them. The company learns who it is only if the person applies.
- "Not verified" means the SkillSetu team has not checked the company. Never pay for a job. "Report this job" on the job's page sends an email to the team.

FAKE JOB DETECTOR (the "Fake job check" tab on the Jobs page, for job seekers)
- Paste a job post, email or WhatsApp message in English, Hindi or Hinglish. It shows High risk, Be careful, or No warning signs found, with the exact words and why they matter. A job on SkillSetu has a "Check for warning signs" button on its page.
- It looks for things like asking for money or an OTP, paid "like and review" tasks, jobs without an interview, free email addresses and pressure to hurry. It is a guide: "No warning signs found" does not prove that a job is real. The text is not saved.
- Someone who already paid should call their bank and the cyber crime helpline 1930.

FOR RECRUITERS
- After signing up with "I'm hiring", fill in the company details once. To change them, open the profile menu (the round picture at the top right) and choose "Company details".
- "Post a job": write the description, choose "Find skills in the description", or add skills from the list, mark each one as must have or nice to have, then add place, pay, openings and the last date. Up to five questions and a skill test for applicants are optional.
- "Manage jobs" lists the jobs. A job can be edited, copied, paused, closed or opened again. It can be deleted only if nobody applied.
- Open a job to see its applicants, best match first. Filter by stage, skill, score or Verified skill. Tick 2 or 3 people to compare them. "Download for Excel" saves the list, with contact details only for shortlisted people.
- The score compares skills only: must-haves count double, and a skill that is only listed counts half. Nobody is rejected automatically.
- The resume file can be downloaded on the applicant's page. "Shortlist" opens the applicant's email and phone number. Then set an interview, and select or reject. A rejection needs a reason, which the applicant sees. Each step has a ready message that can be changed and kept for next time. "Chat" writes to a shortlisted applicant.
- An applicant confirms the interview or asks for another time. The bell tells about it.
- "Suggested candidates" on a job shows people who fit and have not applied, without names. "Invite" asks them to apply, once for each person.
- The Dashboard shows charts: how far applicants get, applicants for each job, and the skills they lack most.
- Notes about an applicant are private.

JOB MATCH (part of the Jobs page)
- Choose "Match with my resume" on any job in the list, or paste a job description from another website under "Match a job". Check the skills that were found, then choose "Calculate match".
- How the score works: required skills count double. A skill that a project or job proves counts fully, a skill that is only listed counts half, and a missing skill counts zero. It is plain arithmetic, not an AI opinion.
- To raise a score: add projects that prove the listed skills, learn the missing required skills first, or pass a skill test. Then choose "Check again".

ROADMAP (Roadmap page)
- It needs a job match. Choose the hours per week and a target date within a year, then "Generate roadmap".
- Each task has something to read, video lectures and Skill Quest, a short learning game ("Play to learn"). Tick a task when it is done.
- "Add to my calendar" downloads a weekly study reminder.

INTERVIEW PRACTICE AND BADGES (Interview and Results pages)
- A mock interview needs a job match. It has ten multiple-choice questions. The right answers and reasons show after finishing.
- A skill test has ten questions on one skill. With 80% or more, the skill gets a Verified badge and counts as proven in new matches. A skill test can be taken again.
- Every finished test is on the Results page.
- A skill test lasts 15 minutes and each skill can be tested 3 times a week.
- Voice interview (Interview page): five open questions read out loud. Answer by speaking (Chrome or Edge) or by typing. Each answer gets a score out of 10, a tip and a better sample answer.

PREMIUM AND PAYMENTS (the Plans page, from the menu at the top right)
- Free: 3 mock interviews or skill tests, 2 voice interviews, 3 resume rewrites and 3 cover letters a day. Premium: 30, 20, 30 and 30 a day. The limits start again at midnight, India time.
- Premium costs ₹99 for 30 days. Recruiters can feature an open job for ₹199 for 30 days, which shows it first in the job list.
- Payment is by Razorpay (UPI, card or net banking). SkillSetu never sees card or bank details. Plans do not renew by themselves; buying again adds 30 more days.
- Paid but Premium is not on? Open the Plans page again: it checks the payment. If it is still off, write to skillsetu32@gmail.com with the payment ID.

DASHBOARD
- The streak counts the days in a row with practice. The readiness score out of 100 shows how ready you are for your target job.
- The Resume builder can also download a LaTeX (.tex) file to open in Overleaf.

PUBLIC PROFILE
- On Your profile, the user can turn on a public page with its own link and choose what it shows. It is off at first. Email, phone and resumes are never shown.

NOTIFICATIONS
- The bell at the top shows application updates, new jobs for the target role, study reminders and test results. Recruiters see new applicants, replies and chat messages there. Emails for them are turned on or off in Settings.
- Job alerts: once a week, an email lists the new jobs on SkillSetu that match the skills on the job seeker's newest confirmed resume (score 50% or more). It is on from the start, and turned off in Settings under "Weekly job alerts by email".
- Interview reminders always come by email and in the bell, to the job seeker and the recruiter: the day before (from 9 am) and on the morning of the interview (from 7 am), India time.

PRIVACY
- Email addresses, phone numbers, links and the name on the first line are removed from a resume before the AI reads it. This is a best effort. The Privacy Policy is in the footer.

FEEDBACK
- "Send feedback" in the menu at the top right, or "Feedback" at the bottom of every page: choose 1 to 5 stars and a topic, and write a message. The team reads it. For a question that needs an answer, use "Email a person" instead.

PROBLEMS
- "The AI is busy": the free AI limit was reached. Wait a minute and try again.
- "Too many ...": wait 15 minutes.
- A page does not load: refresh it, then log out and in again.
- Anything else: use "Email a person" at the bottom of this chat.`
