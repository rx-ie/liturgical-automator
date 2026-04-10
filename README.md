# Liturgical Calendar Form Automator ⛪️📅

This Google Apps Script automates the process of reading an ICS calendar, finding next week's liturgical events, generating pre-filled Google Form URLs for each day, and emailing them to a designated recipient.

## Setup Instructions

### 1. Add to Google Apps Script
1. Go to [script.google.com](https://script.google.com/) and create a "New Project".
2. Copy the contents of `Code.js` from this repository and paste it into the editor.

### 2. Configure Script Properties (Important!)
To keep your data secure, this script uses Google's `PropertiesService`. **Do not paste your sensitive URLs directly into the code.**
1. In the Apps Script editor, click the **Gear Icon (Project Settings)** on the left menu.
2. Scroll down to **Script Properties** and click **Add script property**.
3. Add the following properties and fill in your specific values:
   - `ICS_URL` : The URL to your raw .ics calendar file.
   - `FORM_URL` : The public view URL of your Google Form.
   - `DAY_FIELD_ID` : The `entry.XXXXX` ID for the Liturgical Day field.
   - `DATE_FIELD_ID` : The `entry.XXXXX` ID for the Date field.
   - `WEEKDAY_FIELD_ID` : The `entry.XXXXX` ID for the Weekday digit field.
   - `RECIPIENT_EMAIL` : The email address that should receive the weekly links.

### 3. Set the Weekly Trigger
1. Go back to the Code editor.
2. Select the `createWeeklyTrigger` function in the dropdown at the top.
3. Click **Run** (Accept any Google permission prompts).
4. The script will now automatically run every Thursday at 6:00 PM.
