// ═══════════════════════════════════════════════════
// CONFIGURATION (Using Script Properties for Security)
// ═══════════════════════════════════════════════════
const props = PropertiesService.getScriptProperties();

const CONFIG = {
  ICS_URL:          props.getProperty("ICS_URL"),
  FORM_URL:         props.getProperty("FORM_URL"),
  DAY_FIELD_ID:     props.getProperty("DAY_FIELD_ID"),
  DATE_FIELD_ID:    props.getProperty("DATE_FIELD_ID"),
  WEEKDAY_FIELD_ID: props.getProperty("WEEKDAY_FIELD_ID"),
  RECIPIENT_EMAIL:  props.getProperty("RECIPIENT_EMAIL"),
};

// ═══════════════════════════════════════════════════
// MAIN FUNCTION — Run this manually or via trigger
// ═══════════════════════════════════════════════════
function sendWeeklyLiturgicalEmail() {
  try {
    Logger.log("📡 Fetching liturgical calendar...");
    const events = getCalendarEvents(CONFIG.ICS_URL);
    
    Logger.log("🔄 Processing next week's events...");
    const today = new Date();
    const weekEvents = getNextWeekEvents(events, today);
    
    Logger.log("🔗 Generating prefilled form URLs...");
    const prefilledUrls = generatePrefilledFormUrls(weekEvents);
    
    Logger.log("📧 Building and sending email...");
    const weekStart = weekEvents[0].formattedDate;
    const subject = `📅 Liturgical Forms — Week of ${weekStart}`;
    const htmlBody = buildHtmlEmail(prefilledUrls, weekStart);
    const plainBody = buildPlainEmail(prefilledUrls, weekStart);
    
    MailApp.sendEmail({
      to: CONFIG.RECIPIENT_EMAIL,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody,
    });
    
    Logger.log(`✅ Email sent to ${CONFIG.RECIPIENT_EMAIL}`);
    Logger.log(`📅 Week starting: ${weekStart}`);
    weekEvents.forEach(e => Logger.log(`  [${e.weekdayDigit}] ${e.liturgicalName} — ${e.formattedDate}`));
    
  } catch (error) {
    Logger.log(`❌ Error: ${error.message}`);
    
    try {
      MailApp.sendEmail({
        to: CONFIG.RECIPIENT_EMAIL,
        subject: "⚠️ Liturgical Script Error",
        body: `The weekly liturgical script failed:\n\n${error.message}\n\n${error.stack}`,
      });
    } catch (e) {
      Logger.log(`❌ Could not send error email: ${e.message}`);
    }
  }
}

// ═══════════════════════════════════════════════════
// ICS CALENDAR PARSING
// ═══════════════════════════════════════════════════
function getCalendarEvents(icsUrl) {
  const response = UrlFetchApp.fetch(icsUrl, { muteHttpExceptions: true, followRedirects: true });
  if (response.getResponseCode() !== 200) throw new Error(`Failed to fetch calendar: HTTP ${response.getResponseCode()}`);
  return parseICS(response.getContentText());
}

function parseICS(icsText) {
  const events = [];
  const eventBlocks = icsText.split("BEGIN:VEVENT");
  for (let i = 1; i < eventBlocks.length; i++) {
    const block = eventBlocks[i].split("END:VEVENT")[0];
    const summary = extractICSField(block, "SUMMARY");
    const dtstart = extractICSField(block, "DTSTART");
    if (summary && dtstart) {
      const eventDate = parseICSDate(dtstart);
      if (eventDate) events.push({ date: eventDate, summary: cleanSummary(summary) });
    }
  }
  events.sort((a, b) => a.date - b.date);
  return events;
}

function extractICSField(block, fieldName) {
  const match = block.match(new RegExp(`^${fieldName}[;:](.*)$`, "m"));
  if (match) {
    let value = match[1].trim();
    if (value.includes(":")) value = value.split(":").pop();
    return value.replace(/\r?\n[ \t]/g, "");
  }
  return null;
}

function parseICSDate(dateStr) {
  const cleaned = dateStr.replace(/[^0-9T]/g, "");
  if (cleaned.length >= 8) return new Date(parseInt(cleaned.substring(0, 4)), parseInt(cleaned.substring(4, 6)) - 1, parseInt(cleaned.substring(6, 8)));
  return null;
}

function cleanSummary(summary) {
  return summary.replace(/\\n/g, " ").replace(/\\,/g, "").replace(/\\/g, "").trim();
}

