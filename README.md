# Karate School Management

React/Vite/Tailwind frontend with a Google Apps Script + Google Sheets backend.

## Frontend setup

1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env`.
3. Set `VITE_API_URL` to your Apps Script Web App URL. This URL is frontend configuration, not a secret.
4. Run `npm install`.
5. Run `npm run dev`.

## GitHub Pages deployment

The `main` branch deploys automatically to GitHub Pages using `.github/workflows/deploy.yml`. The repository's `VITE_API_URL` Actions variable supplies the Apps Script Web App URL during the frontend build. The site is served from `/karate-school-management/`; the workflow also supports refreshing dashboard routes.

The Apps Script backend must be separately deployed as a Web App. For an existing deployment, update it to the latest `Code.gs` version and configure `VKM_SHEET_ID` and `VKM_PROFILE_PHOTO_FOLDER_ID` in Apps Script Script Properties before redeploying.

## Sign in

Choose **Master**, **Student**, or **Admin** before entering credentials. Masters and Students sign in with their mobile number; Admins use their username. If a mobile number belongs to both a Master and a Student account, choose the role whose password you want to use.

## Google Apps Script setup

1. Create a Google Sheet and copy its spreadsheet ID from the URL.
2. Open **Extensions → Apps Script** and replace the project code with `Code.gs`.
3. In **Project Settings → Script Properties**, add `VKM_SHEET_ID` with the spreadsheet ID. Add `VKM_PROFILE_PHOTO_FOLDER_ID` with the ID of a private Google Drive folder for profile photos.
4. Run `initializeSheet` once and authorize the script before using the web app. This creates the required tabs and headers. On upgrade, schema version 3 splits existing `Attendance_Fees` rows into the new `Attendance` and `Fees` tabs; schema version 4 merges duplicate Master rows that share a normalized mobile number, preserves their branch assignments in `Master_Branches`, and updates linked students, requests, and user references; schema version 5 adds `Daily_Attendance` for date-based attendance while retaining old monthly attendance summaries in `Attendance`; schema version 6 normalizes month values and consolidates duplicate fee records for the same student and month, keeping the latest record; schema version 7 adds Address and State fields to student records while retaining existing student data; schema version 8 adds `Tournaments` and `Belt_Gradings` tabs; schema version 9 adds grading announcements, branch belt brochures, and student grading registrations, migrating existing grading records without deleting their history; schema version 10 adds student tournament registrations; schema version 11 adds fixed team participant counts; schema version 12 adds per-branch tournament brochures and copies existing tournament prices into each branch's brochure; schema version 13 adds tournament weight to registrations; schema version 14 adds student gender; schema version 15 adds student pincodes; schema version 16 adds the global custom belt catalog and per-branch custom belt fees. The old `Attendance_Fees` tab is retained. The web app uses a locked schema-version check so spreadsheet headers are not rewritten on every request. Existing `Users.password` values are migrated; Admin credentials are retained without a forced password change, while Master/Student passwords are rotated and must be reset by an Admin before those users sign in.
5. For a new sheet, run `createInitialAdmin` from the bound Apps Script editor and follow the prompts. For an existing sheet, sign in with the migrated Admin account.
6. Add branches, masters, and students in the Admin dashboard. New Master/Student accounts use the profile mobile number as the login ID and receive a unique 8-character temporary password shown once to the person adding the profile. The user must change it at first sign-in.
   - New records receive sequential IDs: Branch `VKMB0001`, Master `VKMM0001`, and Student `VKMS0001`. Counters persist and are not reused after deletion; existing IDs are preserved.
   - There is no shared default such as `Karate@123`. Admins can see login IDs and reset passwords, but cannot view existing passwords. Assigned Masters can reset their students' shared login, but cannot view its current password.
   - For existing Master/Student profiles after migration, use the Admin reset-password action and privately share the generated one-time credential.
   - Masters can edit or delete only students assigned to their selected branch and Master profile. Deleting a student removes their related attendance, fee, tournament/grading registrations, password requests, and profile photo. A shared Student login is removed only after the final sibling profile using that mobile number is deleted.
   - A Master has one `Masters` row and can be assigned multiple branches. The branch links are stored in `Master_Branches`; if an Admin adds an existing Master mobile number again, the selected branches are added to that Master instead of creating a duplicate profile. Branches with assigned students remain selected when editing a Master; reassign those students before removing the branch. At sign-in, the Master selects a branch, and their students, attendance, fees, and password-reset requests are limited to that branch.
   - Siblings sharing a login need the same mobile number in each sibling's `Students.phone` field. They share one Student login/password and choose a student profile after sign-in; no extra temporary password is generated for additional siblings.
   - Store mobile numbers as plain text. Login matching ignores spaces and punctuation.
   - The Attendance register loads all accessible students for a selected date. Admins can mark students across all branches; Masters can mark students assigned to their selected branch. Each student has one Present, Absent, or Leave status per date. Download the selected register as an Excel-compatible CSV.
   - The Fees register loads all accessible students for the selected month and year. Filter the roster to Select all, Paid, or Not paid; enter each visible student's amount and status, then save. Each student has one fee record per month; the system retains payment dates for paid fees. Download the selected month/status list as an Excel-compatible CSV.
   - Admins can publish tournament name, date, location, registration deadline, and optional travel fee. Tournament fee brochures are on a separate dashboard page. Admins and Masters can maintain different fee brochures for each branch and tournament. Select a tournament (and, for Admins, a branch) to view or edit that fee structure. Team Kata/Team Kumite fees are per participant and include fixed team sizes; each student registration is charged per student. Admins and Masters can register students for one or more categories and optionally include travel fees. Tournament registration records include the student's father name, gender, date of birth, and calculated age, plus an optional tournament-specific weight in kilograms.
   - Admins announce belt-grading dates and locations for all branches. Admins and Masters can schedule their accessible students for an announced date, choose the current and test belts, record payment status, and update results to Scheduled, Passed, or Failed. Belt-grading records show the student's father name and gender. A passing record updates the student's current belt rank.
   - Each branch has an Admin/Master-maintained belt-fee brochure for White, Yellow, Orange, Green, Blue, Purple, Brown I, Brown II, and Black. Admins and Masters can add global custom belts after Black; each branch sets its own fee for those belts. A custom belt can be removed only while no student profile or grading record uses it. The test-belt fee is taken from the student's branch brochure when scheduled. Admins can edit every branch brochure; Masters can edit their selected branch; Students can view their branch brochure and their own grading history.
   - Master and Student dashboards provide separate Attendance and Fees pages; Admins access them from separate dashboard tabs.
7. Run `authorizeProfilePhotoStorage` once and authorize Drive access. It verifies access to the folder configured by `VKM_PROFILE_PHOTO_FOLDER_ID` in Script Properties. Keep that Drive folder private; the sheet stores only each photo's file ID.
8. Admins and Masters can export data from their dashboard sections as Excel-compatible CSV files or print/save PDF reports. Section filters are reflected in attendance and fee exports; Masters only see and export information for their selected branch. Master student-directory exports and reset-request exports omit profile photos and show only the last four digits of mobile numbers in reset requests. Profile photos have no app-imposed size limit, but Apps Script request limits, browser memory, and Drive storage/quota still apply.
9. Student profiles require a Date of Birth, gender selection (Male, Female, or Transgender), Indian State/Union Territory, and a 6-digit pincode when saved; age is calculated automatically and refreshed when student records are loaded. Schema version 15 appends `pincode` as the final Students column without shifting existing data. Legacy profiles have blank gender and pincode until updated; enter a DOB and gender when editing profiles with blank values because the exact date cannot be recovered from age alone.
10. Deploy with **Deploy → New deployment → Web app**.
11. Set **Execute as** to **Me** and **Who has access** to **Anyone**.
12. Copy the Web App URL into `VITE_API_URL`.
13. To update an existing web app after changing Apps Script code, open **Deploy → Manage deployments**, edit the web app deployment, select **New version**, and deploy. Keep using the same Web App URL. Then reset any temporary password generated by the previous version.
14. After deploying schema version 4, Masters should log out and sign in again to choose their branch.

## Required sheet tabs

If a required tab is missing while the stored schema version is current, the next request recreates that tab with its headers. This cannot recover records from a deleted or renamed tab.

- `Users`: `user_id`, `username`, `password_hash`, `password_salt`, `role`, `reference_id`, `must_change_password`
- `Branches`: `branch_id`, `branch_name`, `location`, `contact_number`
- `Masters`: `master_id`, `name`, `belt_rank`, `phone`, `email`, `branch_id`, `father_name`, `aadhaar_last4`, `photo_file_id`
- `Master_Branches`: `master_id`, `branch_id`
- `Students`: `student_id`, `name`, `age`, `belt_rank`, `phone`, `branch_id`, `master_id`, `join_date`, `father_name`, `mother_name`, `aadhaar_last4`, `photo_file_id`, `date_of_birth`, `address`, `state`, `gender`, `pincode`
- `Attendance` (legacy monthly summaries retained during the daily-attendance upgrade): `attendance_id`, `student_id`, `month_year`, `attendance_days`, `total_classes`
- `Daily_Attendance`: `attendance_id`, `student_id`, `attendance_date`, `attendance_status`
- `Fees`: `fee_id`, `student_id`, `month_year`, `fee_amount`, `fee_status`, `payment_date`
- `Tournaments`: `tournament_id`, `name`, `event_date`, `location`, `registration_deadline`, `tournament_fee` (legacy), `travel_fee`, `kata_fee`, `kumite_fee`, `team_kata_fee`, `team_kumite_fee`, `team_kata_participants`, `team_kumite_participants`
- `Tournament_Brochures`: `brochure_id`, `branch_id`, `tournament_id`, `kata_fee`, `kumite_fee`, `team_kata_fee`, `team_kata_participants`, `team_kumite_fee`, `team_kumite_participants`
- `Tournament_Registrations`: `registration_id`, `tournament_id`, `student_id`, `categories`, `event_fee`, `travel_fee`, `total_fee`, `include_travel`, `fee_status`, `weight`
- `Belt_Gradings`: `grading_id`, `student_id`, `grading_date`, `previous_belt`, `target_belt`, `awarded_belt`, `result`, `grading_fee`, `fee_status`
- `Grading_Sessions`: `session_id`, `grading_date`, `location`
- `Belt_Brochures`: `brochure_id`, `branch_id`, `white_fee`, `yellow_fee`, `orange_fee`, `green_fee`, `blue_fee`, `purple_fee`, `brown_i_fee`, `brown_ii_fee`, `black_fee`
- `Custom_Belts`: `belt_id`, `belt_name`, `sort_order`
- `Belt_Brochure_Items`: `item_id`, `branch_id`, `belt_id`, `belt_fee`
- `Belt_Grading_Registrations`: `registration_id`, `session_id`, `student_id`, `previous_belt`, `target_belt`, `awarded_belt`, `result`, `grading_fee`, `fee_status`
- `Password_Requests`: `request_id`, `student_id`, `mobile`, `master_id`, `created_at`, `status`

## Security notes

Passwords are stored as salted SHA-256 hashes; the app never displays existing passwords. Admins are not forced to change their password. Assigned Masters and Students must change one-time temporary passwords at next sign-in. A reset affects every sibling using the same mobile login. Forgot-password requests appear in the assigned Master's dashboard; this does not send SMS or WhatsApp messages.
New passwords must contain at least 8 characters. Password fields include show/hide controls.

Only the last four Aadhaar digits are collected. Profile photos are kept in a private Drive folder and returned through authenticated, role-checked API requests. Keep the Google Sheet and Drive folder private; do not grant users direct access to either. Salted SHA-256 is an interim Apps Script implementation; use a dedicated authentication service with a password-specific key-derivation function for production.

## Publishing this repository publicly

- Never commit `.env` or real spreadsheet, Drive folder, credential, or deployment values. `.env.example` is the safe template; keep real Google resource IDs in Apps Script Script Properties.
- `VITE_API_URL` is included in the built frontend. Treat the deployed API URL as public configuration, not as an access-control mechanism; protect all data and operations with backend authorization.
- Keep the Google Sheet and photo folder private. Review the final staged files and repository history for previously committed data or configuration before making the repository public; removing a value from the latest version does not erase it from history.
- No license is included. Choose and add a license before publishing if you want to grant others permission to reuse or modify the code; a public repository alone does not grant those rights.