// ═══════════════════════════════════════════════════
// WEEK EVENT PROCESSING
// ═══════════════════════════════════════════════════
function getNextWeekEvents(events, startDate) {
  const dayOfWeek = startDate.getDay();
  let daysUntilMonday = (8 - dayOfWeek) % 7;
  if (daysUntilMonday === 0) daysUntilMonday = 7;
  
  const nextMonday = new Date(startDate);
  nextMonday.setDate(nextMonday.getDate() + daysUntilMonday);
  
  const weekEvents = [];
  for (let i = 0; i < 6; i++) {
    const currentDate = new Date(nextMonday);
    currentDate.setDate(currentDate.getDate() + i);
    const matchingEvent = events.find(e => isSameDate(e.date, currentDate));
    const liturgicalName = matchingEvent ? matchingEvent.summary : `${formatWeekday(currentDate)} - Weekday`;
    
    weekEvents.push({
      date: currentDate,
      liturgicalName: liturgicalName,
      formattedDate: formatDate(currentDate),
      weekdayDigit: currentDate.getDay(),
    });
  }
  return weekEvents;
}

// ═══════════════════════════════════════════════════
// URL GENERATION
// ═══════════════════════════════════════════════════
function generatePrefilledFormUrls(weekEvents) {
  return weekEvents.map(event => {
    const params = [
      `${CONFIG.DAY_FIELD_ID}=${encodeURIComponent(event.liturgicalName)}`,
      `${CONFIG.DATE_FIELD_ID}=${encodeURIComponent(event.formattedDate)}`,
      `${CONFIG.WEEKDAY_FIELD_ID}=${encodeURIComponent(event.weekdayDigit)}`,
    ].join("&");
    return {
      liturgical: event.liturgicalName,
      date: event.formattedDate,
      weekday: event.weekdayDigit,
      url: `${CONFIG.FORM_URL}?${params}`,
    };
  });
}

// ═══════════════════════════════════════════════════
// EMAIL BUILDERS
// ═══════════════════════════════════════════════════
function buildHtmlEmail(prefilledUrls, weekStart) {
  let rows = "";
  prefilledUrls.forEach(item => {
    rows += `<tr>
        <td style="padding:12px; border-bottom:1px solid #e0e0e0; text-align:center; font-weight:bold;">${item.weekday}</td>
        <td style="padding:12px; border-bottom:1px solid #e0e0e0;">${item.liturgical}</td>
        <td style="padding:12px; border-bottom:1px solid #e0e0e0;">${item.date}</td>
        <td style="padding:12px; border-bottom:1px solid #e0e0e0; text-align:center;">
          <a href="${item.url}" style="display:inline-block; background-color:#27ae60; color:#ffffff; padding:8px 18px; text-decoration:none; border-radius:5px; font-size:14px; font-weight:bold;">Open Form ➜</a>
        </td>
      </tr>`;
  });

  return `<div style="font-family:Arial,sans-serif; max-width:750px; margin:0 auto;">
    <div style="background-color:#2c3e50; color:white; padding:20px; border-radius:8px 8px 0 0;">
      <h2 style="margin:0;">📅 Liturgical Calendar</h2><p style="margin:5px 0 0; opacity:0.8;">Week Starting ${weekStart}</p>
    </div>
    <table style="border-collapse:collapse; width:100%; background:white; border:1px solid #e0e0e0;">
      <thead><tr style="background-color:#3498db;"><th style="padding:12px; color:white; text-align:center; width:40px;">#</th><th style="padding:12px; color:white; text-align:left;">Liturgical Day</th><th style="padding:12px; color:white; text-align:left;">Date</th><th style="padding:12px; color:white; text-align:center;">Form</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="padding:15px; background:#f9f9f9; border:1px solid #e0e0e0; border-radius:0 0 8px 8px; font-size:12px; color:#999;">
      Auto-generated by Google Apps Script • ${new Date().toLocaleString()}
    </div></div>`;
}

function buildPlainEmail(prefilledUrls, weekStart) {
  let text = `Liturgical Forms — Week of ${weekStart}\n${"=".repeat(70)}\n\n`;
  prefilledUrls.forEach(item => {
    text += `[${item.weekday}] ${item.liturgical}\n    Date: ${item.date}\n    URL:  ${item.url}\n\n`;
  });
  return text;
}

// ═══════════════════════════════════════════════════
// UTILITY FUNCTIONS & TRIGGERS
// ═══════════════════════════════════════════════════
function isSameDate(date1, date2) { return date1.getFullYear() === date2.getFullYear() && date1.getMonth() === date2.getMonth() && date1.getDate() === date2.getDate(); }
function formatDate(date) { const months = ["January","February","March","April","May","June","July","August","September","October","November","December"]; return `${String(date.getDate()).padStart(2, "0")} ${months[date.getMonth()]} ${date.getFullYear()}`; }
function formatWeekday(date) { const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]; return days[date.getDay()]; }

function createWeeklyTrigger() {
  deleteAllTriggers();
  ScriptApp.newTrigger("sendWeeklyLiturgicalEmail").timeBased().onWeekDay(ScriptApp.WeekDay.THURSDAY).atHour(18).nearMinute(0).create();
  Logger.log("✅ Weekly trigger created: Every Thursday at ~6:00 PM");
}

function deleteAllTriggers() {
  ScriptApp.getProjectTriggers().forEach(trigger => ScriptApp.deleteTrigger(trigger));
}
